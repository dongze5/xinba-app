<script lang="ts" setup>
import { computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useChatStore } from '@/store/chat'
import { getChatColor, getChatGradient } from '@/constants/chat'
import { storeToRefs } from 'pinia'
import { useRequireLogin } from '@/composables/useRequireLogin'
import { useTokenStore } from '@/store/token'

defineOptions({
  name: 'ChatList',
})

definePage({
  style: {
    navigationStyle: 'custom',
  },
})

const chatStore = useChatStore()
const { conversations } = storeToRefs(chatStore)
const { requireLogin } = useRequireLogin()
const tokenStore = useTokenStore()

// 进入列表页立即从后端拉取会话列表
// （常驻子组件 onShow 不触发，统一由父页面 index.vue 在切 tab / 冷启动时通过 refreshChat 调用）
function refreshChat() {
  chatStore.loadConversations()
}
onLoad(() => {
  refreshChat()
})
defineExpose({ refreshChat })

/** 精准解析并格式化后端接口返回的真实时间戳/时间字符串，完美兼容 13 位数字毫秒 */
const formatTime = (t?: any): string => {
  if (!t) return ''

  let d: Date
  if (t instanceof Date) {
    d = t
  }
  else if (typeof t === 'number') {
    // 关键修正：13 位/10 位数字毫秒时间戳原生解析
    d = new Date(t < 10000000000 ? t * 1000 : t)
  }
  else {
    const str = String(t).trim()
    if (!str) return ''
    if (/^\d+$/.test(str)) {
      const num = Number(str)
      d = new Date(num < 10000000000 ? num * 1000 : num)
    }
    else {
      d = new Date(str.replace('T', ' ').replace(/-/g, '/'))
    }
  }

  if (Number.isNaN(d.getTime())) {
    return ''
  }

  const now = new Date()
  const isToday = d.getFullYear() === now.getFullYear()
    && d.getMonth() === now.getMonth()
    && d.getDate() === now.getDate()

  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')

  if (isToday) {
    return `${hours}:${minutes}`
  }

  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')

  if (d.getFullYear() === now.getFullYear()) {
    return `${month}-${day} ${hours}:${minutes}`
  }

  return `${d.getFullYear()}-${month}-${day}`
}

// 动态从 store 的 conversations 映射出最近的聊天记录列表
const chatList = computed(() => {
  return Object.values(conversations.value)
    .map((conv) => {
      const color = getChatColor(conv.name)
      const gradient = getChatGradient(conv.name)
      return {
        sessionId: conv.sessionId,
        name: conv.name,
        color,
        gradient,
        intro: conv.intro || '暂无对话内容',
        time: formatTime(conv.time),
        unread: 0,
      }
    })
    .reverse() // 最新的在前面
})

// 未登录/已注销：不展示会话列表，避免旧数据闪现
const safeChatList = computed(() => (tokenStore.hasLogin ? chatList.value : []))

// 跳转到聊天详情
const goDetail = (sessionId: string, name: string) => {
  uni.navigateTo({
    url: `/pages/chat/detail?sessionId=${encodeURIComponent(sessionId)}&name=${encodeURIComponent(name)}`,
  })
}

// 删除会话
const handleDelete = (sessionId: string, name: string) => {
  uni.showModal({
    title: '删除提示',
    content: `确定要删除与“${name}”的聊天记录吗？`,
    confirmColor: '#FF4D4F',
    success: async (res) => {
      if (res.confirm) {
        await chatStore.deleteConversation(sessionId)
        uni.showToast({
          title: '删除成功',
          icon: 'success',
        })
      }
    },
  })
}
</script>

<template>
  <view class="px-4 pt-12">
    <!-- 顶部操作栏 -->
    <view class="flex items-center justify-between py-3">
      <view class="text-2xl font-extrabold text-[#1a1a1a]">智能聊天</view>
    </view>

    <!-- 会话列表 -->
    <view class="mt-3 flex flex-col gap-3">
      <template v-if="safeChatList.length > 0">
        <view
          v-for="chat in safeChatList"
          :key="chat.sessionId"
          class="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm active:bg-gray-50"
          @click="requireLogin(() => goDetail(chat.sessionId, chat.name))"
          @longpress="handleDelete(chat.sessionId, chat.name)"
        >
          <view
            class="h-12 w-12 flex items-center justify-center rounded-full text-lg font-bold text-white flex-shrink-0"
            :style="{ background: chat.gradient }"
          >
            {{ chat.name[0] }}
          </view>
          <view class="flex-1 min-w-0">
            <view class="text-base font-bold text-[#1a1a1a]">{{ chat.name }}</view>
            <view class="mt-1 truncate text-xs text-[#8c9199]">{{ chat.intro }}</view>
          </view>
          <view class="flex flex-col items-end gap-1 flex-shrink-0">
            <span class="text-xs text-[#8c9199]">{{ chat.time }}</span>
          </view>
        </view>
      </template>

      <!-- 空状态 -->
      <view v-else class="flex flex-col items-center justify-center pt-20 pb-8 text-center">
        <view class="relative h-24 w-24 flex items-center justify-center mb-5 flex-shrink-0">
          <view class="absolute inset-0 rounded-full bg-white border border-solid border-[#e4e6eb]/60 shadow-sm animate-pulse" />
          <view class="h-16 w-16 flex items-center justify-center rounded-full bg-[#22D386]/8 text-[#22D386] z-10">
            <view class="i-carbon-chat text-3xl" />
          </view>
        </view>

        <view class="text-base font-extrabold text-[#1a1a1a] mb-1.5">还没有聊天记录</view>
        <view class="text-xs text-[#8c9199] mb-8 max-w-[240px] leading-relaxed">
          选择首页推荐的智能助手，即可一键直接开启全新的对话之旅
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
button:active {
  transform: scale(0.98);
}
</style>
