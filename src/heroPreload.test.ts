import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const html = readFileSync('index.html', 'utf8')
const preloads = html.match(/<link\s[^>]*?rel="preload"[^>]*?\/>/g) ?? []
const images = preloads.filter((link) => link.includes('as="image"'))

describe('home page preloads', () => {
  it('preloads each hero composition at the breakpoint the picture element uses', () => {
    expect(images).toHaveLength(2)
    const [mobile, desktop] = images
    expect(mobile).toContain('media="(max-width: 899px)"')
    expect(desktop).toContain('media="(min-width: 900px)"')
    for (const [link, file] of [
      [mobile, 'S1P-ILL-002_shared-table_mobile'],
      [desktop, 'S1P-ILL-001_shared-table_desktop'],
    ]) {
      expect(link).toContain(`${file}@1x.webp 1x`)
      expect(link).toContain(`${file}@2x.webp 2x`)
      expect(link).toContain('fetchpriority="high"')
    }
  })

  it('points every preload at a file that exists', () => {
    const paths = preloads.join(' ').match(/\.\/src\/assets\/[^\s",]+/g) ?? []
    expect(paths.length).toBeGreaterThan(0)
    paths.forEach((path) => expect(() => readFileSync(path)).not.toThrow())
  })

  it('preloads both fonts as CORS requests, so each is fetched once', () => {
    const fonts = preloads.filter((link) => link.includes('as="font"'))
    expect(fonts).toHaveLength(2)
    fonts.forEach((link) => expect(link).toContain('crossorigin'))
  })
})
