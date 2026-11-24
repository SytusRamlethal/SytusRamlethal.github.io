<script lang="ts">
  import { renderMarkdown } from './lib/markdown'

  let {
    role,
    content,
    pending = false,
    pendingLabel = '思考中…',
  }: {
    role: 'system' | 'user' | 'assistant'
    content: string
    pending?: boolean
    pendingLabel?: string
  } = $props()

  const html = $derived(role === 'assistant' ? renderMarkdown(content) : '')
</script>

{#if role === 'user'}
  <div class="flex justify-end">
    <div
      class="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[var(--btn-regular-bg)] px-3.5 py-2 text-[0.9rem] leading-relaxed text-black/85 dark:text-white/85"
    >
      {content}
    </div>
  </div>
{:else}
  <div
    class="ai-md custom-md prose dark:prose-invert prose-sm !max-w-none text-[0.9rem] leading-relaxed text-black/85 dark:text-white/85"
  >
    {#if content}
      {@html html}
      {#if pending}<span class="ai-cursor"></span>{/if}
    {:else if pending}
      <span class="inline-flex items-center gap-1.5" aria-label="正在思考">
        <span class="ai-dot"></span>
        <span class="ai-dot"></span>
        <span class="ai-dot"></span>
        <span class="text-xs text-black/40 dark:text-white/35">{pendingLabel}</span>
      </span>
    {/if}
  </div>
{/if}

<style>
  .ai-md :global(> :first-child) {
    margin-top: 0;
  }
  .ai-md :global(> :last-child) {
    margin-bottom: 0;
  }
  .ai-md :global(p) {
    margin: 0.4rem 0;
  }
  .ai-md :global(ul),
  .ai-md :global(ol) {
    margin: 0.4rem 0;
    padding-left: 1.15rem;
  }
  .ai-md :global(li) {
    margin: 0.15rem 0;
  }
  .ai-md :global(h1),
  .ai-md :global(h2),
  .ai-md :global(h3) {
    margin: 0.6rem 0 0.35rem;
    font-size: 1rem;
  }
  .ai-md :global(pre) {
    margin: 0.5rem 0;
    padding: 0.6rem 0.75rem;
    font-size: 0.78rem;
  }
  .ai-md :global(blockquote) {
    margin: 0.5rem 0;
    padding-left: 0.6rem;
  }
  .ai-md :global(table) {
    font-size: 0.8rem;
  }

  .ai-cursor {
    display: inline-block;
    width: 0.4rem;
    height: 0.95rem;
    margin-left: 0.15rem;
    vertical-align: -0.15rem;
    background: var(--primary);
    border-radius: 1px;
    animation: ai-blink 1s steps(2, start) infinite;
  }

  .ai-dot {
    width: 5px;
    height: 5px;
    border-radius: 9999px;
    background: currentColor;
    opacity: 0.55;
    animation: ai-bounce 0.9s ease-in-out infinite;
  }
  .ai-dot:nth-child(2) {
    animation-delay: 0.12s;
  }
  .ai-dot:nth-child(3) {
    animation-delay: 0.24s;
  }

  @keyframes ai-blink {
    to {
      visibility: hidden;
    }
  }
  @keyframes ai-bounce {
    0%,
    100% {
      transform: translateY(0);
      opacity: 0.4;
    }
    50% {
      transform: translateY(-3px);
      opacity: 1;
    }
  }
</style>
