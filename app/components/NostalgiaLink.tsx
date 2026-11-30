'use client'

import { usePathname } from 'next/navigation'

const mainPages = new Set(['/', '/dashboard', '/discover', '/watchlist', '/ratings', '/people', '/social'])

export default function NostalgiaLink() {
  const pathname = usePathname()
  if (!mainPages.has(pathname)) return null

  return (
    <a
      href="/nostalgia-storytelling/index.html"
      className="nostalgia-link"
      aria-label="Nostalgia Storytelling"
      title="Nostalgia Storytelling"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/nostalgia-storytelling/rewind.svg" width="34" height="32" alt="" />
      <span>Nostalgia</span>
    </a>
  )
}
