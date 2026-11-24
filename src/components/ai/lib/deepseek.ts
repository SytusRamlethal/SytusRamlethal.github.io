import type { AiModel, ChatMessage } from './types'

export const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/chat/completions'

export interface StreamChatOptions {
  apiKey: string
  model: AiModel
  messages: ChatMessage[]
  /** DeepSeek v4 models default to thinking mode; we turn it off unless asked. */
  thinking?: boolean
  /** Called for every reasoning_content delta (thinking mode only). */
  onReasoning?: (text: string) => void
  signal?: AbortSignal
  fetchImpl?: typeof fetch
  endpoint?: string
  temperature?: number
  maxTokens?: number
}

export interface SseDelta {
  content?: string
  reasoning?: string
}

/** Parse one SSE line from the DeepSeek stream into its delta payload. */
export function parseSseDelta(line: string): SseDelta | null {
  const trimmed = line.trim()
  if (!trimmed.startsWith('data:')) return null
  const payload = trimmed.slice(5).trim()
  if (!payload || payload === '[DONE]') return null
  try {
    const parsed = JSON.parse(payload)
    const raw = parsed?.choices?.[0]?.delta
    if (!raw) return null
    const delta: SseDelta = {}
    if (typeof raw.content === 'string' && raw.content.length > 0) delta.content = raw.content
    if (typeof raw.reasoning_content === 'string' && raw.reasoning_content.length > 0) {
      delta.reasoning = raw.reasoning_content
    }
    return delta.content || delta.reasoning ? delta : null
  } catch {
    return null
  }
}

/** Parse one SSE line and return only the answer text (reasoning is dropped). */
export function parseSseLine(line: string): string | null {
  return parseSseDelta(line)?.content ?? null
}

function extractErrorMessage(bodyText?: string): string | null {
  if (!bodyText) return null
  try {
    const parsed = JSON.parse(bodyText)
    const message = parsed?.error?.message
    return typeof message === 'string' && message.trim() ? message.trim() : null
  } catch {
    return null
  }
}

export function mapApiError(status: number, bodyText?: string): string {
  if (status === 401) return 'API Key 无效或已过期，请在设置里重新填写。'
  if (status === 402) return 'DeepSeek 账户余额不足，充值后再试。'
  if (status === 429) return '请求太频繁了，稍等几秒再试。'
  if (status >= 500) return `DeepSeek 服务暂时不可用（${status}），请稍后重试。`
  const detail = extractErrorMessage(bodyText)
  return detail ? `请求失败（${status}）：${detail}` : `请求失败（${status}）。`
}

export async function* streamChat(opts: StreamChatOptions): AsyncGenerator<string> {
  const {
    apiKey,
    model,
    messages,
    signal,
    fetchImpl = fetch,
    endpoint = DEEPSEEK_ENDPOINT,
    thinking = false,
    onReasoning,
    temperature = 0.7,
    maxTokens,
  } = opts

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      temperature,
      max_tokens: maxTokens ?? (thinking ? 4096 : 2048),
      thinking: { type: thinking ? 'enabled' : 'disabled' },
    }),
    signal,
  })

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '')
    throw new Error(mapApiError(response.status, bodyText))
  }
  if (!response.body) throw new Error('DeepSeek 返回了空响应。')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newlineIndex = buffer.indexOf('\n')
      while (newlineIndex >= 0) {
        const line = buffer.slice(0, newlineIndex)
        buffer = buffer.slice(newlineIndex + 1)
        const delta = parseSseDelta(line)
        if (delta?.reasoning && onReasoning) onReasoning(delta.reasoning)
        if (delta?.content) yield delta.content
        newlineIndex = buffer.indexOf('\n')
      }
    }
    const tail = parseSseDelta(buffer)
    if (tail?.reasoning && onReasoning) onReasoning(tail.reasoning)
    if (tail?.content) yield tail.content
  } finally {
    try {
      reader.releaseLock()
    } catch {
      /* already released */
    }
  }
}
