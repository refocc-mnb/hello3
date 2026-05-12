<script setup lang="ts">
import axios from 'axios'

type DeliveryType = 'content' | 'card'

type Product = {
  id: string
  name: string
  category: string
  price: number
  description: string
  stock: number
  status: string
  delivery_type?: DeliveryType
  delivery_content?: string
  card_keys?: string[]
}

type ProductForm = {
  id: string
  name: string
  category: string
  price: number
  description: string
  stock: number
  status: string
  delivery_type: DeliveryType
  delivery_content: string
  card_keys: string
}

const pageTitle = '商城管理'

useHead({
  title: pageTitle
})

const loading = ref(false)
const saving = ref(false)
const message = ref('')
const selectedIds = ref<string[]>([])
const dialogOpen = ref(false)
const dialogMode = ref<'create' | 'edit'>('create')
const categoryDialogOpen = ref(false)
const newCategoryName = ref('')

const mallApi = computed(() => {
  const host = typeof window === 'undefined' ? 'localhost' : window.location.hostname
  return `http://${host}:3002/mall-api`
})

const emptyForm = (): ProductForm => ({
  id: '',
  name: '',
  category: 'VPN 套餐',
  price: 0,
  description: '',
  stock: 0,
  status: 'online',
  delivery_type: 'content',
  delivery_content: '',
  card_keys: ''
})

const form = reactive<ProductForm>(emptyForm())

const fallbackProducts: Product[] = [
  {
    id: 'vpn_month',
    name: '月付高级套餐',
    category: 'VPN 套餐',
    price: 29,
    description: '300 GB 流量，最多 5 台设备。',
    stock: 999,
    status: 'online',
    delivery_type: 'content',
    delivery_content: '套餐已开通。',
    card_keys: []
  },
  {
    id: 'traffic_100',
    name: '100 GB 流量包',
    category: '流量包',
    price: 12,
    description: '立即叠加到当前账号，有效期随套餐。',
    stock: 500,
    status: 'online',
    delivery_type: 'card',
    delivery_content: '',
    card_keys: ['TRAFFIC-100-DEMO']
  }
]

const products = ref<Product[]>(fallbackProducts)
const fallbackCategories = ['VPN 套餐', '流量包', '设备扩展']
const categories = ref<string[]>(fallbackCategories)

const selectedProducts = computed(() => {
  return products.value.filter((product) => selectedIds.value.includes(product.id))
})

