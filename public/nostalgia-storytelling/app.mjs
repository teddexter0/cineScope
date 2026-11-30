import { catalog, examples, matchesShow, normalize, rankShows, themes } from './catalog.mjs'

const $ = (id) => document.getElementById(id)
const integrated = location.pathname === '/nostalgia-storytelling/index.html'
const cineScope = document.documentElement.dataset.cinescope
const archiveUrl = '/api/nostalgia'
const guestKey = 'nostalgia-storytelling:guest:v1'
const showLookup = new Map()
let storageMode = integrated ? 'loading' : 'guest'
let activity = []
let activeTheme = ''
let selected = null
let records = []
let draft = null
let searchRequest
let episodeRequest
let deleteTarget = null

function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

function safeUrl(value, domains) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && domains.includes(url.hostname) ? url.href : null
  } catch {
    return null
  }
}

function parseShow(data) {
  return {
    id: data.id, title: data.name, year: Number(data.premiered?.slice(0, 4)) || null,
    network: data.network?.name || data.webChannel?.name || '',
    image: safeUrl(data.image?.medium, ['static.tvmaze.com']),
    source: safeUrl(data.url, ['www.tvmaze.com']),
  }
}

async function tvmaze(path, signal) {
  const response = await fetch('https://api.tvmaze.com' + path, {signal})
  if (!response.ok) throw new Error(response.status === 429 ? 'TVmaze is busy. Try again in a moment.' : 'TVmaze is unavailable right now.')
  return response.json()
}

function titleMetadata(show) {
  return [show.network, show.year].filter(Boolean).join(' · ')
}

function showCard(show, index) {
  const button = element('button', 'show-card')
  button.type = 'button'
  const thumb = element('span', 'thumb')
  thumb.dataset.tone = index % 4
  if (show.image) {
    const image = element('img')
    image.src = show.image
    image.alt = ''
    image.loading = 'lazy'
    image.addEventListener('error', () => image.remove(), {once:true})
    thumb.append(image)
  }
  const text = element('span', 'card-content')
  text.append(element('strong', '', show.title))
  const meta = titleMetadata(show)
  if (meta) text.append(element('small', '', meta))
  if (show.note) text.append(element('small', '', show.note))
  button.append(thumb, text)
  button.addEventListener('click', () => openComposer(show))
  return button
}

function memoryCard(memory, isExample = false) {
  const card = element('article', 'memory')
  card.append(element('h3', '', memory.show.title))
  if (memory.episode) card.append(element('p', 'episode', memory.episode))
  if (memory.scene) card.append(element('p', 'scene', memory.scene))
  card.append(element('blockquote', '', memory.reflection))
  const source = safeUrl(memory.source || memory.episodeSource || memory.show.source,
    ['www.tvmaze.com','tv.apple.com','www.paramountplus.com','www.youtube.com','pbskids.org'])
  if (source) {
    const link = element('a', '', isExample || memory.episodeSource ? 'Episode source' : 'Show source')
    link.href = source
    card.append(link)
  }
  if (!isExample) {
    const actions = element('div', 'actions')
    const edit = element('button', 'secondary', 'Edit')
    edit.type = 'button'
    edit.addEventListener('click', () => openComposer(memory.show, memory))
    const remove = element('button', 'quiet', 'Remove')
    remove.type = 'button'
    remove.addEventListener('click', () => {
      deleteTarget = memory
      $('delete-title').textContent = memory.show.title
      $('delete-dialog').returnValue = 'cancel'
      $('delete-dialog').showModal()
    })
    actions.append(edit, remove)
    card.append(actions)
  }
  return card
}

function renderPicks() {
  const {picks, personalized} = rankShows({activity, theme:activeTheme, selected})
  $('picks').replaceChildren(...picks.map(showCard))
  $('pick-reason').textContent = activeTheme ? 'Theme: ' + themes[activeTheme]
    : selected ? 'Related to ' + selected.title
    : personalized ? 'From your CineScope ratings and watchlist'
    : 'Cartoons, folktales and after-school favourites'
  for (const chip of $('themes').children) chip.setAttribute('aria-pressed', String(chip.dataset.theme === activeTheme))
}

function writeGuest(next) {
  localStorage.setItem(guestKey, JSON.stringify(next))
  records = next
}

function renderArchive(message) {
  const login = $('account-link')
  login.hidden = storageMode !== 'guest'
  if (integrated) {
    login.href = '/auth/signin?callbackUrl=%2Fnostalgia-storytelling%2Findex.html'
    login.textContent = 'Sign in to sync new reflections'
  }
  $('memory-cards').replaceChildren(...records.map((item) => memoryCard(item)))
  const status = storageMode === 'account' ? 'Private to your CineScope account.'
    : storageMode === 'guest' ? 'Saved in this browser.'
    : 'Your archive is currently unavailable. Reload to try again.'
  $('archive-status').textContent = message || [status, storageMode !== 'error' && !records.length ? 'Choose a show to keep your first scene.' : ''].filter(Boolean).join(' ')
}

