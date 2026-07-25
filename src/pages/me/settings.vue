<script lang="ts" setup>
defineOptions({
  name: 'SettingsPage',
})

definePage({
  style: {
    navigationBarTitleText: '设置',
  },
})

// 分组卡片配置：图标 + 文案 + 跳转 key
const groups = [
  [
    { key: 'account', label: '账号与安全', icon: 'i-carbon-user' },
  ],
  [
    { key: 'notification', label: '通知设置', icon: 'i-carbon-notification' },
    { key: 'privacy', label: '隐私设置', icon: 'i-carbon-view' },
  ],
  [
    { key: 'about', label: '关于我们', icon: 'i-carbon-information' },
    { key: 'clear', label: '清除缓存', icon: 'i-carbon-trash-can' },
  ],
]

const urlMap: Record<string, string> = {
  account: '/pages/me/account-security',
  notification: '/pages/me/notification-settings',
  privacy: '/pages/me/privacy-settings',
  about: '/pages/about/about',
}

const handleAction = (key: string) => {
  if (key === 'clear') {
    uni.showModal({
      title: '确认清除',
      content: '清除缓存将删除本地所有聊天历史、已存作品和登录状态，确认要清除吗？',
      confirmColor: '#ff4d4f',
      success: (res) => {
        if (res.confirm) {
          // 1. 物理擦除手机本地所有 Storage 缓存
          uni.clearStorageSync()

          uni.showToast({
            title: '缓存已全部清空',
            icon: 'success',
          })

          // 2. 1秒后重新挂载大首页，使所有全局 Pinia store 恢复初始出厂设置
          setTimeout(() => {
            uni.reLaunch({
              url: '/pages/index/index',
            })
          }, 1000)
        }
      },
    })
    return
  }

  const url = urlMap[key]
  if (url) {
    uni.navigateTo({ url })
  }
}
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9] px-4 py-4">
    <view
      v-for="(group, gi) in groups"
      :key="gi"
      class="mb-3 flex flex-col rounded-2xl bg-white p-2 shadow-sm"
    >
      <view
        v-for="(item, index) in group"
        :key="item.key"
        class="flex items-center justify-between p-4 font-semibold text-[15px] border-b border-b-solid border-b-[#f0f2f5] last:border-b-none active:bg-gray-50 cursor-pointer"
        @click="handleAction(item.key)"
      >
        <view class="flex items-center">
          <view :class="[item.icon, 'text-lg text-[#22D386] mr-3']" />
          <span class="text-[#1a1a1a]">{{ item.label }}</span>
        </view>
        <span class="text-xs text-[#8c9199]">›</span>
      </view>
    </view>
  </view>
</template>

<style scoped></style>
