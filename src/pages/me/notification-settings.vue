<script lang="ts" setup>
import { reactive } from 'vue'

defineOptions({
  name: 'NotificationSettingsPage',
})

definePage({
  style: {
    navigationBarTitleText: '通知设置',
  },
})

// 后端暂无通知偏好接口，开关状态存本地 Storage
const STORAGE_KEY = 'app_notification_settings'
const defaults = {
  newMsg: true,
  genDone: true,
  activity: false,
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
  { key: 'newMsg', label: '新消息通知', desc: '收到新聊天消息时提醒' },
  { key: 'genDone', label: '生图完成提醒', desc: 'AI 生图任务完成时提醒' },
  { key: 'activity', label: '活动与优惠推送', desc: '接收官方活动、优惠信息' },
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
      通知偏好仅保存在本机，后端暂未提供云端同步
    </view>
  </view>
</template>

<style scoped></style>
