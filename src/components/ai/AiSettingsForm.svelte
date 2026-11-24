<script lang="ts">
  import { DEFAULT_MODEL } from './lib/settings'
  import type { AiModel, AiSettings } from './lib/types'

  let {
    settings,
    onSave,
  }: { settings: AiSettings | null; onSave: (settings: AiSettings) => void } = $props()

  let apiKey = $state(settings?.apiKey ?? '')
  let model = $state<AiModel>(settings?.model ?? DEFAULT_MODEL)
  let thinking = $state(settings?.thinking ?? false)
  let showKey = $state(false)
  let formError = $state('')

  function submit(event: SubmitEvent) {
    event.preventDefault()
    const key = apiKey.trim()
    if (!key) {
      formError = '请先填写 API Key'
      return
    }
    if (!key.startsWith('sk-')) {
      formError = 'DeepSeek 的 Key 一般以 sk- 开头，请检查一下'
      return
    }
    formError = ''
    onSave({ apiKey: key, model, thinking })
  }
</script>

<form class="flex flex-col gap-3.5 px-4 py-5" onsubmit={submit}>
  <div>
    <h3 class="text-sm font-bold text-black/85 dark:text-white/85">配置 DeepSeek</h3>
    <p class="mt-1 text-xs leading-relaxed text-black/45 dark:text-white/45">
      Key 只保存在这台设备的本地存储里，直接用于调用 DeepSeek 接口，不会发往别处。
    </p>
  </div>

  <label class="block">
    <span class="mb-1.5 block text-xs font-medium text-black/65 dark:text-white/65">API Key</span>
    <span class="relative block">
      <input
        type={showKey ? 'text' : 'password'}
        bind:value={apiKey}
        placeholder="sk-..."
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        class="w-full rounded-xl border border-black/10 bg-black/[0.03] px-3 py-2 pr-14 text-sm outline-none transition focus:border-[var(--primary)] dark:border-white/10 dark:bg-white/5"
      />
      <button
        type="button"
        class="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[0.7rem] text-black/50 active:bg-black/10 dark:text-white/50 dark:active:bg-white/10"
        onclick={() => (showKey = !showKey)}
      >
        {showKey ? '隐藏' : '显示'}
      </button>
    </span>
  </label>

  <label class="block">
    <span class="mb-1.5 block text-xs font-medium text-black/65 dark:text-white/65">模型</span>
    <select
      bind:value={model}
      class="w-full rounded-xl border border-black/10 bg-black/[0.03] px-3 py-2 text-sm outline-none transition focus:border-[var(--primary)] dark:border-white/10 dark:bg-white/5"
    >
      <option value="deepseek-flash">deepseek-flash · 快</option>
      <option value="deepseek-v4-pro">deepseek-v4-pro · 更强</option>
    </select>
  </label>

  <label class="flex items-start gap-2.5 rounded-xl bg-black/[0.03] px-3 py-2.5 dark:bg-white/[0.05]">
    <input type="checkbox" bind:checked={thinking} class="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
    <span class="text-xs leading-relaxed text-black/65 dark:text-white/65">
      <span class="font-medium">深度思考</span>
      <span class="mt-0.5 block text-black/40 dark:text-white/40">先推理再回答，更细但更慢。日常问答建议关闭。</span>
    </span>
  </label>

  {#if formError}
    <p class="text-xs text-red-500">{formError}</p>
  {/if}

  <button
    type="submit"
    class="mt-1 w-full rounded-xl bg-[var(--primary)] py-2.5 text-sm font-medium text-white transition active:scale-[0.98]"
  >
    保存并开始
  </button>

  <a
    href="https://platform.deepseek.com/api_keys"
    target="_blank"
    rel="noopener noreferrer"
    class="text-center text-[0.7rem] text-[var(--primary)] underline underline-offset-2"
  >
    去 DeepSeek 开放平台创建 Key
  </a>
</form>
