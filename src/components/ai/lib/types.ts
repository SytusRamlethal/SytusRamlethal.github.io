export type AiModel = 'deepseek-flash' | 'deepseek-v4-pro'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AiSettings {
  apiKey: string
  model: AiModel
  /** DeepSeek v4 models think before answering; off keeps replies snappy. */
  thinking: boolean
}

export type QuickAction = 'summary' | 'quiz' | 'explain-selection'
