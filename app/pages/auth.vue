<template>
  <main class="min-h-screen bg-slate-50 text-slate-950">
    <section class="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
      <header class="mb-5">
        <h1 class="text-2xl font-semibold tracking-normal">{{ pageTitle }}</h1>
        <PageMetaStats page-key="auth" edited-at="2026-05-10 22:45" />
      </header>

      <section v-if="currentUsername" class="rounded-3xl border border-slate-200 bg-white px-6 py-7 shadow-sm sm:px-9 sm:py-8">
        <div class="mb-6 flex items-center gap-4">
          <UAvatar :text="currentUsername.slice(0, 1).toUpperCase()" size="3xl" />
          <div>
            <h2 class="text-2xl font-normal tracking-normal">已登陆</h2>
            <p class="mt-1 text-sm text-slate-600">{{ currentUsername }}</p>
          </div>
        </div>

        <div class="flex items-center justify-between gap-3">
          <UButton
            color="primary"
            variant="link"
            type="button"
            @click="switchAccount"
          >
            切换其他用户
          </UButton>
          <UButton
            color="primary"
            type="button"
            :loading="loading"
            @click="authorizeAndRedirect"
          >
            继续
          </UButton>
        </div>
      </section>

      <GoogleAuthForm
        v-else
        v-model:mode="mode"
        :loading="loading"
        @submit="onSubmit"
      />

      <UAlert
        v-if="message"
        class="mt-4"
        :color="messageType"
        variant="soft"
        :title="message"
      />
    </section>
  </main>
</template>

<script setup lang="ts">
import axios from 'axios'

type AuthMode = 'login' | 'register'

type AuthFormState = {
  username: string
  password: string
}

type SessionResponse = {
  authenticated: boolean
  username: string | null
}

type CsrfResponse = {
  csrf_token: string
}

type AuthorizeResponse = {
  action: string
  fields: Record<string, string>
}

const pageTitle = '认证中心'

useHead({
  title: pageTitle
})

const authApi = computed(() => {
  const host = typeof window === 'undefined' ? 'localhost' : window.location.hostname
  return `http://${host}:3001/auth-api`
})
const mode = ref<AuthMode>('login')
const loading = ref(false)
const message = ref('')
const messageType = ref<'success' | 'error' | 'info'>('info')
const currentUsername = ref<string | null>(null)
const csrfToken = ref('')

const isRegister = computed(() => mode.value === 'register')
const redirectUri = computed(() => getQueryValue('redirect_uri'))
const status = computed(() => getQueryValue('status'))

function getQueryValue(name: string) {
  if (typeof window === 'undefined') {
    return ''
  }

  return new URLSearchParams(window.location.search).get(name) || ''
}

function showMessage(text: string, type: 'success' | 'error' | 'info' = 'info') {
  message.value = text
  messageType.value = type
}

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

async function loadCsrfToken() {
  const response = await axios.post<CsrfResponse>(
    `${authApi.value}/csrf`,
    {},
    { withCredentials: true }
  )
  csrfToken.value = response.data.csrf_token
}

async function ensureCsrfToken() {
  if (!csrfToken.value) {
    await loadCsrfToken()
  }
}

async function loadAuthSession() {
  const response = await axios.post<SessionResponse>(
    `${authApi.value}/session`,
    {},
    { withCredentials: true }
  )
  currentUsername.value = response.data.username
}

async function authorizeAndRedirect() {
  if (!redirectUri.value || !status.value) {
    showMessage('认证参数不完整', 'error')
    return
  }

  loading.value = true

  try {
    const response = await axios.post<AuthorizeResponse>(
      `${authApi.value}/authorize`,
      {
        redirect_uri: redirectUri.value,
        status: status.value
      },
      { withCredentials: true }
    )
    submitPostForm(response.data.action, response.data.fields)
  } catch (error) {
    showMessage(axios.isAxiosError(error) ? error.response?.data?.error || '认证失败' : '认证失败', 'error')
  } finally {
    loading.value = false
  }
}

async function onSubmit(data: AuthFormState) {
  if (!data.username || !data.password) {
    showMessage('请输入账号和密码', 'error')
    return
  }

  loading.value = true
  message.value = ''

  try {
    await ensureCsrfToken()
    await axios.post(
      `${authApi.value}/${isRegister.value ? 'register' : 'login'}`,
      {
        username: data.username,
        password: data.password
      },
      {
        withCredentials: true,
        headers: {
          'X-CSRF-Token': csrfToken.value
        }
      }
    )
    currentUsername.value = data.username
    await authorizeAndRedirect()
  } catch (error) {
    showMessage(axios.isAxiosError(error) ? error.response?.data?.error || '登陆失败' : '登陆失败', 'error')
  } finally {
    loading.value = false
  }
}

async function switchAccount() {
  await ensureCsrfToken()
  await axios.post(
    `${authApi.value}/logout`,
    {},
    {
      withCredentials: true,
      headers: {
        'X-CSRF-Token': csrfToken.value
      }
    }
  )
  csrfToken.value = ''
  await loadCsrfToken()
  currentUsername.value = null
  mode.value = 'login'
  showMessage('请登陆其他用户', 'info')
}

onMounted(async () => {
  try {
    await Promise.all([
      loadCsrfToken(),
      loadAuthSession()
    ])
  } catch {
    currentUsername.value = null
  }
})
</script>
