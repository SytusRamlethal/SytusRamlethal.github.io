import { describe, expect, it } from 'vitest'
import { renderMarkdown } from '../../src/components/ai/lib/markdown'

describe('renderMarkdown', () => {
  it('renders headings and code fences', () => {
    const html = renderMarkdown('## hi\n\n```js\n1\n```')
    expect(html).toContain('<h2')
    expect(html).toContain('<pre')
  })

  it('escapes raw html instead of executing it', () => {
    const html = renderMarkdown('<script>alert(1)</script>')
    expect(html).not.toContain('<script')
  })

  it('opens external links in a new context', () => {
    const html = renderMarkdown('[x](https://example.com)')
    expect(html).toContain('target="_blank"')
  })
})
