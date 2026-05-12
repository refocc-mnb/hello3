<template>
  <main class="min-h-screen bg-slate-50 p-4 text-slate-950">
    <div class="flex items-center justify-between gap-4">
      <div>
        <h1 class="text-xl font-semibold">业务首页</h1>
        <PageMetaStats page-key="index" edited-at="2026-05-10 22:40" />
      </div>

      <USkeleton v-if="!sessionLoaded" class="size-10 rounded-full" />
      <UAvatar
        v-else
        class="cursor-pointer"
        aria-label="跳转到认证服务"
        v-bind="avatar"
        @click="goAuth"
      />
    </div>

    <UAlert
      v-if="message"
      class="mt-4"
      color="error"
      variant="soft"
      :title="message"
    />
  </main>
</template>

<script setup lang="ts">
import axios from 'axios'

type CurrentUserResponse = {
  authenticated: boolean
  username: string | null
}

type PostFormResponse = {
  action: string
  fields: Record<string, string>
}

const businessApi = computed(() => {
  const host = typeof window === 'undefined' ? 'localhost' : window.location.hostname
  return `http://${host}:3002/biz-api`
})
const loading = ref(false)
const sessionLoaded = ref(false)
const message = ref('')
const username = ref<string | null>(null)

const avatar = computed(() => {
  if (username.value) {
    return {
      text: username.value.slice(0, 1).toUpperCase(),
      alt: username.value
    }
  }

  return {
    src: '/shop/fav.jpg',
    alt: '认证头像',
    icon: 'i-lucide-user-round'
  }
})

function submitPostForm(action: string, fields: Record<string, string>) {
  const form = document.createElement('form')
  form.method = 'POST'
  form.action = action
  form.style.display = 'none'

  Object.entries(fields).forEach(([name, value]) => {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.appendChild(input)
  })

  document.body.appendChild(form)
  form.submit()
}

async function loadCurrentUser() {
  sessionLoaded.value = false

  try {
    const response = await axios.post<CurrentUserResponse>(
      `${businessApi.value}/session`,
      {},
      { withCredentials: true }
    )
    username.value = response.data.username
  } catch {
    username.value = null
  } finally {
    sessionLoaded.value = true
  }
}

async function goAuth() {
  loading.value = true
  message.value = ''

  try {
    const response = await axios.post<PostFormResponse>(
      `${businessApi.value}/start-auth`,
      { return_url: `${window.location.origin}/shop/` },
      { withCredentials: true }
    )
    submitPostForm(response.data.action, response.data.fields)
  } catch {
    message.value = '无法跳转认证服务'
  } finally {
    loading.value = false
  }
}

onMounted(loadCurrentUser)
</script>
