import './globals.css'
import localFont from 'next/font/local'
import { Providers } from '@/components/providers'

/** Aspekta (OFL, github.com/ivodolenc/aspekta) — one variable file, every weight. */
const aspekta = localFont({
  src: './fonts/AspektaVF.woff2',
  variable: '--font-aspekta',
  weight: '100 900',
  display: 'swap',
})

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={aspekta.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
