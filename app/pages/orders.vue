<script setup lang="ts">
import axios from 'axios'

type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'expired' | string

type Order = {
  id: string
  user: string
  product: string
  amount: number
  status: OrderStatus
  createdAt: string
  paidAt: string
  created_at?: number
  paid_at?: number | null
  delivery_type?: string | null
  delivery_status?: string
  delivery_content?: string
  delivery_error?: string
  delivered_at?: number | null
}

const pageTitle = 'Order Management'

useHead({
  title: pageTitle
})

const selectedStatus = ref<'all' | OrderStatus>('all')
const loading = ref(false)
const message = ref('')
const statusOptions = ['all', 'pending', 'paid', 'cancelled', 'expired']

const mallApi = computed(() => {
  const host = typeof window === 'undefined' ? 'localhost' : window.location.hostname
  return `http://${host}:3002/mall-api`
})

const fallbackOrders: Order[] = []
const orders = ref<Order[]>(fallbackOrders)

const filteredOrders = computed(() => {
  if (selectedStatus.value === 'all') {
    return orders.value
  }

  const normalized = statusMap(selectedStatus.value)
  return orders.value.filter((order) => statusMap(order.status) === normalized)
})

function statusMap(status: OrderStatus | 'all') {
  const map: Record<string, string> = {
    '待支付': 'pending',
    '已支付': 'paid',
    '已取消': 'cancelled',
    '已过期': 'expired'
  }

  return map[status] || status
}

function statusColor(status: OrderStatus) {
  const normalized = statusMap(status)

  if (normalized === 'paid') {
    return 'success'
  }

  if (normalized === 'pending') {
    return 'warning'
  }

  if (normalized === 'expired') {
    return 'error'
  }

  return 'neutral'
}

function deliveryColor(status: string | undefined) {
  if (status === 'delivered') {
    return 'success'
  }

  if (status === 'failed') {
    return 'error'
  }

  return 'neutral'
}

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

function normalizeOrder(order: Order): Order {
  return {
    ...order,
    status: statusMap(order.status),
    createdAt: formatTime(order.created_at ?? order.createdAt),
    paidAt: formatTime(order.paid_at ?? order.paidAt)
  }
}

async function loadOrders() {
  loading.value = true
  message.value = ''

  try {
    const response = await axios.post<{ orders: Order[] }>(
      `${mallApi.value}/orders`,
      { status: '全部' },
      { withCredentials: true }
    )
    orders.value = response.data.orders.map(normalizeOrder)
  } catch {
    message.value = 'Order API is unavailable.'
    orders.value = fallbackOrders
  } finally {
    loading.value = false
  }
}

async function confirmOrder(order: Order) {
  loading.value = true
  message.value = ''

  try {
    await axios.post(
      `${mallApi.value}/orders/confirm`,
      { id: order.id },
      { withCredentials: true }
    )
    await loadOrders()
  } catch (error) {
    message.value = axios.isAxiosError(error)
      ? error.response?.data?.error || 'Confirm order failed.'
      : 'Confirm order failed.'
  } finally {
    loading.value = false
  }
}

onMounted(loadOrders)
</script>

<template>
  <UPage class="min-h-screen bg-slate-50 text-slate-950">
    <section class="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
      <header class="mb-5">
        <h1 class="text-2xl font-semibold tracking-normal">{{ pageTitle }}</h1>
        <p class="mt-1 text-sm text-slate-600">Confirm orders and check delivery results</p>
      </header>

      <UAlert
        v-if="message"
        class="mb-4"
        color="warning"
        variant="soft"
        :title="message"
      />

      <div class="mb-4 flex flex-wrap gap-2">
        <UButton
          v-for="status in statusOptions"
          :key="status"
          :variant="selectedStatus === status ? 'solid' : 'outline'"
          :color="selectedStatus === status ? 'primary' : 'neutral'"
          @click="selectedStatus = status"
        >
          {{ status }}
        </UButton>
      </div>

      <section class="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div class="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <h2 class="font-semibold">Order List</h2>
          <UBadge color="neutral" variant="soft">
            {{ filteredOrders.length }}
          </UBadge>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-100 text-slate-600">
              <tr>
                <th class="px-4 py-3 font-medium">Order ID</th>
                <th class="px-4 py-3 font-medium">User</th>
                <th class="px-4 py-3 font-medium">Product</th>
                <th class="px-4 py-3 font-medium">Amount</th>
                <th class="px-4 py-3 font-medium">Status</th>
                <th class="px-4 py-3 font-medium">Delivery</th>
                <th class="px-4 py-3 font-medium">Created</th>
                <th class="px-4 py-3 font-medium">Paid</th>
                <th class="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <tr v-for="order in filteredOrders" :key="order.id">
                <td class="px-4 py-3 font-medium">{{ order.id }}</td>
                <td class="px-4 py-3">{{ order.user }}</td>
                <td class="px-4 py-3">{{ order.product }}</td>
                <td class="px-4 py-3">${{ order.amount }}</td>
                <td class="px-4 py-3">
                  <UBadge :color="statusColor(order.status)" variant="soft">
                    {{ statusMap(order.status) }}
                  </UBadge>
                </td>
                <td class="px-4 py-3">
                  <UBadge :color="deliveryColor(order.delivery_status)" variant="soft">
                    {{ order.delivery_status || 'pending' }}
                  </UBadge>
                </td>
                <td class="px-4 py-3">{{ order.createdAt }}</td>
                <td class="px-4 py-3">{{ order.paidAt }}</td>
                <td class="px-4 py-3 text-right">
                  <UButton
                    v-if="statusMap(order.status) === 'pending'"
                    icon="i-lucide-check"
                    color="primary"
                    size="sm"
                    :loading="loading"
                    @click="confirmOrder(order)"
                  >
                    Confirm
                  </UButton>
                  <span v-else class="text-xs text-slate-400">Done</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </section>
  </UPage>
</template>
