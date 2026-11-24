import { describe, expect, it } from 'vitest'
import { MAX_CONTEXT_CHARS, truncateText } from '../../src/components/ai/lib/article'

describe('truncateText', () => {
  it('keeps short text untouched', () => {
    expect(truncateText('hello', 100)).toEqual({ text: 'hello', truncated: false })
  })

  it('cuts hard when there is no paragraph boundary', () => {
    expect(truncateText('a'.repeat(10), 5)).toEqual({
      text: 'aaaaa\n\n（正文过长，已截断）',
      truncated: true,
    })
  })

  it('cuts at the last paragraph boundary in the window', () => {
    const text = `${'x'.repeat(60)}\n\n${'y'.repeat(60)}`
    const result = truncateText(text, 100)
    expect(result.truncated).toBe(true)
    expect(result.text.startsWith('x'.repeat(60))).toBe(true)
    expect(result.text.endsWith('（正文过长，已截断）')).toBe(true)
  })

  it('uses a 24k default budget', () => {
    expect(MAX_CONTEXT_CHARS).toBe(24_000)
  })
})
