<script lang="ts">
  import { onMount } from 'svelte'
  import AiMessage from './AiMessage.svelte'
  import AiSettingsForm from './AiSettingsForm.svelte'
  import { readArticleContext, type ArticleContext } from './lib/article'
  import { streamChat } from './lib/deepseek'
  import { buildQuickActionPrompt, buildSystemPrompt, QUICK_ACTION_LABELS } from './lib/prompts'
  import { loadSettings, saveSettings } from './lib/settings'
  import type { AiSettings, ChatMessage, QuickAction } from './lib/types'

  const HISTORY_LIMIT = 12
  const SELECTION_LIMIT = 2000

  let open = $state(false)
  let showSettings = $state(false)
  let settings = $state<AiSettings | null>(null)
  let messages = $state<ChatMessage[]>([])
  let streaming = $state(false)
  let error = $state<string | null>(null)
  let draft = $state('')
  let selection = $state('')
  let article = $state<ArticleContext | null>(null)
  let listEl = $state<HTMLDivElement | null>(null)
  let controller: AbortController | null = null
  let flushTimer: ReturnType<typeof setTimeout> | null = null
  let pendingBuffer = ''
  let history: ChatMessage[] = []

  const canExplain = $derived(selection.trim().length > 0)

  onMount(() => {
    settings = loadSettings()

    const onSelectionChange = () => recordSelection()
    const onCloseRequest = () => {
      if (open) closeDrawer()
    }
    document.addEventListener('selectionchange', onSelectionChange)
    window.addEventListener('fuwari:ai-close-request', onCloseRequest as EventListener)

    return () => {
      document.removeEventListener('selectionchange', onSelectionChange)
      window.removeEventListener('fuwari:ai-close-request', onCloseRequest as EventListener)
      controller?.abort()
      if (flushTimer) clearTimeout(flushTimer)
    }
  })

  $effect(() => {
    // native back handler (MainActivity.onBackPressed) reads this flag
    ;(window as unknown as Record<string, unknown>).__fuwariAiOpen = open
  })

  $effect(() => {
    // keep the view pinned to the newest token
    void messages.length
    void messages[messages.length - 1]?.content
    void open
    if (open) scrollToBottom()
  })

  function recordSelection() {
    const sel = window.getSelection()
    const text = sel?.toString().trim() ?? ''
    if (text.length < 2) return
    const anchor = sel?.anchorNode
    const container = document.querySelector('#post-container')
    if (anchor && container && container.contains(anchor)) {
      selection = text.slice(0, SELECTION_LIMIT)
    }
  }

  function openDrawer() {
    article ??= readArticleContext()
    open = true
    showSettings = !settings
  }

  function closeDrawer() {
    open = false
    showSettings = false
  }

  function handleSave(next: AiSettings) {
    saveSettings(next)
    settings = next
    showSettings = false
    error = null
  }

  function scrollToBottom() {
    const el = listEl
    if (!el) return
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight
    })
  }

  function flushStream() {
    if (!pendingBuffer) return
    const last = messages[messages.length - 1]
    if (last && last.role === 'assistant') {
      messages[messages.length - 1] = { ...last, content: last.content + pendingBuffer }
    }
    pendingBuffer = ''
    scrollToBottom()
  }

  function scheduleFlush() {
    if (flushTimer) return
    flushTimer = setTimeout(() => {
      flushTimer = null
      flushStream()
    }, 40)
  }

  function stop() {
    controller?.abort()
    controller = null
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    flushStream()
    streaming = false
  }

  function resetChat() {
    stop()
    messages = []
    history = []
    error = null
    draft = ''
  }

  async function run(prompt: string, display: string) {
    if (!settings || streaming || !prompt) return
    article ??= readArticleContext()
    error = null

    messages = [...messages, { role: 'user', content: display }, { role: 'assistant', content: '' }]
    streaming = true
    const localController = new AbortController()
    controller = localController

    const userMessage: ChatMessage = { role: 'user', content: prompt }
    const apiMessages: ChatMessage[] = [
      { role: 'system', content: buildSystemPrompt(article) },
      ...history.slice(-HISTORY_LIMIT),
      userMessage,
    ]

    try {
      let answer = ''
      for await (const delta of streamChat({
        apiKey: settings.apiKey,
        model: settings.model,
        messages: apiMessages,
        thinking: settings.thinking,
        signal: localController.signal,
      })) {
        answer += delta
        pendingBuffer += delta
        scheduleFlush()
      }
      flushStream()
      if (answer.trim()) {
        history = [
          ...history.slice(-(HISTORY_LIMIT - 2)),
          userMessage,
          { role: 'assistant', content: answer },
        ]
      }
    } catch (err) {
      if (flushTimer) {
        clearTimeout(flushTimer)
        flushTimer = null
      }
      flushStream()
      const last = messages[messages.length - 1]
      const aborted = err instanceof DOMException && err.name === 'AbortError'
      if (last?.role === 'assistant' && !last.content) {
        messages = messages.slice(0, -1)
      }
      if (!aborted) {
        const message = err instanceof Error ? err.message : ''
        error = /fetch|network|NetworkError/i.test(message)
          ? '网络连接失败，检查一下网络再试。'
          : message || '请求失败，请重试。'
      }
    } finally {
      if (flushTimer) {
        clearTimeout(flushTimer)
        flushTimer = null
      }
      streaming = false
      controller = null
    }
  }

  function sendDraft() {
    const text = draft.trim()
    if (!text || streaming) return
    draft = ''
    void run(text, text)
  }

  function runQuickAction(action: QuickAction) {
    if (streaming) return
    const prompt = buildQuickActionPrompt(action, selection)
    if (!prompt) return
    const display =
      action === 'explain-selection'
        ? `解释选中：${selection.slice(0, 36)}${selection.length > 36 ? '…' : ''}`
        : QUICK_ACTION_LABELS[action]
    void run(prompt, display)
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault()
      sendDraft()
    }
  }
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && open) closeDrawer()
  }}
