import { getServerSession } from 'next-auth'
import { NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export async function GET() {
  try {
    const userId = (await getServerSession(authOptions))?.user?.id
    if (!userId || userId === 'demo-1') return json({ titles: [] }, 401)

    const options = {
      where: { userId },
      include: { movie: { select: { title: true, status: true, genres: true } } },
      take: 100,
    } as const
    const [ratings, episodeReviews, watchlist] = await Promise.all([
      prisma.rating.findMany({ ...options, orderBy: { updatedAt: 'desc' } }),
      prisma.episodeReview.findMany({ ...options, orderBy: { updatedAt: 'desc' } }),
      prisma.watchlistItem.findMany({ ...options, orderBy: { addedAt: 'desc' } }),
    ])
    const titles = new Map<string, { title: string; weight: number; genres: number[] }>()
    const add = (movie: { title: string; genres: unknown }, weight: number) => {
      const current = titles.get(movie.title)
      if (current && current.weight >= weight) return
      const genres = Array.isArray(movie.genres) ? movie.genres.flatMap((genre) => {
        const value = genre && typeof genre === 'object' && 'id' in genre ? genre.id : genre
        return typeof value === 'number' && Number.isSafeInteger(value) ? [value] : []
      }) : []
      titles.set(movie.title, { title: movie.title, weight, genres })
    }
    for (const item of ratings) {
      if (item.movie.status === 'tv' && item.rating >= 6) add(item.movie, item.rating / 2)
    }
    for (const item of episodeReviews) {
      if (item.rating >= 6) add(item.movie, item.rating / 2)
    }
    for (const item of watchlist) {
      if (item.movie.status === 'tv') add(item.movie, item.status === 'watched' ? 3 : 1)
    }
    return json({ titles: Array.from(titles.values()) })
  } catch (error) {
    console.error('[nostalgia activity]', error)
    return json({ error: 'CineScope activity unavailable' }, 503)
  }
}
