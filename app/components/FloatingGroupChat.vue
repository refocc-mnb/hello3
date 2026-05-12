<template>
  <div
    v-if="mounted"
    class="fixed bottom-6 right-6 z-[9999]"
    @click.stop
  >
    <section
      v-show="open"
      class="mb-3 flex h-[min(32rem,calc(100dvh-6rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl"
    >
      <header class="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div class="min-w-0">
          <h2 class="truncate text-sm font-semibold">{{ groupTitle }}</h2>
          <p class="text-xs text-slate-500">{{ messages.length }}</p>
        </div>

        <div class="flex items-center gap-1">
          <UButton
            icon="i-lucide-trash-2"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Clear messages"
            @click.stop="clearMessages"
          />
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Close chat"
            @click.stop="closeChat"
          />
        </div>
      </header>

      <div ref="listRef" class="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-3">
        <div v-if="messages.length === 0" class="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
          No messages in this page group.
        </div>

        <article
          v-for="message in messages"
          :key="message.id"
          class="flex gap-2"
        >
          <UAvatar :text="message.author.slice(0, 1).toUpperCase()" size="sm" />
          <div class="min-w-0 flex-1">
            <div class="mb-1 flex items-center gap-2">
              <span class="text-sm font-medium">{{ message.author }}</span>
              <span class="text-xs text-slate-400">{{ message.time }}</span>
            </div>
            <p class="break-words rounded-lg bg-white px-3 py-2 text-sm text-slate-700 shadow-sm">
              {{ message.text }}
            </p>
          </div>
        </article>
      </div>

      <form class="border-t border-slate-200 bg-white p-3" @submit.prevent="sendMessage">
        <div class="flex gap-2">
          <UInput
            v-model="draft"
            placeholder="Send a message"
            autocomplete="off"
            class="min-w-0 flex-1"
          />
          <UButton
            type="submit"
            icon="i-lucide-send"
            color="primary"
            :disabled="!draft.trim()"
          />
        </div>
      </form>
    </section>

    <button
      type="button"
      class="flex h-12 items-center gap-2 rounded-full bg-blue-600 px-4 text-sm font-medium text-white shadow-xl ring-4 ring-white transition hover:bg-blue-500"
      aria-label="Open group chat"
      @click.stop="toggleOpen"
    >
      <UIcon name="i-lucide-message-circle" class="size-5" />
      <span>Chat</span>
      <span
        v-if="!open && messages.length > 0"
        class="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-red-500 text-xs text-white"
      >
        {{ messages.length }}
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
type ChatMessage = {
  id: string
  author: string
  text: string
  time: string
  createdAt: number
}

const route = useRoute()
const open = ref(false)
const mounted = ref(false)
const draft = ref('')
const messages = ref<ChatMessage[]>([])
const listRef = ref<HTMLElement | null>(null)

const groupKey = computed(() => {
  return `chat:${route.path || '/'}`
})

const groupTitle = computed(() => {
  const path = route.path || '/'

  if (path === '/shop/' || path === '/') {
    return 'Home group'
  }

  if (path.includes('/auth')) {
    return 'Auth group'
  }

  if (path.includes('/submit.php')) {
    return 'Payment group'
  }

  if (path.includes('/vpn')) {
    return 'VPN group'
  }

  return `${path} group`
})

function makeId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID()
  }

  return `msg_${Date.now()}_${Math.random().toString(16).slice(2)}`
}

function loadMessages() {
  try {
    const raw = localStorage.getItem(groupKey.value)
    messages.value = raw ? JSON.parse(raw) : []
  } catch {
    messages.value = []
  }
}

function saveMessages() {
  localStorage.setItem(groupKey.value, JSON.stringify(messages.value))
}

function scrollToBottom() {
  nextTick(() => {
    if (listRef.value) {
      listRef.value.scrollTop = listRef.value.scrollHeight
    }
  })
}

function toggleOpen() {
  open.value = !open.value

  if (open.value) {
    scrollToBottom()
  }
}

function closeChat() {
  open.value = false
}

function sendMessage() {
  const text = draft.value.trim()
  if (!text) {
    return
  }

  messages.value.push({
    id: makeId(),
    author: 'Me',
    text,
    time: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    }),
    createdAt: Date.now()
  })
  draft.value = ''
  saveMessages()
  scrollToBottom()
}

function clearMessages() {
  messages.value = []
  saveMessages()
}

watch(
  () => route.fullPath,
  () => {
    open.value = false
    draft.value = ''
    loadMessages()
  }
)

onMounted(() => {
  mounted.value = true
  loadMessages()
})
</script>
