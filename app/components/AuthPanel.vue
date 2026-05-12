<template>
  <UAuthForm
    :key="mode"
    :title="title"
    icon="i-lucide-user-round"
    :fields="fields"
    :submit="{ label: submitLabel }"
    @submit="onSubmit"
  >
    <template #description>
      <span>
        {{ switchPrompt }}
        <UButton
          variant="link"
          color="primary"
          class="px-1"
          type="button"
          @click="switchMode"
        >
          {{ switchLabel }}
        </UButton>
      </span>
    </template>
  </UAuthForm>
</template>

<script setup lang="ts">
import type { AuthFormField, FormSubmitEvent } from '@nuxt/ui'

type AuthMode = 'login' | 'register'

type AuthFormState = {
  username?: string
  password?: string
}

const mode = ref<AuthMode>('login')

const isRegister = computed(() => mode.value === 'register')

const fields: AuthFormField[] = [
  {
    name: 'username',
    type: 'text',
    label: '用户名',
    required: true
  },
  {
    name: 'password',
    type: 'password',
    label: '密码',
    required: true
  }
]

const title = computed(() => isRegister.value ? '注册' : '登陆或注册')
const submitLabel = computed(() => isRegister.value ? '注册' : '登陆')
const switchPrompt = computed(() => isRegister.value ? '已有账号？' : '没有账号？')
const switchLabel = computed(() => isRegister.value ? '登陆' : '注册')

function switchMode() {
  mode.value = isRegister.value ? 'login' : 'register'
}

function onSubmit(_event: FormSubmitEvent<AuthFormState>) {}
</script>
