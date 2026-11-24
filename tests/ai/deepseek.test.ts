import { describe, expect, it } from 'vitest'
import { mapApiError, parseSseDelta, parseSseLine, streamChat } from '../../src/components/ai/lib/deepseek'

describe('parseSseLine', () => {
  it('extracts delta content', () => {
    expect(parseSseLine('data: {"choices":[{"delta":{"content":"你好"}}]}')).toBe('你好')
  })

  it('ignores terminator, blanks and malformed json', () => {
    expect(parseSseLine('data: [DONE]')).toBeNull()
    expect(parseSseLine('')).toBeNull()
    expect(parseSseLine('data: {oops')).toBeNull()
    expect(parseSseLine('data: {"choices":[{"delta":{}}]}')).toBeNull()
    expect(parseSseLine(': keep-alive')).toBeNull()
  })
})

describe('parseSseDelta', () => {
  it('separates reasoning from answer text', () => {
    expect(parseSseDelta('data: {"choices":[{"delta":{"reasoning_content":"先想想"}}]}')).toEqual({
      reasoning: '先想想',
    })
    expect(parseSseDelta('data: {"choices":[{"delta":{"content":"答案"}}]}')).toEqual({ content: '答案' })
  })
})

describe('mapApiError', () => {
  it('maps auth, balance and rate errors', () => {
    expect(mapApiError(401)).toContain('API Key')
    expect(mapApiError(402)).toContain('余额')
    expect(mapApiError(429)).toContain('频繁')
    expect(mapApiError(500, 'boom')).toContain('500')
    expect(mapApiError(400, '{"error":{"message":"bad param"}}')).toContain('bad param')
  })
})

describe('streamChat', () => {
  it('yields deltas and concatenates them', async () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"你"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"好"}}]}\n\n',
      'data: [DONE]\n\n',
    ].join('')
    const fetchImpl = (async () => new Response(sse, { status: 200 })) as typeof fetch
    const chunks: string[] = []
    for await (const chunk of streamChat({
      apiKey: 'k',
      model: 'deepseek-flash',
      messages: [{ role: 'user', content: 'hi' }],
      fetchImpl,
    })) {
      chunks.push(chunk)
    }
    expect(chunks.join('')).toBe('你好')
  })

  it('throws a mapped error for non-2xx responses', async () => {
    const fetchImpl = (async () =>
      new Response('{"error":{"message":"bad key"}}', { status: 401 })) as typeof fetch
    const consume = async () => {
      for await (const _chunk of streamChat({ apiKey: 'k', model: 'deepseek-flash', messages: [], fetchImpl })) {
        void _chunk
      }
    }
    await expect(consume()).rejects.toThrow(/API Key/)
  })
})
