<template>
  <section class="rounded-3xl border border-slate-200 bg-white px-6 py-7 shadow-sm sm:px-9 sm:py-8">
    <div class="mb-8">
      <div class="mb-5 flex size-10 items-center justify-center rounded-full bg-blue-600 text-lg font-semibold text-white">
        G
      </div>
      <h1 class="text-3xl font-normal tracking-normal text-slate-950">
        {{ title }}
      </h1>
      <p class="mt-3 text-base text-slate-700">
        {{ subtitle }}
      </p>
    </div>

    <form class="space-y-5" @submit.prevent="submit">
      <UFormField label="用户名">
        <UInput
          v-model="form.username"
          size="xl"
          autocomplete="username"
          placeholder="请输入用户名"
          :disabled="loading"
        />
      </UFormField>

      <UFormField label="密码">
        <UInput
          v-model="form.password"
          size="xl"
          type="password"
          autocomplete="current-password"
          placeholder="请输入密码"
          :disabled="loading"
        />
      </UFormField>

      <p class="text-sm leading-6 text-slate-600">
        认证成功后，服务端会设置 HttpOnly 的 sid Cookie，并使用一次性 code 完成跳转认证。
      </p>

      <div class="flex flex-col-reverse gap-3 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <UButton
          color="primary"
          variant="link"
          class="justify-center px-0 sm:justify-start"
          type="button"
          :disabled="loading"
          @click="toggleMode"
        >
          {{ switchLabel }}
        </UButton>

        <UButton
          color="primary"
          type="submit"
          size="lg"
          class="justify-center rounded-full px-7"
          :loading="loading"
        >
          {{ submitLabel }}
        </UButton>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
type AuthMode = 'login' | 'register'

const props = defineProps<{
  mode: AuthMode
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: [payload: { username: string; password: string }]
  'update:mode': [mode: AuthMode]
}>()

const form = reactive({
  username: '',
  password: ''
})

const isRegister = computed(() => props.mode === 'register')
const title = computed(() => isRegister.value ? '创建账号' : '登陆')
const subtitle = computed(() => isRegister.value ? '使用用户名和密码注册认证账号' : '使用你的账号继续')
const submitLabel = computed(() => isRegister.value ? '注册' : '下一步')
const switchLabel = computed(() => isRegister.value ? '已有账号？登陆' : '创建账号')

function toggleMode() {
  emit('update:mode', isRegister.value ? 'login' : 'register')
}

function submit() {
  emit('submit', {
    username: form.username.trim(),
    password: form.password
  })
}
</script>
