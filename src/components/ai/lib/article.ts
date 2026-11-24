export const MAX_CONTEXT_CHARS = 24_000
export const TRUNCATION_SUFFIX = '\n\n（正文过长，已截断）'

export interface ArticleContext {
  title: string
  text: string
  truncated: boolean
}

export function truncateText(
  text: string,
  max: number = MAX_CONTEXT_CHARS,
): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false }
  const slice = text.slice(0, max)
  const boundary = slice.lastIndexOf('\n\n')
  const cut = boundary > max * 0.5 ? slice.slice(0, boundary) : slice
  return { text: `${cut}${TRUNCATION_SUFFIX}`, truncated: true }
}

export function readArticleContext(doc: Document = document): ArticleContext {
  const container = doc.querySelector('#post-container')
  const titleEl = container?.querySelector('h1')
  const bodyEl = container?.querySelector('.markdown-content')
  const rawText = ((bodyEl as HTMLElement | null)?.innerText ?? bodyEl?.textContent ?? '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const { text, truncated } = truncateText(rawText)
  const title = titleEl?.textContent?.trim() || doc.title
  return { title, text, truncated }
}
