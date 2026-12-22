import type { Metadata } from 'next'
import { profile } from './cv-content'
import './globals.css'

const title = `${profile.name} — ${profile.title}`
const description = 'Full stack software engineer in Munich, Germany. Explore ContractHero, Track Time, and my experience building web applications and serverless services.'

export const metadata: Metadata = {
  title,
  description,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