/>

{#if !open}
  <button class="ai-fab" type="button" aria-label="打开 AI 阅读助手" onclick={openDrawer}>
    <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
      <path d="M12 2.4l1.95 5.05L19 9.4l-5.05 1.95L12 16.4l-1.95-5.05L5 9.4l5.05-1.95L12 2.4z" />
      <path d="M18.6 14.6l.85 2.15 2.15.85-2.15.85-.85 2.15-.85-2.15-2.15-.85 2.15-.85.85-2.15z" />
    </svg>
  </button>
{/if}

<div class="ai-backdrop" class:show={open} role="presentation" onclick={closeDrawer}></div>

<section class="ai-panel" class:open aria-label="AI 阅读助手" inert={!open}>
  <header class="flex items-center justify-between gap-2 border-b border-black/5 px-4 pb-3 pt-3.5 dark:border-white/10">
    <div class="flex min-w-0 items-center gap-2.5">
      <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-[0.7rem] font-bold text-white">AI</span>
      <div class="min-w-0">
        <div class="text-sm font-bold text-black/85 dark:text-white/85">阅读助手</div>
        <div class="truncate text-[0.7rem] text-black/45 dark:text-white/45">{article?.title ?? '当前文章'}</div>
      </div>
    </div>
    <div class="flex shrink-0 items-center gap-1">
      <button
        type="button"
        class="ai-icon-btn"
        aria-label="设置"
        onclick={() => (showSettings = !showSettings)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.1A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.1A1.7 1.7 0 0 0 21 10.1h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1z" />
        </svg>
      </button>
      <button type="button" class="ai-icon-btn" aria-label="关闭" onclick={closeDrawer}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  </header>

  {#if !settings || showSettings}
    <div class="flex-1 overflow-y-auto overscroll-contain">
      <AiSettingsForm {settings} onSave={handleSave} />
    </div>
  {:else}
    <div class="flex-1 overflow-y-auto overscroll-contain px-4 py-4" bind:this={listEl}>
      {#if messages.length === 0}
        <div class="rounded-2xl border border-dashed border-black/10 px-4 py-5 text-center dark:border-white/15">
          <p class="text-sm font-bold text-black/75 dark:text-white/75">基于本文的 AI 助手</p>
          <p class="mt-1.5 text-xs leading-relaxed text-black/45 dark:text-white/45">
            可以让我总结这篇文章、出复习题，或先在文章里选中一段文字，再点「解释选中」。
          </p>
          {#if article?.truncated}
            <p class="mt-2.5 text-[0.7rem] text-amber-600 dark:text-amber-400">
              文章较长，已截取前 24000 字作为上下文
            </p>
          {/if}
        </div>
      {:else}
        <div class="flex flex-col gap-3.5">
          {#each messages as message, index (index)}
            <AiMessage
              role={message.role}
              content={message.content}
              pending={streaming && index === messages.length - 1 && message.role === 'assistant'}
              pendingLabel={settings.thinking ? '深度思考中…' : '思考中…'}
            />
          {/each}
        </div>
      {/if}

      {#if error}
        <div class="mt-3 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-xs text-red-600 dark:text-red-300">
          <p class="leading-relaxed">{error}</p>
          <div class="mt-2 flex gap-2">
            <button type="button" class="rounded-lg bg-white/70 px-2 py-1 text-[0.7rem] active:scale-95 dark:bg-white/10" onclick={() => (error = null)}>知道了</button>
            <button type="button" class="rounded-lg bg-white/70 px-2 py-1 text-[0.7rem] active:scale-95 dark:bg-white/10" onclick={() => { error = null; showSettings = true }}>去设置</button>
          </div>
        </div>
      {/if}
    </div>

    <div class="flex gap-2 overflow-x-auto px-4 pb-2">
      <button type="button" class="ai-chip" disabled={streaming} onclick={() => runQuickAction('summary')}>总结全文</button>
      <button type="button" class="ai-chip" disabled={streaming} onclick={() => runQuickAction('quiz')}>出复习题</button>
      <button type="button" class="ai-chip" disabled={streaming || !canExplain} onclick={() => runQuickAction('explain-selection')}>解释选中</button>
      <button type="button" class="ai-chip" disabled={streaming || messages.length === 0} onclick={resetChat}>清空</button>
    </div>

    <form
      class="flex items-end gap-2 px-3 pb-1"
      onsubmit={(event) => {
        event.preventDefault()
        sendDraft()
      }}
    >
      <textarea
        bind:value={draft}
        rows="1"
        placeholder={canExplain ? `已选中 ${selection.length} 字，可追问…` : '就这篇文章问点什么…'}
        disabled={streaming}
        onkeydown={onKeydown}
        class="max-h-28 flex-1 resize-none rounded-xl bg-black/[0.04] px-3 py-2.5 text-sm leading-relaxed outline-none transition placeholder:text-black/35 disabled:opacity-60 dark:bg-white/[0.06] dark:placeholder:text-white/30"
      ></textarea>
      {#if streaming}
        <button type="button" class="ai-send" aria-label="停止生成" onclick={stop}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
        </button>
      {:else}
        <button type="submit" class="ai-send" aria-label="发送" disabled={!draft.trim()}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d="M3.4 20.6 21 12 3.4 3.4l2.8 7.1L15 12l-8.8 1.5-2.8 7.1z" />
          </svg>
        </button>
      {/if}
    </form>

    <p class="pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-1.5 text-center text-[0.65rem] text-black/35 dark:text-white/35">
      AI 可能出错，请对照原文核对
    </p>
  {/if}
</section>

<style>
  .ai-fab {
    position: fixed;
    z-index: 60;
    right: 1rem;
    bottom: calc(1rem + env(safe-area-inset-bottom));
    display: flex;
    height: 3.25rem;
    width: 3.25rem;
    align-items: center;
    justify-content: center;
    border-radius: 9999px;
    color: #fff;
    background: linear-gradient(135deg, var(--primary), color-mix(in srgb, var(--primary) 75%, #000));
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }
  .ai-fab:active {
    transform: scale(0.92);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.24);
  }

  .ai-backdrop {
    position: fixed;
    inset: 0;
    z-index: 61;
    background: rgba(0, 0, 0, 0.45);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.25s ease;
  }
  .ai-backdrop.show {
    opacity: 1;
    pointer-events: auto;
  }

  .ai-panel {
    position: fixed;
    z-index: 62;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    height: 85dvh;
    max-height: 85dvh;
    background: var(--card-bg);
    border-radius: var(--radius-large) var(--radius-large) 0 0;
    box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.25);
    transform: translateY(103%);
    transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .ai-panel.open {
    transform: translateY(0);
  }

  @media (min-width: 768px) {
    .ai-panel {
      left: auto;
      right: 0;
      top: 0;
      bottom: 0;
      height: 100dvh;
      max-height: 100dvh;
      width: 420px;
      border-radius: var(--radius-large) 0 0 var(--radius-large);
      transform: translateX(103%);
    }
    .ai-panel.open {
      transform: translateX(0);
    }
  }

  .ai-icon-btn {
    display: flex;
    height: 2rem;
    width: 2rem;
    align-items: center;
    justify-content: center;
    border-radius: 0.65rem;
    color: rgba(0, 0, 0, 0.55);
    transition: background 0.15s ease;
  }
  .ai-icon-btn:active {
    background: rgba(0, 0, 0, 0.08);
  }
  :global(.dark) .ai-icon-btn {
    color: rgba(255, 255, 255, 0.6);
  }
  :global(.dark) .ai-icon-btn:active {
    background: rgba(255, 255, 255, 0.12);
  }

  .ai-chip {
    flex-shrink: 0;
    border-radius: 9999px;
    background: rgba(0, 0, 0, 0.05);
    padding: 0.4rem 0.8rem;
    font-size: 0.75rem;
    color: rgba(0, 0, 0, 0.7);
    transition: transform 0.15s ease, background 0.15s ease;
  }
  .ai-chip:active {
    transform: scale(0.95);
  }
  .ai-chip:disabled {
    opacity: 0.35;
  }
  :global(.dark) .ai-chip {
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.75);
  }

  .ai-send {
    display: flex;
    height: 2.5rem;
    width: 2.5rem;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    border-radius: 9999px;
    background: var(--primary);
    color: #fff;
    transition: transform 0.15s ease, opacity 0.15s ease;
  }
  .ai-send:active {
    transform: scale(0.92);
  }
  .ai-send:disabled {
    opacity: 0.4;
  }
</style>