async function connect() {
  try {
    if (integrated) {
      const response = await fetch(archiveUrl, {cache:'no-store'})
      if (!response.ok) throw new Error('Archive unavailable')
      const data = await response.json()
      storageMode = data.signedIn ? 'account' : 'guest'
      if (data.signedIn) {
        records = data.entries
        fetch(archiveUrl + '/activity', {cache:'no-store'}).then(async (response) => {
          if (!response.ok) return
          activity = (await response.json()).titles
          renderPicks()
        }).catch(() => {})
      }
    }
    if (storageMode === 'guest') {
      const stored = JSON.parse(localStorage.getItem(guestKey) || '[]')
      records = Array.isArray(stored) ? stored : []
    }
    renderArchive()
  } catch {
    storageMode = 'error'
    renderArchive()
  }
}

async function search(term) {
  searchRequest?.abort()
  const controller = new AbortController()
  searchRequest = controller
  $('results').hidden = false
  $('result-cards').replaceChildren()
  $('search-status').textContent = 'Looking for shows…'
  $('manual-show').hidden = true
  $('results-heading').focus({preventScroll:true})
  $('results').scrollIntoView({block:'start'})
  const query = normalize(term)
  const matches = query ? catalog.filter((show) => [show.title, ...show.aliases].some((title) => normalize(title).includes(query))) : []
  try {
    const found = await tvmaze('/search/shows?q=' + encodeURIComponent(term), controller.signal)
    if (controller.signal.aborted) return
    const titles = found.slice(0, 12).map(({show}) => parseShow(show))
    const merged = [...titles, ...matches.filter((candidate) => !titles.some((show) => matchesShow(candidate, show.title) && (!show.year || show.year === candidate.year)))]
    $('result-cards').replaceChildren(...merged.map(showCard))
    $('search-status').textContent = merged.length ? '' : 'No shows found. You can still write from memory.'
  } catch (error) {
    if (controller.signal.aborted) return
    $('result-cards').replaceChildren(...matches.map(showCard))
    $('search-status').textContent = error.message
  }
  const manual = $('manual-show')
  manual.textContent = 'Write about “' + term + '” anyway'
  manual.hidden = false
  manual.onclick = () => openComposer({title:term})
}

async function getShow(show, signal) {
  if (show.id) return show
  if (showLookup.has(show.title)) return showLookup.get(show.title)
  const alias = catalog.find((candidate) => matchesShow(candidate, show.title))
  if (!alias) return show
  const results = await tvmaze('/search/shows?q=' + encodeURIComponent(alias.title), signal)
  const matches = results.map(({show}) => parseShow(show)).filter((item) => matchesShow(alias, item.title))
  const resolved = matches.find((item) => item.year === alias.year)
    ?? (matches.length === 1 && !matches[0].year ? matches[0] : show)
  showLookup.set(show.title, resolved)
  return resolved
}

async function openComposer(show, memory) {
  episodeRequest?.abort()
  const controller = new AbortController()
  episodeRequest = controller
  selected = catalog.find((candidate) => matchesShow(candidate, show.title)
    && (!show.year || show.year === candidate.year)) ?? null
  if (selected) renderPicks()
  draft = {id:memory?.id ?? crypto.randomUUID(), show, episodeSource:memory?.episodeSource ?? null, editing:Boolean(memory)}
  $('composer-heading').textContent = memory ? 'Edit reflection' : 'Keep this scene'
  $('composer-show').textContent = show.title
  $('episode').value = memory?.episode || ''
  $('scene').value = memory?.scene || ''
  $('reflection').value = memory?.reflection || ''
  $('save-status').textContent = ''
  $('episode-label').hidden = true
  $('episode-select').hidden = true
  $('episode-select').replaceChildren(element('option', '', 'Choose an episode'))
  $('episode-select').firstElementChild.value = ''
  $('episode-status').textContent = show.id || selected ? 'Checking the episode guide…' : ''
  $('composer').showModal()
  try {
    const resolved = await getShow(show, controller.signal)
    if (controller.signal.aborted) return
    draft.show = resolved
    const episodes = resolved.id ? await tvmaze('/shows/' + resolved.id + '/episodes?specials=1', controller.signal) : []
    if (controller.signal.aborted) return
    $('episode-status').textContent = episodes.length ? '' : 'You can enter the episode or scene yourself.'
    if (!episodes.length) return
    for (const episode of episodes) {
      const number = episode.number == null ? 'Special' : 'S' + episode.season + ' E' + episode.number
      const option = element('option', '', number + ' · ' + episode.name)
      option.value = String(episode.id)
      option.dataset.source = safeUrl(episode.url, ['www.tvmaze.com']) || ''
      $('episode-select').append(option)
    }
    $('episode-label').hidden = false
    $('episode-select').hidden = false
  } catch (error) {
    if (!controller.signal.aborted) $('episode-status').textContent = error.message + ' You can still enter the scene yourself.'
  }
}