const allSelected = computed(() => {
  return products.value.length > 0 && selectedIds.value.length === products.value.length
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

function normalizeDelivery(type: string | undefined) {
  return type === 'card' ? '卡密发货' : '内容发货'
}

function resetForm(product?: Product) {
  const next = product
    ? {
        id: product.id,
        name: product.name,
        category: normalizeCategory(product.category),
        price: Number(product.price),
        description: product.description || '',
        stock: Number(product.stock),
        status: product.status === 'offline' || product.status === '下架' ? 'offline' : 'online',
        delivery_type: product.delivery_type === 'card' ? 'card' : 'content',
        delivery_content: product.delivery_content || '',
        card_keys: (product.card_keys || []).join('\n')
      }
    : emptyForm()

  Object.assign(form, next)
}

function toggleAll() {
  selectedIds.value = allSelected.value ? [] : products.value.map((product) => product.id)
}

function openCreateDialog() {
  dialogMode.value = 'create'
  resetForm()
  dialogOpen.value = true
}

function openEditDialog() {
  if (selectedProducts.value.length !== 1) {
    message.value = '请选择一个商品进行编辑'
    return
  }

  dialogMode.value = 'edit'
  resetForm(selectedProducts.value[0])
  dialogOpen.value = true
}

function closeDialog() {
  dialogOpen.value = false
}

function openCategoryDialog() {
  newCategoryName.value = ''
  categoryDialogOpen.value = true
}

function closeCategoryDialog() {
  categoryDialogOpen.value = false
}

async function loadAdminData() {
  loading.value = true
  message.value = ''

  try {
    const [productsResponse, categoriesResponse] = await Promise.all([
      axios.post<{ products: Product[] }>(
        `${mallApi.value}/products`,
        { include_offline: true },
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
    selectedIds.value = selectedIds.value.filter((id) => products.value.some((product) => product.id === id))
  } catch {
    message.value = '管理接口暂时不可用，当前显示本地数据'
    products.value = fallbackProducts
    categories.value = fallbackCategories
  } finally {
    loading.value = false
  }
}

async function createCategory() {
  const name = newCategoryName.value.trim()

  if (!name) {
    message.value = '分类名称不能为空'
    return
  }

  saving.value = true
  message.value = ''

  try {
    await axios.post(
      `${mallApi.value}/categories/create`,
      { name },
      { withCredentials: true }
    )
    closeCategoryDialog()
    await loadAdminData()
  } catch (error) {
    message.value = axios.isAxiosError(error)
      ? error.response?.data?.error || '创建分类失败'
      : '创建分类失败'
  } finally {
    saving.value = false
  }
}

async function deleteCategory(category: string) {
  if (!window.confirm(`删除分类「${category}」？`)) {
    return
  }

  loading.value = true
  message.value = ''

  try {
    await axios.post(
      `${mallApi.value}/categories/delete`,
      { name: category },
      { withCredentials: true }
    )
    await loadAdminData()
  } catch (error) {
    message.value = axios.isAxiosError(error)
      ? error.response?.data?.error || '删除分类失败'
      : '删除分类失败'
  } finally {
    loading.value = false
  }
}

async function saveProduct() {
  if (!form.name.trim()) {
    message.value = '商品名称不能为空'
    return
  }

  saving.value = true
  message.value = ''

  const payload = {
    id: form.id.trim(),
    name: form.name.trim(),
    category: form.category,
    price: Number(form.price),
    description: form.description.trim(),
    stock: Number(form.stock),
    status: form.status,
    delivery_type: form.delivery_type,
    delivery_content: form.delivery_content.trim(),
    card_keys: form.card_keys
  }

  try {
    await axios.post(
      `${mallApi.value}/products/${dialogMode.value === 'create' ? 'create' : 'update'}`,
      payload,
      { withCredentials: true }
    )
    closeDialog()
    await loadAdminData()
  } catch (error) {
    message.value = axios.isAxiosError(error)
      ? error.response?.data?.error || '保存商品失败'
      : '保存商品失败'
  } finally {
    saving.value = false
  }
}

async function deleteProducts() {
  if (!selectedIds.value.length) {
    message.value = '请先选择要删除的商品'
    return
  }

  if (!window.confirm(`删除选中的 ${selectedIds.value.length} 个商品？`)) {
    return
  }

  loading.value = true
  message.value = ''

  try {
    await axios.post(
      `${mallApi.value}/products/delete`,
      { ids: selectedIds.value },
      { withCredentials: true }
    )
    selectedIds.value = []
    await loadAdminData()
  } catch (error) {
    message.value = axios.isAxiosError(error)
      ? error.response?.data?.error || '删除商品失败'
      : '删除商品失败'
  } finally {
    loading.value = false
  }
}

async function offlineProducts() {
  if (!selectedIds.value.length) {
    message.value = '请先选择要下架的商品'
    return
  }

  loading.value = true
  message.value = ''

  try {
    await axios.post(
      `${mallApi.value}/products/offline`,
      { ids: selectedIds.value },
      { withCredentials: true }
    )
    await loadAdminData()
  } catch (error) {
    message.value = axios.isAxiosError(error)
      ? error.response?.data?.error || '下架商品失败'
      : '下架商品失败'
  } finally {
    loading.value = false
  }
}

onMounted(loadAdminData)
</script>

<template>
  <UPage class="min-h-screen bg-slate-50 text-slate-950">
    <section class="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
      <header class="mb-5">
        <h1 class="text-2xl font-semibold tracking-normal">{{ pageTitle }}</h1>
        <p class="mt-1 text-sm text-slate-600">管理商品、分类、库存、价格和发货方式</p>
      </header>

      <UAlert
        v-if="message"
        class="mb-4"
        color="warning"
        variant="soft"
        :title="message"
      />

      <section class="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <h2 class="font-semibold">商品管理</h2>
          <div class="flex flex-wrap gap-2">
            <UButton icon="i-lucide-plus" color="primary" size="sm" @click="openCreateDialog">
              添加商品
            </UButton>
            <UButton
              icon="i-lucide-trash-2"
              color="error"
              variant="soft"
              size="sm"
              :disabled="!selectedIds.length || loading"
              @click="deleteProducts"
            >
              删除商品
            </UButton>
            <UButton
              icon="i-lucide-eye-off"
              color="warning"
              variant="soft"
              size="sm"
              :disabled="!selectedIds.length || loading"
              @click="offlineProducts"
            >
              下架商品
            </UButton>
            <UButton
              icon="i-lucide-pencil"
              color="neutral"
              variant="soft"
              size="sm"
              :disabled="selectedProducts.length !== 1 || loading"
              @click="openEditDialog"
            >
              编辑商品
            </UButton>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
          <span class="mr-1 text-sm font-medium text-slate-600">分类</span>
          <UBadge
            v-for="category in categories"
            :key="category"
            color="neutral"
            variant="soft"
            class="gap-1"
          >
            {{ category }}
            <button
              type="button"
              class="ml-1 text-slate-400 hover:text-red-500"
              :aria-label="`删除 ${category}`"
              @click="deleteCategory(category)"
            >
              x
            </button>
          </UBadge>
          <UButton icon="i-lucide-plus" color="neutral" variant="soft" size="xs" @click="openCategoryDialog">
            添加分类
          </UButton>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-100 text-slate-600">
              <tr>
                <th class="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    :checked="allSelected"
                    aria-label="选择全部商品"
                    @change="toggleAll"
                  >
                </th>
                <th class="px-4 py-3 font-medium">商品</th>
                <th class="px-4 py-3 font-medium">分类</th>
                <th class="px-4 py-3 font-medium">价格</th>
                <th class="px-4 py-3 font-medium">库存</th>
                <th class="px-4 py-3 font-medium">状态</th>
                <th class="px-4 py-3 font-medium">发货方式</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <tr v-for="product in products" :key="product.id">
                <td class="px-4 py-3">
                  <input
                    v-model="selectedIds"
                    type="checkbox"
                    :value="product.id"
                    :aria-label="`选择 ${product.name}`"
                  >
                </td>
                <td class="px-4 py-3">
                  <p class="font-medium">{{ product.name }}</p>
                  <p class="mt-1 text-xs text-slate-500">{{ product.description }}</p>
                </td>
                <td class="px-4 py-3">{{ normalizeCategory(product.category) }}</td>
                <td class="px-4 py-3">¥{{ product.price }}</td>
                <td class="px-4 py-3">{{ product.stock }}</td>
                <td class="px-4 py-3">
                  <UBadge :color="normalizeStatus(product.status) === '上架' ? 'success' : 'neutral'" variant="soft">
                    {{ normalizeStatus(product.status) }}
                  </UBadge>
                </td>
                <td class="px-4 py-3">
                  <UBadge color="neutral" variant="soft">
                    {{ normalizeDelivery(product.delivery_type) }}
                  </UBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div
        v-if="dialogOpen"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      >
        <form
          class="w-full max-w-xl rounded-lg border border-slate-200 bg-white p-5 shadow-xl"
          @submit.prevent="saveProduct"
        >
          <div class="mb-4 flex items-center justify-between gap-3">
            <h2 class="text-lg font-semibold">
              {{ dialogMode === 'create' ? '添加商品' : '编辑商品' }}
            </h2>
            <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" @click="closeDialog" />
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <label class="text-sm">
              <span class="mb-1 block text-slate-600">商品 ID</span>
              <input
                v-model="form.id"
                class="h-10 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-primary"
                :disabled="dialogMode === 'edit'"
                placeholder="product_id"
              >
            </label>

            <label class="text-sm">
              <span class="mb-1 block text-slate-600">商品名称</span>
              <input
                v-model="form.name"
                class="h-10 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-primary"
                placeholder="商品名称"
              >
            </label>

            <label class="text-sm">
              <span class="mb-1 block text-slate-600">分类</span>
              <select
                v-model="form.category"
                class="h-10 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-primary"
              >
                <option v-for="category in categories" :key="category">
                  {{ category }}
                </option>
              </select>
            </label>

            <label class="text-sm">
              <span class="mb-1 block text-slate-600">价格</span>
              <input
                v-model.number="form.price"
                type="number"
                min="0"
                class="h-10 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-primary"
              >
            </label>

            <label class="text-sm">
              <span class="mb-1 block text-slate-600">库存</span>
              <input
                v-model.number="form.stock"
                type="number"
                min="0"
                class="h-10 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-primary"
              >
            </label>

            <label class="text-sm">
              <span class="mb-1 block text-slate-600">状态</span>
              <select
                v-model="form.status"
                class="h-10 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-primary"
              >
                <option value="online">上架</option>
                <option value="offline">下架</option>
              </select>
            </label>

            <label class="text-sm">
              <span class="mb-1 block text-slate-600">发货方式</span>
              <select
                v-model="form.delivery_type"
                class="h-10 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-primary"
              >
                <option value="content">内容发货</option>
                <option value="card">卡密发货</option>
              </select>
            </label>
          </div>

          <label class="mt-3 block text-sm">
            <span class="mb-1 block text-slate-600">商品描述</span>
            <textarea
              v-model="form.description"
              class="min-h-24 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-primary"
              placeholder="商品描述"
            />
          </label>

          <label v-if="form.delivery_type === 'content'" class="mt-3 block text-sm">
            <span class="mb-1 block text-slate-600">发货内容</span>
            <textarea
              v-model="form.delivery_content"
              class="min-h-24 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-primary"
              placeholder="确认订单后发给用户的内容"
            />
          </label>

          <label v-else class="mt-3 block text-sm">
            <span class="mb-1 block text-slate-600">卡密</span>
            <textarea
              v-model="form.card_keys"
              class="min-h-32 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-primary"
              placeholder="一行一条卡密"
            />
          </label>

          <div class="mt-5 flex justify-end gap-2">
            <UButton color="neutral" variant="soft" type="button" @click="closeDialog">
              取消
            </UButton>
            <UButton color="primary" type="submit" :loading="saving">
              保存
            </UButton>
          </div>
        </form>
      </div>

      <div
        v-if="categoryDialogOpen"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      >
        <form
          class="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xl"
          @submit.prevent="createCategory"
        >
          <div class="mb-4 flex items-center justify-between gap-3">
            <h2 class="text-lg font-semibold">添加分类</h2>
            <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" @click="closeCategoryDialog" />
          </div>

          <label class="text-sm">
            <span class="mb-1 block text-slate-600">分类名称</span>
            <input
              v-model="newCategoryName"
              class="h-10 w-full rounded-md border border-slate-300 px-3 outline-none focus:border-primary"
              placeholder="分类名称"
            >
          </label>

          <div class="mt-5 flex justify-end gap-2">
            <UButton color="neutral" variant="soft" type="button" @click="closeCategoryDialog">
              取消
            </UButton>
            <UButton color="primary" type="submit" :loading="saving">
              保存
            </UButton>
          </div>
        </form>
      </div>
    </section>
  </UPage>
</template>
