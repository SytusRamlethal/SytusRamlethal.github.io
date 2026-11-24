import type { AiModel, AiSettings } from './types'

export const SETTINGS_STORAGE_KEY = 'fuwari.ai.settings'
export const DEFAULT_MODEL: AiModel = 'deepseek-flash'

type ReadStorage = Pick<Storage, 'getItem'>
type WriteStorage = Pick<Storage, 'setItem'>

export function loadSettings(storage: ReadStorage | null = globalThis.localStorage): AiSettings | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AiSettings>
    const apiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : ''
    if (!apiKey) return null
    const model: AiModel = parsed.model === 'deepseek-v4-pro' ? 'deepseek-v4-pro' : DEFAULT_MODEL
    return { apiKey, model, thinking: parsed.thinking === true }
  } catch {
    return null
  }
}

export function saveSettings(settings: AiSettings, storage: WriteStorage | null = globalThis.localStorage): void {
  if (!storage) return
  storage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      apiKey: settings.apiKey.trim(),
      model: settings.model,
      thinking: settings.thinking === true,
    }),
  )
}
