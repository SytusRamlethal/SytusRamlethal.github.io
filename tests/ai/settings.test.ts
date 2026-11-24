import { describe, expect, it } from 'vitest'
import { DEFAULT_MODEL, loadSettings, saveSettings } from '../../src/components/ai/lib/settings'

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  }
}

describe('settings', () => {
  it('returns null when nothing is stored', () => {
    expect(loadSettings(fakeStorage())).toBeNull()
  })

  it('round-trips a saved key and model', () => {
    const storage = fakeStorage()
    saveSettings({ apiKey: ' sk-test ', model: 'deepseek-v4-pro', thinking: true }, storage)
    expect(loadSettings(storage)).toEqual({
      apiKey: 'sk-test',
      model: 'deepseek-v4-pro',
      thinking: true,
    })
  })

  it('falls back to the default model and rejects broken json', () => {
    const storage = fakeStorage({ ['fuwari.ai.settings']: '{"apiKey":"k"}' })
    expect(loadSettings(storage)).toEqual({ apiKey: 'k', model: DEFAULT_MODEL, thinking: false })
    expect(loadSettings(fakeStorage({ ['fuwari.ai.settings']: '{oops' }))).toBeNull()
  })
})
