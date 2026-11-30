export const themes = {
  belonging: 'Belonging', trust: 'Trust & loyalty', courage: 'Courage', grief: 'Grief & change',
  identity: 'Identity', teamwork: 'Teamwork', folklore: 'Folklore', fairness: 'Fairness',
}

const show = (title, year, network, tags, note, aliases = []) => ({title, year, network, tags, note, aliases})
export const catalog = [
  show('Ben 10', 2005, 'Cartoon Network', ['courage','identity','teamwork'], 'What changes when power comes with a responsibility?', ['Ben 10 (2005)']),
  show('Tinga Tinga Tales', 2010, 'CBeebies', ['folklore','teamwork','belonging'], 'East African storytelling about how animals came to be.'),
  show('Scooby-Doo! Mystery Incorporated', 2010, 'Cartoon Network', ['trust','identity','teamwork'], 'What happens when solving the mystery means questioning an adult you trust?', ['Scooby-Doo! Mystery, Inc.', 'Scooby Doo Mystery Inc']),
  show('Victorious', 2010, 'Nickelodeon', ['belonging','identity','trust'], 'Who do you get to be around the people you want to impress?'),
  show('The Adventures of Tintin', 1991, 'Adventure animation', ['courage','trust','fairness'], 'Follow a clue and ask who benefits from keeping the truth hidden.', ['Tintin']),
  show('Arthur', 1996, 'PBS Kids', ['grief','belonging','fairness'], 'Ordinary school days with room for feelings that are hard to name.'),
  show('Supa Strikas', 2009, 'Football animation', ['teamwork','fairness','courage'], 'What does a team owe its least celebrated player?', ['Supastrikas', 'Supa Strikers']),
  show('Popeye the Sailor', 1960, 'Classic animation', ['courage','fairness'], 'What do these old stories teach us about who gets to be heroic?', ['Popeye']),
  show('Avatar: The Last Airbender', 2005, 'Nickelodeon', ['grief','identity','courage'], 'Can you choose who you become when your family has already decided?', ['Avatar The Legend of Aang']),
  show('Hey Arnold!', 1996, 'Nickelodeon', ['belonging','grief','trust'], 'What do we miss when we decide who someone is from a neighbourhood rumour?'),
  show('Recess', 1997, 'Disney', ['fairness','belonging','teamwork'], 'A playground with rules, loyalties and a whole political system.'),
  show('The Proud Family', 2001, 'Disney Channel', ['identity','fairness','belonging'], 'What do you do when your friends and your values pull in opposite directions?'),
  show('Gravity Falls', 2012, 'Disney', ['trust','identity','teamwork'], 'Family secrets, misdirection and the risks of looking for easy answers.'),
  show('Kim Possible', 2002, 'Disney Channel', ['teamwork','identity','courage'], 'Growing up as the person everyone expects to have it handled.'),
  show('Courage the Cowardly Dog', 1999, 'Cartoon Network', ['courage','belonging','trust'], 'What can you do for someone you love while you are still terrified?'),
  show('The Grim Adventures of Billy & Mandy', 2001, 'Cartoon Network', ['grief','trust','fairness'], 'A strange way into questions about bargains, consequences and fear.', ['The Grim Adventures of Billy and Mandy']),
  show('Foster’s Home for Imaginary Friends', 2004, 'Cartoon Network', ['grief','belonging','trust'], 'Where do the friends kids outgrow go next?', ["Foster's Home for Imaginary Friends"]),
  show('Static Shock', 2000, 'Kids’ WB', ['fairness','identity','grief'], 'Superpowers meet the social problems Virgil already knows.'),
  show('Horrible Histories', 2009, 'CBBC', ['folklore','fairness','courage'], 'How does the past look when you see who bore the consequences?'),
  show('Mister Maker', 2007, 'CBeebies', ['courage','identity'], 'Making something with what you already have.'),
  show('Little Einsteins', 2005, 'Playhouse Disney', ['teamwork','folklore','courage'], 'How did music or art become something you could participate in?'),
  show('Blue’s Clues', 1996, 'Nick Jr.', ['teamwork','courage'], 'A first encounter with finding an answer one small clue at a time.', ["Blue's Clues"]),
  show('TaleSpin', 1990, 'Disney', ['fairness','trust','teamwork'], 'Friendship, business and what you owe the people you depend on.'),
  show('The Story of Tracy Beaker', 2002, 'CBBC', ['grief','belonging','identity'], 'What does it feel like when friendship has to do some of the work of family?'),
]

