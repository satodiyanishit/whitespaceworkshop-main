import localFont from 'next/font/local'

/**
 * Aspekta has no ₹. The studio's PDFs fell back to Myriad Pro for it (an
 * Adobe font we can't ship); this is the single ₹ glyph from Noto Sans
 * (OFL), so the symbol looks the same on every computer. It is listed after
 * Aspekta, so it is only ever used for that one character and never sets
 * the line height.
 */
export const rupeeFont = localFont({
  src: '../../app/fonts/NotoSansRupee.woff2',
  variable: '--font-rupee',
  weight: '400',
  display: 'block',
})
