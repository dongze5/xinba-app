<script lang="ts" setup>
import { reactive } from 'vue'

defineOptions({
  name: 'PrivacySettingsPage',
})

definePage({
  style: {
    navigationBarTitleText: '隐私设置',
  },
})

// 后端暂无隐私偏好接口，开关状态存本地 Storage
const STORAGE_KEY = 'app_privacy_settings'
const defaults = {
  recommend: true,
  showWorks: false,
  onlineStatus: true,
}

const load = () => {
  try {
    const saved = uni.getStorageSync(STORAGE_KEY)
    return { ...defaults, ...(saved || {}) }
  }
  catch {
    return { ...defaults }
  }
}

const settings = reactive(load())

const persist = () => uni.setStorageSync(STORAGE_KEY, { ...settings })

const items = [
  { key: 'recommend', label: '个性化内容推荐', desc: '根据你的偏好推荐内容' },
  { key: 'showWorks', label: '允许他人查看我的作品', desc: '公开你生成的图片作品' },
  { key: 'onlineStatus', label: '展示在线状态', desc: '向好友展示你的在线状态' },
]

const onChange = (key: keyof typeof defaults, e: any) => {
  settings[key] = e.detail.value
  persist()
}
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9] px-4 py-4">
    <view class="rounded-2xl bg-white p-2 shadow-sm">
      <view
        v-for="(item, index) in items"
        :key="item.key"
        class="flex items-center justify-between p-4 border-b border-b-solid border-b-[#f0f2f5]"
        :class="index === items.length - 1 ? 'border-b-none' : ''"
      >
        <view class="flex-1 pr-4">
          <view class="text-[15px] font-semibold text-[#1a1a1a]">{{ item.label }}</view>
          <view class="mt-1 text-xs text-[#8c9199]">{{ item.desc }}</view>
        </view>
        <switch
          :checked="settings[item.key]"
          color="#07a857"
          @change="onChange(item.key, $event)"
        />
      </view>
    </view>

    <view class="mt-4 px-2 text-center text-xs text-[#b2b8c2]">
      隐私偏好仅保存在本机，后端暂未提供云端同步
    </view>
  </view>
</template>

<style scoped></style>