export const examples = [
  {show:{title:'Scooby-Doo! Mystery Incorporated'},episode:'All Fear the Freak',
    scene:'The mystery of the Freak brings Fred’s family history and the town’s secrets into the same investigation.',
    reflection:'Once upon a time, Scooby-Doo showed me how uncomfortable finding the truth can be when you love someone who has kept it from you. The reveal is a good mystery on its own. Growing up, the part I kept thinking about was how loyalty and honesty can ask for different things.',
    source:'https://tv.apple.com/us/episode/all-fear-the-freak/umc.cmc.bbbyd73e9kix1osrn916nh6u'},
  {show:{title:'Victorious'},episode:'The Breakfast Bunch',
    scene:'Tori and her friends have to spend a Saturday in detention together after a lunch trip goes wrong.',
    reflection:'Once upon a time, a goofy detention episode made me notice how easy it is to sort people into types at school. Put the same people together outside their usual routines and all the little alliances and assumptions become visible.',
    source:'https://www.paramountplus.com/shows/video/QGgWeX5oAIiMq1hHGPux0a3fgkqoyBwM/'},
  {show:{title:'Tinga Tinga Tales'},episode:'Why Elephant Has a Trunk',
    scene:'Elephant can’t reach behind his ears. An encounter with Crocodile gives him a trunk and changes what he can do.',
    reflection:'Once upon a time, Tinga Tinga Tales showed me that a story can start with something I see every day and ask a question I never thought to ask. Elephant’s trunk gave me a way into the bigger idea that people can explain the very same world with different stories.',
    source:'https://www.youtube.com/watch?v=eMSqMlM2w5U'},
]

export const normalize = (text) => text.normalize('NFKD').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function matchesShow(show, title) {
  return [show.title, ...show.aliases].some((alias) => normalize(alias) === normalize(title))
}

const genreThemes = {
  18: ['grief', 'belonging'], 9648: ['trust'], 10751: ['belonging', 'teamwork'],
  10759: ['courage', 'teamwork'], 10762: ['folklore'], 10765: ['identity', 'courage'],
}

export function rankShows({activity = [], theme = '', selected = null} = {}) {
  const weights = new Map()
  const signals = new Map()
  for (const {title, weight, genres = []} of activity) {
    const match = catalog.find((show) => matchesShow(show, title))
    if (!match) {
      const tags = new Set(genres.flatMap((genre) => genreThemes[genre] ?? []))
      for (const tag of tags) weights.set(tag, (weights.get(tag) ?? 0) + weight / 4)
      continue
    }
    signals.set(match.title, Math.max(weight, signals.get(match.title) ?? 0))
  }
  for (const [title, weight] of signals) {
    for (const tag of catalog.find((show) => show.title === title).tags) {
      weights.set(tag, (weights.get(tag) ?? 0) + weight)
    }
  }
  if (selected) {
    for (const tag of selected.tags) weights.set(tag, (weights.get(tag) ?? 0) + 3)
  }
  const ranked = catalog.filter((show) => show.title !== selected?.title).map((show, index) => ({
    show, score: show.tags.reduce((score, tag) => score + (weights.get(tag) ?? 0), 0) +
      (signals.get(show.title) ?? 0) * 4 + (show.tags.includes(theme) ? 10000 : 0) - index / 100,
  })).sort((a, b) => b.score - a.score)
  return {personalized: signals.size > 0 || activity.some(({genres = []}) => genres.some((genre) => genreThemes[genre])), picks: ranked.slice(0, 6).map(({show}) => show)}
}
