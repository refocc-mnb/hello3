<script setup lang="ts">
import axios from 'axios'

type Product = {
  id: string
  name: string
  category: string
  price: number
  description: string
  stock: number
  status: string
}

const pageTitle = '商城'

useHead({
  title: pageTitle
})

const fallbackCategories = ['VPN 套餐', '流量包', '设备扩展']
const categories = ref<string[]>(fallbackCategories)
const selectedCategory = ref('全部')
const loading = ref(false)
const message = ref('')
const route = useRoute()
const router = useRouter()

const mallApi = computed(() => {
  const host = typeof window === 'undefined' ? 'localhost' : window.location.hostname
  return `http://${host}:3002/mall-api`
})

const fallbackProducts: Product[] = [
  {
    id: 'vpn_month',
    name: '月付高级套餐',
    category: 'VPN 套餐',
    price: 29,
    description: '300 GB 流量，最多 5 台设备。',
    stock: 999,
    status: 'online'
  },
  {
    id: 'vpn_quarter',
    name: '季付高级套餐',
    category: 'VPN 套餐',
    price: 79,
    description: '900 GB 流量，最多 5 台设备。',
    stock: 999,
    status: 'online'
  },
  {
    id: 'traffic_100',
    name: '100 GB 流量包',
    category: '流量包',
    price: 12,
    description: '立即叠加到当前账号，有效期随套餐。',
    stock: 500,
    status: 'online'
  },
  {
    id: 'device_2',
    name: '增加 2 台设备',
    category: '设备扩展',
    price: 10,
    description: '将设备上限从 5 台扩展到 7 台。',
    stock: 200,
    status: 'offline'
  }
]

const products = ref<Product[]>([])

const filteredProducts = computed(() => {
  if (selectedCategory.value === '全部') {
    return products.value
  }

  return products.value.filter((product) => normalizeCategory(product.category) === selectedCategory.value)
})

function normalizeCategory(category: string) {
  const map: Record<string, string> = {
    'VPN Plan': 'VPN 套餐',
    'Traffic Pack': '流量包',
    'Device Add-on': '设备扩展'
  }

  return map[category] || category
}

function normalizeCategories(items: string[]) {
  return Array.from(new Set(items.map(normalizeCategory))).filter(Boolean)
}

function normalizeStatus(status: string) {
  const map: Record<string, string> = {
    online: '上架',
    offline: '下架'
  }

  return map[status] || status
}

function categoryFromQuery(value: unknown) {
  const category = Array.isArray(value) ? value[0] : value
  return typeof category === 'string' && category ? normalizeCategory(category) : '全部'
}

function selectCategory(category: string) {
  selectedCategory.value = category
  router.replace({
    query: {
      ...route.query,
      category: category === '全部' ? undefined : category
    }
  })
}

async function buyProduct(productId: string) {
  loading.value = true
  message.value = ''

  try {
    const response = await axios.post<{ order: { id: string } }>(
      `${mallApi.value}/orders/create`,
      { product_id: productId, quantity: 1 },
      { withCredentials: true }
    )
    navigateTo(`/submit.php?order_id=${response.data.order.id}`)
  } catch (error) {
    message.value = axios.isAxiosError(error)
      ? error.response?.data?.error || '创建订单失败'
      : '创建订单失败'
  } finally {
    loading.value = false
  }
}

async function loadProducts() {
  loading.value = true
  message.value = ''

  try {
    const [productsResponse, categoriesResponse] = await Promise.all([
      axios.post<{ products: Product[] }>(
        `${mallApi.value}/products`,
        { category: 'all' },
        { withCredentials: true }
      ),
      axios.post<{ categories: string[] }>(
        `${mallApi.value}/categories`,
        {},
        { withCredentials: true }
      )
    ])
    products.value = productsResponse.data.products
    categories.value = normalizeCategories(categoriesResponse.data.categories)

    const queryCategory = categoryFromQuery(route.query.category)
    selectedCategory.value = queryCategory === '全部' || categories.value.includes(queryCategory)
      ? queryCategory
      : '全部'
  } catch {
    message.value = '商品接口暂时不可用，当前显示本地数据'
    products.value = []
    categories.value = fallbackCategories
    selectedCategory.value = categoryFromQuery(route.query.category)
  } finally {
    loading.value = false
  }
}

onMounted(loadProducts)

watch(
  () => route.query.category,
  (category) => {
    selectedCategory.value = categoryFromQuery(category)
  }
)
</script>

<template>
  <UPage class="min-h-screen bg-slate-50 text-slate-950">
    <section class="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
      <header class="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-semibold tracking-normal">{{ pageTitle }}</h1>
          <p class="mt-1 text-sm text-slate-600">购买套餐、流量包和设备扩展</p>
          <PageMetaStats page-key="mall" edited-at="2026-05-10 23:10" />
        </div>

        <UButton icon="i-lucide-receipt-text" color="primary" @click="navigateTo('/my-orders')">
          我的订单
        </UButton>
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
          v-for="category in ['全部', ...categories]"
          :key="category"
          :variant="selectedCategory === category ? 'solid' : 'outline'"
          :color="selectedCategory === category ? 'primary' : 'neutral'"
          @click="selectCategory(category)"
        >
          {{ category }}
        </UButton>
      </div>

      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <UCard
          v-for="product in filteredProducts"
          :key="product.id"
          :ui="{ body: 'flex min-h-56 flex-col p-4' }"
        >
          <div class="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 class="font-semibold">{{ product.name }}</h2>
              <p class="mt-1 text-sm text-slate-500">{{ normalizeCategory(product.category) }}</p>
            </div>
            <UBadge color="primary" variant="soft">
              库存 {{ product.stock }}
            </UBadge>
          </div>

          <p class="text-sm leading-6 text-slate-600">{{ product.description }}</p>

          <div class="mt-3 flex items-center justify-between gap-3 text-sm text-slate-500">
            <UBadge
              :color="normalizeStatus(product.status) === '上架' ? 'success' : 'neutral'"
              variant="soft"
            >
              {{ normalizeStatus(product.status) }}
            </UBadge>
            <span>{{ normalizeCategory(product.category) }}</span>
          </div>

          <div class="mt-auto pt-5">
            <p class="mb-3 text-2xl font-semibold">
              ¥{{ product.price }}
            </p>
            <UButton
              icon="i-lucide-credit-card"
              color="primary"
              block
              :loading="loading"
              @click="buyProduct(product.id)"
            >
              购买
            </UButton>
          </div>
        </UCard>
      </div>
    </section>
  </UPage>
</template>
