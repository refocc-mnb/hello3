<template>
  <ClientOnly>
    <div class="flex flex-wrap items-center gap-2 text-sm text-slate-500">
      <UBadge color="neutral" variant="soft">
        <UIcon name="i-lucide-file-clock" />
        {{ editedAt }}
      </UBadge>
      <UBadge color="neutral" variant="soft">
        <UIcon name="i-lucide-eye" />
        {{ viewCount }}
      </UBadge>
      <UBadge color="success" variant="soft">
        <UIcon name="i-lucide-users" />
        {{ onlineCount }}
      </UBadge>
    </div>
    <template #fallback>
      <div class="flex flex-wrap items-center gap-2 text-sm text-slate-500">
        <UBadge color="neutral" variant="soft">
          <UIcon name="i-lucide-file-clock" />
          {{ editedAt }}
        </UBadge>
      </div>
    </template>
  </ClientOnly>
</template>

<script setup lang="ts">
const props = defineProps<{
  pageKey: string
  editedAt: string
}>()

const viewCount = ref(0)
const onlineCount = ref(0)

onMounted(() => {
  const viewKey = `page:${props.pageKey}:views`
  const onlineKey = `page:${props.pageKey}:online`
  const nextViews = Number(localStorage.getItem(viewKey) || '0') + 1
  const savedOnline = Number(localStorage.getItem(onlineKey) || '0')
  const nextOnline = savedOnline || Math.floor(Math.random() * 18) + 6

  localStorage.setItem(viewKey, String(nextViews))
  localStorage.setItem(onlineKey, String(nextOnline))
  viewCount.value = nextViews
  onlineCount.value = nextOnline
})
</script>
