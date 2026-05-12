<script setup lang="ts">
const pageTitle = '注册任意地区苹果账号（2026.5.11）'

useHead({
  title: pageTitle
})

const registerSteps = [
  '打开 Apple ID 注册网站：https://account.apple.com/account',
  '选择你想注册的地区（其他地区国内手机号也可以注册），填写用户信息，填写电子邮箱和手机号验证码。电子邮箱验证码在注册邮箱里面查看。',
  '在设置里退出之前的账号，修改地区为你注册的地区，语言也可以修改一下。外语不好可以不改。',
  '登录你注册的账号，然后在苹果商店里查看账户地区。'
]

const registerQuestions = [
  {
    title: '此邮箱无效或其他报错',
    answer: '通常是因为此邮箱注册过苹果账号，换一个没有注册过的新邮箱。'
  },
  {
    title: '此手机号无法验证',
    answer: '可能是多次注册触发风控。先换一个浏览器，换浏览器不行再换手机号。'
  },
  {
    title: '还是国区商店',
    answer: '退出应用商店后台，然后重新打开。'
  },
  {
    title: '此设备已激活最大数量账户',
    answer: '可以给苹果客服打电话说明情况，有概率会帮你处理。'
  }
]

const regionSteps = [
  '打开国际网络加速器，开启全局模式。',
  '打开应用商店切换地区，付款方式选择无，账单地址可以在谷歌搜索一个地址，或者使用 GPT 查询一个地址。'
]

const regionQuestions = [
  {
    title: '付款方式没有“无”选项',
    answer: '一般是国际网络加速器节点不好，建议选择美国节点，不要选择香港节点。部分加速器有拦截，可以换一个加速器。'
  },
  {
    title: '账号有余额，切换不了地区',
    answer: '可以联系苹果客服，申请删除小额余额。'
  }
]
</script>

<template>
  <UPage>
    <section class="mx-auto max-w-4xl px-4 py-8">
      <PageMetaStats page-key="apple-account" edited-at="2026-05-11 00:00" />

      <div class="mb-6">
        <h1 class="text-2xl font-semibold text-slate-950">
          {{ pageTitle }}
        </h1>
      </div>

      <UCard class="mb-4">
        <h2 class="font-medium text-slate-950">
          快速通道
        </h2>
        <p class="mt-2 text-sm leading-6 text-slate-600">
          购买现号，35 一个，给账号密码和密保问题。提供修改账号密码、密保问题教程，安全稳定，永久有效，不找回。
        </p>
      </UCard>

      <UCard class="mb-4">
        <h2 class="font-medium text-slate-950">
          准备
        </h2>
        <p class="mt-2 text-sm leading-6 text-slate-600">
          国内手机号，没有注册过苹果账号的电子邮箱。推荐使用网易邮箱。
        </p>
      </UCard>

      <UCard class="mb-4">
        <h2 class="mb-3 font-medium text-slate-950">
          开始
        </h2>
        <ol class="space-y-3 text-sm leading-6 text-slate-600">
          <li v-for="(step, index) in registerSteps" :key="step" class="flex gap-3">
            <UBadge color="primary" variant="soft" class="h-6 min-w-6 justify-center">
              {{ index + 1 }}
            </UBadge>
            <span v-if="index !== 0">{{ step }}</span>
            <span v-else>
              打开 Apple ID 注册网站：
              <a
                href="https://account.apple.com/account"
                target="_blank"
                rel="noopener noreferrer"
                class="text-primary underline-offset-4 hover:underline"
              >
                https://account.apple.com/account
              </a>
            </span>
          </li>
        </ol>
      </UCard>

      <UCard class="mb-6">
        <h2 class="mb-3 font-medium text-slate-950">
          常见问题
        </h2>
        <div class="space-y-4">
          <div v-for="item in registerQuestions" :key="item.title">
            <h3 class="text-sm font-medium text-slate-950">
              {{ item.title }}
            </h3>
            <p class="mt-1 text-sm leading-6 text-slate-600">
              {{ item.answer }}
            </p>
          </div>
        </div>
      </UCard>

      <div class="mb-4">
        <h2 class="text-xl font-semibold text-slate-950">
          切换地区
        </h2>
        <p class="mt-2 text-sm leading-6 text-slate-500">
          建议注册新账号。其他区不能下载国内部分软件。
        </p>
      </div>

      <UCard class="mb-4">
        <ol class="space-y-3 text-sm leading-6 text-slate-600">
          <li v-for="(step, index) in regionSteps" :key="step" class="flex gap-3">
            <UBadge color="primary" variant="soft" class="h-6 min-w-6 justify-center">
              {{ index + 1 }}
            </UBadge>
            <span>{{ step }}</span>
          </li>
        </ol>
      </UCard>

      <UCard>
        <h2 class="mb-3 font-medium text-slate-950">
          切换地区常见问题
        </h2>
        <div class="space-y-4">
          <div v-for="item in regionQuestions" :key="item.title">
            <h3 class="text-sm font-medium text-slate-950">
              {{ item.title }}
            </h3>
            <p class="mt-1 text-sm leading-6 text-slate-600">
              {{ item.answer }}
            </p>
          </div>
        </div>
      </UCard>
    </section>
  </UPage>
</template>