async function mutate(method, body) {
  const response = await fetch(archiveUrl, {
    method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), cache:'no-store',
  })
  if (!response.ok) {
    if (response.status === 401) throw new Error('Your CineScope session expired. Sign in again before saving.')
    if (response.status === 400) throw new Error('Check the show and reflection fields and try again.')
    throw new Error('CineScope couldn’t save the change. Try again.')
  }
  return response.json()
}

$('search').addEventListener('submit', (event) => {
  event.preventDefault()
  const term = $('search-input').value.trim()
  if (term.length >= 2) search(term)
})
$('clear-results').addEventListener('click', () => {
  searchRequest?.abort()
  $('results').hidden = true
  $('search-input').focus()
})
for (const [key, label] of [['','All themes'], ...Object.entries(themes)]) {
  const chip = element('button', '', label)
  chip.type = 'button'
  chip.dataset.theme = key
  chip.addEventListener('click', () => {
    activeTheme = key
    if (!key) selected = null
    renderPicks()
  })
  $('themes').append(chip)
}

$('episode').addEventListener('input', () => {
  $('episode-select').value = ''
  draft.episodeSource = null
})
$('episode-select').addEventListener('change', (event) => {
  const option = event.target.selectedOptions[0]
  if (!option?.value) return
  $('episode').value = option.textContent.slice(0, 180)
  draft.episodeSource = option.dataset.source || null
})
$('close-composer').addEventListener('click', () => $('composer').close())
$('composer').addEventListener('cancel', (event) => {
  if ($('save-memory').disabled) event.preventDefault()
})
$('composer').addEventListener('close', () => episodeRequest?.abort())
$('memory-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const reflection = $('reflection').value.trim()
  if (reflection.length < 3) {
    $('save-status').textContent = 'Write at least three characters about what you took away.'
    return
  }
  if (!['guest','account'].includes(storageMode)) {
    $('save-status').textContent = 'The archive is unavailable. Refresh before trying again.'
    return
  }
  const {id, show, episodeSource, editing} = draft
  const entry = {
    id, show:{id:show.id ?? null, title:show.title, year:show.year ?? null,
      network:show.network ?? '', image:show.image ?? null, source:show.source ?? null},
    episode:$('episode').value.trim(), episodeSource,
    scene:$('scene').value.trim(), reflection,
  }
  const save = $('save-memory')
  save.disabled = true
  $('close-composer').disabled = true
  $('save-status').textContent = 'Saving…'
  try {
    if (storageMode === 'account') {
      const {entry:saved} = await mutate(editing ? 'PATCH' : 'POST', entry)
      records = [saved, ...records.filter((item) => item.id !== id)]
    } else {
      writeGuest([{...entry, updatedAt:new Date().toISOString()}, ...records.filter((item) => item.id !== id)])
    }
    $('composer').close()
    renderArchive((editing ? 'Reflection updated. ' : 'Reflection saved. ') + (storageMode === 'account'
      ? 'Private to your CineScope account.' : 'Saved in this browser.'))
    $('archive').scrollIntoView({block:'start'})
  } catch (error) {
    $('save-status').textContent = storageMode === 'account' ? error.message : 'Browser storage is unavailable. Your reflection is still in the editor.'
  } finally {
    save.disabled = false
    $('close-composer').disabled = false
  }
})

$('delete-dialog').addEventListener('close', async () => {
  const target = deleteTarget
  deleteTarget = null
  if ($('delete-dialog').returnValue !== 'remove' || !target) return
  try {
    if (storageMode === 'account') {
      await mutate('DELETE', {id:target.id})
      records = records.filter((record) => record.id !== target.id)
    } else {
      writeGuest(records.filter((record) => record.id !== target.id))
    }
    renderArchive('Reflection removed.')
  } catch {
    renderArchive('Couldn’t remove the reflection. Try again.')
  }
})

$('cinescope-link').href = integrated ? '/' : cineScope
$('examples').replaceChildren(...examples.map((example) => memoryCard(example, true)))
renderPicks()
connect()

