<script setup lang="ts">
const pageTitle = '订单支付'

useHead({
  title: pageTitle
})

const paymentMethods = [
  {
    name: '支付宝',
    qrCode: 'https://b.adami.icu/vpntutor/ap.jpg'
  },
  {
    name: '微信支付',
    qrCode: 'https://b.adami.icu/vpntutor/wp.jpg'
  },
  {
    name: '支付宝 / 微信 / 云闪付',
    qrCode: 'https://b.adami.icu/vpntutor/pay.jpg'
  }
]

const selectedIndex = ref(0)
const loadedQrCodes = reactive<Record<string, boolean>>({})

const selectedMethod = computed(() => {
  return paymentMethods[selectedIndex.value] ?? paymentMethods[0]
})

const selectedQrCodeLoaded = computed(() => {
  return !selectedMethod.value.qrCode || loadedQrCodes[selectedMethod.value.qrCode]
})

function markQrCodeLoaded(qrCode: string) {
  if (qrCode) {
    loadedQrCodes[qrCode] = true
  }
}

function goBack() {
  if (window.history.length > 1) {
    window.history.back()
    return
  }

  navigateTo('/')
}

onMounted(() => {
  paymentMethods.forEach((method) => {
    if (!method.qrCode) {
      return
    }

    const image = new Image()
    image.onload = () => markQrCodeLoaded(method.qrCode)
    image.src = method.qrCode
  })
})
</script>

<template>
  <UPage class="min-h-screen bg-slate-50 text-slate-950">
    <section class="mx-auto flex min-h-screen w-full max-w-md flex-col gap-5 px-5 py-5">
      <header>
        <h1 class="text-xl font-semibold tracking-normal">{{ pageTitle }}</h1>
      </header>

      <div class="grid grid-cols-3 gap-2">
        <UButton
          v-for="(method, index) in paymentMethods"
          :key="method.name"
          :variant="index === selectedIndex ? 'solid' : 'outline'"
          :color="index === selectedIndex ? 'primary' : 'neutral'"
          size="lg"
          block
          class="h-12 justify-center whitespace-normal text-center text-xs leading-tight shadow-sm sm:text-sm"
          @click="selectedIndex = index"
        >
          {{ method.name }}
        </UButton>
      </div>

      <div class="flex min-h-0 flex-1 items-center justify-center">
        <img
          v-if="selectedMethod.qrCode && selectedQrCodeLoaded"
          :src="selectedMethod.qrCode"
          :alt="`${selectedMethod.name}支付二维码`"
          class="size-[min(18rem,calc(100dvh-14rem),calc(100vw-2.5rem))] rounded-lg border border-slate-200 bg-white object-contain p-5 shadow-sm"
          @load="markQrCodeLoaded(selectedMethod.qrCode)"
        >
        <div
          v-else
          class="flex size-[min(18rem,calc(100dvh-14rem),calc(100vw-2.5rem))] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-5 text-center text-sm text-slate-400 shadow-sm"
        >
          {{ selectedMethod.qrCode ? '二维码加载中' : '支付二维码稍后配置' }}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <UButton
          color="primary"
          size="xl"
          block
          class="justify-center shadow-sm"
          @click="goBack"
        >
          完成
        </UButton>
        <UButton
          color="neutral"
          variant="outline"
          size="xl"
          block
          class="justify-center"
          @click="goBack"
        >
          取消
        </UButton>
      </div>
    </section>
  </UPage>
</template>
