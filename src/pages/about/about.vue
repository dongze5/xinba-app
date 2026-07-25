<script lang="ts" setup>
import { ref } from 'vue'

defineOptions({
  name: 'AboutPage',
})

definePage({
  style: {
    navigationBarTitleText: '关于我们',
  },
})

const appName = '欣享'
const slogan = '一句话，画出你的小世界'

// 运行时版本号（微信小程序可读取，H5 等环境兜底为未知）
const version = ref('未知版本')
const getVersion = () => {
  try {
    // uni-app 运行时基础信息
    const info: any = uni.getAppBaseInfo?.() || {}
    if (info.versionName)
      version.value = `v${info.versionName}`
  }
  catch {
    // 忽略，保持兜底
  }
}
getVersion()
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9] px-4 pt-12 pb-10">
    <!-- Logo + 名称 -->
    <view class="flex flex-col items-center">
      <image
        src="/static/images/avatar.png"
        mode="aspectFill"
        class="h-20 w-20 rounded-3xl shadow-sm"
      />
      <view class="mt-4 text-xl font-extrabold text-[#1a1a1a]">{{ appName }}</view>
      <view class="mt-1 text-sm text-[#8c9199]">{{ slogan }}</view>
      <view class="mt-2 text-xs text-[#b2b8c2]">{{ version }}</view>
    </view>

    <!-- 简介 -->
    <view class="mt-8 rounded-2xl bg-white p-5 shadow-sm">
      <view class="text-sm leading-6 text-[#5a6068]">
        欣享是一款面向创作者的 AI 助手，支持智能对话、一句话生图、文案写作、智能翻译等能力，帮助你把灵感快速变成作品。
      </view>
    </view>

    <!-- 版权 -->
    <view class="mt-10 text-center text-xs text-[#b2b8c2]">
      © 2026 欣享 · 保留所有权利
    </view>
  </view>
</template>

<style scoped></style>
