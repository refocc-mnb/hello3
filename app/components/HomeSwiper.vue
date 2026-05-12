<script setup lang="ts">
import { Autoplay } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/vue'
import 'swiper/css'

const modules = [Autoplay]

const slides = [
  {
    title: '商城',
    description: '查看套餐、流量包和设备扩展。',
    image: '/shop/pay.jpg',
    to: '/mall'
  },
  {
    title: '我的订单',
    description: '查看订单状态、发货内容和卡密。',
    image: '/shop/fav.jpg',
    to: '/my-orders'
  },
  {
    title: '认证中心',
    description: '登录、注册或切换当前账号。',
    image: '/shop/fav.jpg',
    to: '/auth'
  }
]
</script>

<template>
  <section class="mb-6 overflow-hidden rounded-lg border border-slate-200 bg-white">
    <Swiper
      :modules="modules"
      :slides-per-view="2"
      :centered-slides="true"
      :space-between="16"
      :loop="true"
      :autoplay="{ delay: 5000, disableOnInteraction: false }"
    >
      <SwiperSlide v-for="slide in slides" :key="slide.title">
        <div class="grid min-h-64 md:grid-cols-[1.2fr_0.8fr]">
          <div class="flex flex-col justify-between p-6">
            <div>
              <p class="text-sm text-slate-500">{{ slide.description }}</p>
              <h1 class="mt-2 text-3xl font-semibold text-slate-950">
                {{ slide.title }}
              </h1>
            </div>

            <div class="mt-6">
              <UButton :to="slide.to" color="primary">
                进入
              </UButton>
            </div>
          </div>

          <img
            :src="slide.image"
            :alt="slide.title"
            class="h-64 w-full object-cover md:h-full"
          >
        </div>
      </SwiperSlide>
    </Swiper>
  </section>
</template>
