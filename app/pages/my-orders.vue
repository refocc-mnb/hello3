<script setup lang="ts">
import axios from 'axios'

type Order = {
  id: string
  product: string
  amount: number
  status: string
  created_at?: number
  paid_at?: number | null
  delivered_at?: number | null
  delivery_type?: string | null
  delivery_status?: string
  delivery_content?: string
  delivery_error?: string
}

const pageTitle = 'My Orders'

useHead({
  title: pageTitle
})

const loading = ref(false)
const message = ref('')
const orders = ref<Order[]>([])

const mallApi = computed(() => {
  const host = typeof window === 'undefined' ? 'localhost' : window.location.hostname
  return `http://${host}:3002/mall-api`
})

function formatTime(value: number | string | null | undefined) {
  if (!value) {
    return '-'
  }

  if (typeof value === 'string') {
    return value
  }

  return new Date(value).toLocaleString('zh-CN', {
    hour12: false
  })
}

function statusColor(status: string | undefined) {
  if (status === 'paid' || status === 'delivered') {
    return 'success'
  }

  if (status === 'pending') {
    return 'warning'
  }

  if (status === 'failed') {
    return 'error'
  }

  return 'neutral'
}

async function loadOrders() {
  loading.value = true
  message.value = ''

  try {
    const response = await axios.post<{ orders: Order[] }>(
      `${mallApi.value}/orders/user`,
      {},
      { withCredentials: true }
    )
    orders.value = response.data.orders
  } catch {
    message.value = 'Order API is unavailable.'
    orders.value = []
  } finally {
    loading.value = false
  }
}

onMounted(loadOrders)
</script>

<template>
  <UPage class="min-h-screen bg-slate-50 text-slate-950">
    <section class="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 lg:px-8">
      <header class="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-semibold tracking-normal">{{ pageTitle }}</h1>
          <p class="mt-1 text-sm text-slate-600">Order status and delivery content</p>
        </div>

        <UButton icon="i-lucide-refresh-cw" color="neutral" variant="soft" :loading="loading" @click="loadOrders">
          Refresh
        </UButton>
      </header>

      <UAlert
        v-if="message"
        class="mb-4"
        color="warning"
        variant="soft"
        :title="message"
      />

      <div class="grid gap-3">
        <UCard v-for="order in orders" :key="order.id">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="font-semibold">{{ order.product }}</h2>
              <p class="mt-1 text-sm text-slate-500">{{ order.id }}</p>
            </div>

            <div class="flex flex-wrap gap-2">
              <UBadge :color="statusColor(order.status)" variant="soft">
                {{ order.status }}
              </UBadge>
              <UBadge :color="statusColor(order.delivery_status)" variant="soft">
                {{ order.delivery_status || 'pending' }}
              </UBadge>
            </div>
          </div>

          <div class="mt-4 grid gap-2 text-sm sm:grid-cols-3">
            <p><span class="text-slate-500">Amount</span> ${{ order.amount }}</p>
            <p><span class="text-slate-500">Created</span> {{ formatTime(order.created_at) }}</p>
            <p><span class="text-slate-500">Delivered</span> {{ formatTime(order.delivered_at) }}</p>
          </div>

          <div v-if="order.delivery_content" class="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3">
            <p class="mb-1 text-xs font-medium uppercase text-slate-500">
              {{ order.delivery_type === 'card' ? 'Card Key' : 'Delivery Content' }}
            </p>
            <p class="break-all font-mono text-sm">{{ order.delivery_content }}</p>
          </div>

          <UAlert
            v-if="order.delivery_error"
            class="mt-4"
            color="error"
            variant="soft"
            :title="order.delivery_error"
          />
        </UCard>

        <UCard v-if="!orders.length && !loading">
          <p class="text-sm text-slate-500">No orders yet.</p>
        </UCard>
      </div>
    </section>
  </UPage>
</template>
