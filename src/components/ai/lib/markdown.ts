import markdownit from 'markdown-it'

const md = markdownit({ html: false, linkify: true, breaks: true })

const defaultLinkOpen = md.renderer.rules.link_open
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx]
  const href = token.attrGet('href') ?? ''
  if (/^https?:\/\//i.test(href)) {
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener noreferrer')
  }
  return defaultLinkOpen
    ? defaultLinkOpen(tokens, idx, options, env, self)
    : self.renderToken(tokens, idx, options)
}

/** Render trusted-ish Markdown from the model. Raw HTML stays escaped (html: false). */
export function renderMarkdown(source: string): string {
  if (!source.trim()) return ''
  return md.render(source)
}
