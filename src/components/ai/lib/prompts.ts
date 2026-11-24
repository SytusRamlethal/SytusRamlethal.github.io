import type { ArticleContext } from './article'
import type { QuickAction } from './types'

export const QUICK_ACTION_LABELS: Record<QuickAction, string> = {
  summary: '总结全文',
  quiz: '出复习题',
  'explain-selection': '解释选中',
}

export function buildSystemPrompt(article: ArticleContext): string {
  return [
    '你是嵌入在「Sytusの窝」博客 App 里的 AI 阅读助手。读者是博主 Sytus Ramlethal，文章多为学习笔记（前端、计算机网络、管理学、雅思等）。',
    `当前文章：《${article.title}》`,
    '规则：',
    '1. 优先依据当前文章回答；文章没写的内容可以补充通用知识，但要标明「文章未提到，补充说明：」。',
    '2. 用简体中文，简洁分点，适合手机阅读；数学公式用 $...$，代码用围栏代码块。',
    '3. 不编造文章里没有的结论、引用或链接。',
    '4. 引用原文时摘抄不超过 50 字，并注明「原文：…」。',
    '文章正文：',
    '<article>',
    article.text,
    '</article>',
  ].join('\n')
}

export function buildQuickActionPrompt(action: QuickAction, selection = ''): string {
  switch (action) {
    case 'summary':
      return '请用 3–6 个要点总结这篇文章，每点一句话，最后补一句「一句话总结」。'
    case 'quiz':
      return '根据这篇文章出 5 道复习题（3 道选择/填空、2 道简答）。先给题目，另起一行写「--- 答案 ---」再给答案与解析。'
    case 'explain-selection': {
      const text = selection.trim()
      if (!text) return ''
      return `请解释这段内容并结合上下文说明：\n> ${text}\n\n说明它在讲什么、怎么用，必要时举例。`
    }
    default:
      return ''
  }
}
