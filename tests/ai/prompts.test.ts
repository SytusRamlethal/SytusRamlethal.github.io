import { describe, expect, it } from 'vitest'
import { buildQuickActionPrompt, buildSystemPrompt } from '../../src/components/ai/lib/prompts'

describe('buildSystemPrompt', () => {
  it('embeds the article and the grounding rules', () => {
    const prompt = buildSystemPrompt({ title: 'Redux', text: 'Store 是状态容器。', truncated: false })
    expect(prompt).toContain('Redux')
    expect(prompt).toContain('Store 是状态容器。')
    expect(prompt).toContain('文章未提到，补充说明')
  })
})

describe('buildQuickActionPrompt', () => {
  it('returns a summary instruction', () => {
    expect(buildQuickActionPrompt('summary')).toContain('总结')
  })

  it('returns a quiz instruction', () => {
    expect(buildQuickActionPrompt('quiz')).toContain('复习题')
  })

  it('quotes the selection for explain-selection', () => {
    expect(buildQuickActionPrompt('explain-selection', 'store 是对象')).toContain('store 是对象')
  })

  it('is empty when there is no selection', () => {
    expect(buildQuickActionPrompt('explain-selection', '   ')).toBe('')
  })
})
