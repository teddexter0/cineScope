import { createHash } from 'node:crypto'
import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { decodeFields, encodeFields, firestore, firestoreRoot } from '@/lib/firestore-rest.cjs'

export const dynamic = 'force-dynamic'

const id = z.string().uuid()
const trustedUrl = (host: string) => z.string().max(400).refine((value) => {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === host && !url.username && !url.password && !url.port
  } catch {
    return false
  }
}).nullable()

const entrySchema = z.object({
  id,
  show: z.object({
    id: z.number().int().positive().nullable(),
    title: z.string().trim().min(1).max(180),
    year: z.number().int().min(1800).max(2200).nullable(),
    network: z.string().trim().max(120),
    image: trustedUrl('static.tvmaze.com'),
    source: trustedUrl('www.tvmaze.com'),
  }),
  episode: z.string().trim().max(180),
  episodeSource: trustedUrl('www.tvmaze.com'),
  scene: z.string().trim().max(600),
  reflection: z.string().trim().min(3).max(1400),
})

function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

async function archivePath() {
  const userId = (await getServerSession(authOptions))?.user?.id
  if (!userId || userId === 'demo-1') return null
  return '/nostalgia_archives/' + createHash('sha256').update(userId).digest('hex')
}

export async function GET() {
  try {
    const path = await archivePath()
    if (!path) return json({ signedIn: false, entries: [] })
    const entries: object[] = []
    let pageToken: string | undefined
    do {
      const params = new URLSearchParams({ pageSize: '100', orderBy: 'updatedAt desc' })
      if (pageToken) params.set('pageToken', pageToken)
      const page = await firestore(path + '/entries?' + params)
      for (const document of page.documents ?? []) {
        const row = decodeFields(document.fields)
        const entry = entrySchema.safeParse(row)
        if (entry.success) entries.push({ ...entry.data, updatedAt: row.updatedAt })
      }
      pageToken = page.nextPageToken
    } while (pageToken)
    return json({ signedIn: true, entries })
  } catch (error) {
    console.error('[nostalgia archive]', error)
    return json({ error: 'Archive unavailable' }, 503)
  }
}

async function write(request: NextRequest, mode: 'create' | 'edit' | 'delete') {
  const origin = request.headers.get('origin')
  if (!origin || origin !== request.nextUrl.origin || !request.headers.get('content-type')?.startsWith('application/json')) {
    return json({ error: 'Same-origin JSON required' }, 403)
  }
  try {
    const path = await archivePath()
    if (!path) return json({ error: 'Sign in to CineScope' }, 401)
    const body = await request.json().catch(() => null)
    if (mode === 'delete') {
      const target = id.safeParse(body?.id)
      if (!target.success) return json({ error: 'Invalid reflection' }, 400)
      await firestore(':commit', { writes: [{ delete: firestoreRoot() + path + '/entries/' + target.data }] })
      return json({ success: true })
    }
    const parsed = entrySchema.safeParse(body)
    if (!parsed.success) return json({ error: 'Invalid reflection' }, 400)
    const entry = { ...parsed.data, updatedAt: new Date() }
    const name = firestoreRoot() + path + '/entries/' + entry.id
    await firestore(':commit', {
      writes: [{
        update: { name, fields: encodeFields(entry) },
        // A client-generated UUID lets a retried save address the same reflection.
        currentDocument: mode === 'edit' ? { exists: true } : undefined,
      }],
    })
    return json({ entry })
  } catch (error) {
    console.error('[nostalgia archive write]', error)
    return json({ error: 'Could not save reflection' }, 503)
  }
}

export const POST = (request: NextRequest) => write(request, 'create')
export const PATCH = (request: NextRequest) => write(request, 'edit')
export const DELETE = (request: NextRequest) => write(request, 'delete')
