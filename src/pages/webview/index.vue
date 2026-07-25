<template>
  <view class="min-h-screen bg-white">
    <web-view v-if="targetUrl" :src="targetUrl" />
    <view v-else class="flex flex-col items-center justify-center min-h-screen text-sm text-[#8c9199]">
      链接无效，无法打开
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'

defineOptions({
  name: 'WebviewPage',
})

const targetUrl = ref('')

// 仅允许 http(s) 外链，避免意外跳转到内部协议或被注入
const isSafeUrl = (u: string) => /^https?:\/\//i.test(u)

onLoad((options: Record<string, string | undefined> | undefined) => {
  const raw = options?.url
  if (raw) {
    const decoded = decodeURIComponent(raw)
    if (isSafeUrl(decoded)) {
      targetUrl.value = decoded
      return
    }
  }
  targetUrl.value = ''
})
</script>
