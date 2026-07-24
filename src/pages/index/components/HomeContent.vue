<script lang="ts" setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useWorksStore } from '@/store/works'
import { useChatStore } from '@/store/chat'
import { getChatColor, getChatGradient } from '@/constants/chat'
import { getQuickEntryList, type IQuickEntryItem } from '@/api/quickEntry'
import { storeToRefs } from 'pinia'

defineOptions({
  name: 'HomeContent',
})

const worksStore = useWorksStore()
const chatStore = useChatStore()
const { workMap } = storeToRefs(worksStore)
const { conversations, quickEntryMap } = storeToRefs(chatStore)

const hotWorkIds = ['p1', 'p2', 'p3', 'p4']

const placeholderTexts = [
  '搜索智能助手或提出您的问题...',
  '帮我写一份防晒霜营销方案...',
  '推荐几款创新的新茶饮配方...',
  '帮我规划一段去大理旅行的路线...'
]
const currentPlaceholder = ref('')
let currentTextIndex = 0
let currentCharIndex = 0
let isDeleting = false
let typingTimer: any = null

const tickTypewriter = () => {
  const fullText = placeholderTexts[currentTextIndex]

  if (isDeleting) {
    currentPlaceholder.value = fullText.slice(0, currentCharIndex - 1)
    currentCharIndex--
  } else {
    currentPlaceholder.value = fullText.slice(0, currentCharIndex + 1)
    currentCharIndex++
  }

  let speed = isDeleting ? 50 : 100

  if (!isDeleting && currentCharIndex === fullText.length) {
    speed = 2200
    isDeleting = true
  } else if (isDeleting && currentCharIndex === 0) {
    isDeleting = false
    currentTextIndex = (currentTextIndex + 1) % placeholderTexts.length
    speed = 400
  }

  typingTimer = setTimeout(tickTypewriter, speed)
}

onMounted(async () => {
  tickTypewriter()
  try {
    await Promise.all([
      chatStore.loadQuickEntries(),
      chatStore.loadConversations(),
    ])
  }
  catch (err) {
    console.error('首页加载数据失败:', err)
  }
})

onUnmounted(() => {
  if (typingTimer) clearTimeout(typingTimer)
})

// 首页快捷入口（完全由后端接口配置决定）
const quickEntries = computed(() => {
  const map = quickEntryMap.value || {}
  const list = Object.values(map)
  return list.sort((a, b) => {
    const sortA = typeof a.sort === 'number' ? a.sort : 999
    const sortB = typeof b.sort === 'number' ? b.sort : 999
    return sortA - sortB
  })
})

// 跳转方法
const goPage = (url: string) => {
  uni.navigateTo({ url })
}

// 切换Tab
import { tabbarStore } from '@/tabbar/store'
const switchTabIdx = (idx: number) => {
  tabbarStore.setCurIdx(idx)
}

// 进入特定聊天（原搜索框逻辑：创建后端会话，行为保持不变）
const goChat = async (name: string) => {
  const sessionId = await chatStore.initConversation(name)
  uni.navigateTo({
    url: `/pages/chat/detail?sessionId=${encodeURIComponent(sessionId)}&name=${encodeURIComponent(name)}`,
  })
}

// 点击四宫格卡片：进入该快捷入口配置的模型对话（纯前端内存装载，发送时才落库）
const goEntryChat = (entry: IQuickEntryItem) => {
  const tempSessionId = chatStore.initLocalConversation(entry)
  uni.navigateTo({
    url: `/pages/chat/detail?sessionId=${encodeURIComponent(tempSessionId)}&name=${encodeURIComponent(entry.name)}&modelName=${encodeURIComponent(entry.modelName || '')}`,
  })
}

// 搜索框入口：默认使用「智能聊天」的快捷入口配置（与首页第一个卡片一致），未加载到时降级为普通会话
const goSearchChat = () => {
  const entry = quickEntryMap.value?.['智能聊天']
  if (entry) {
    goEntryChat(entry)
  }
  else {
    goChat('智能聊天')
  }
}

// 查看热门作品详情
const viewWork = (id: string) => {
  uni.navigateTo({
    url: `/pages/works/detail?id=${id}&from=hot`,
  })
}

/** 精准解析并格式化后端接口返回的真实时间戳/时间字符串 */
const formatTime = (t?: any): string => {
  if (!t) return ''

  let d: Date
  if (t instanceof Date) {
    d = t
  }
  else if (typeof t === 'number') {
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

// 动态获取真正互动过的最近会话列表 (至多3条)
const recentChats = computed(() => {
  return Object.values(conversations.value)
    .map((conv) => {
      const lastMsg = conv.msgs && conv.msgs.length > 0 ? conv.msgs[conv.msgs.length - 1] : null
      // 已有后端会话（非临时 ID）或本地临时会话已有发言，均视为有效互动
      const hasInteractive = !conv.sessionId.startsWith('local_') || (conv.msgs && conv.msgs.some(msg => msg.m === true))
      const color = getChatColor(conv.name)
      const gradient = getChatGradient(conv.name)

      return {
        sessionId: conv.sessionId,
        name: conv.name,
        color,
        gradient,
        intro: lastMsg ? lastMsg.t : (conv.intro || ''),
        time: formatTime(conv.time) || '刚刚',
        hasInteractive,
      }
    })
    .filter(chat => chat.hasInteractive)
    .reverse()
    .slice(0, 3)
})
</script>

<template>
  <view class="px-4 pt-12">
      <!-- 顶部问候栏 -->
      <view class="flex items-center justify-between pb-4 pt-2">
        <view>
          <view class="text-2xl font-extrabold text-[#1a1a1a] tracking-tight">嗨，探索者</view>
          <view class="mt-1 text-sm text-[#8c9199]">今天想创作点什么？</view>
        </view>
      </view>

      <!-- 搜索引导框 (白底扁平胶囊设计，点击进入智能聊天详情页) -->
      <view
        class="mb-4 flex items-center bg-white border border-solid border-[#e4e6eb]/65 rounded-full px-4.5 py-2.5 shadow-sm active:bg-gray-100/60 cursor-pointer"
        @click="goSearchChat"
      >
        <view class="i-carbon-search text-base text-[#8c9199] mr-2.5 flex-shrink-0" />
        <view class="flex items-center text-[13px] text-[#b2b8c2] font-medium leading-none">
          <text>{{ currentPlaceholder }}</text>
          <!-- 打字机闪烁光标 -->
          <text class="ml-0.5 text-[#22D386] font-bold animate-pulse">|</text>
        </view>
      </view>

      <!-- Hero 卡片 (高阶渐变毛玻璃纹理卡片，完美保留原本垂直布局) -->
      <view class="cta-card">
        <view class="text-2xl font-extrabold z-10 relative">灵感生图</view>
        <view class="mt-2 text-sm opacity-90 z-10 relative">一句话，画出你的小世界</view>
        <view
          class="mt-4 inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#07a857] cursor-pointer transition-all active:scale-95 z-10 relative"
          @click="switchTabIdx(2)"
        >
          立即体验 →
        </view>
      </view>

      <!-- 四宫格功能（卡片顺序/名称/图标/绑定模型来自后端配置，视觉样式保持原样） -->
      <view class="mt-4 grid grid-cols-4 gap-3">
        <view
          v-for="entry in quickEntries"
          :key="entry.id"
          class="flex flex-col items-center gap-2 rounded-2xl bg-white py-4 shadow-sm active:bg-gray-100 cursor-pointer"
          @click="goEntryChat(entry)"
        >
          <view
            :class="[entry.icon || 'i-carbon-chat', 'text-xl']"
            :style="{ color: entry.color || '#22D386' }"
          />
          <span class="text-xs font-medium text-[#333333]">{{ entry.name }}</span>
        </view>
      </view>

      <!-- 最近对话 -->
      <view class="mt-6 flex items-baseline justify-between">
        <span class="text-lg font-extrabold text-[#1a1a1a]">最近对话</span>
        <span class="text-xs font-normal text-[#8c9199] cursor-pointer" @click="switchTabIdx(1)">
          更多 ›
        </span>
      </view>

      <!-- 动态展示真实最近对话 -->
      <view class="mt-3 flex flex-col gap-3">
        <template v-if="recentChats.length > 0">
          <view
            v-for="chat in recentChats"
            :key="chat.sessionId"
            class="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm active:bg-gray-50 cursor-pointer"
            @click="uni.navigateTo({ url: `/pages/chat/detail?sessionId=${encodeURIComponent(chat.sessionId)}&name=${encodeURIComponent(chat.name)}` })"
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
        <!-- 保留原来的半透明背景卡片，但彻底去掉丑陋的虚线边框，视觉更通透高级 -->
        <view v-else class="rounded-2xl bg-white/50 p-6 text-center">
          <view class="text-sm font-bold text-[#8c9199] mb-1">暂无最近对话</view>
          <view class="text-xs text-[#aab0b8]">点击上方的“智能聊天”开始体验吧</view>
        </view>
      </view>

      <!-- 热门作品 -->
      <view class="mt-6 flex items-baseline justify-between">
        <span class="text-lg font-extrabold text-[#1a1a1a]">热门作品</span>
        <span class="text-xs font-normal text-[#8c9199] cursor-pointer" @click="goPage('/pages/me/works?type=hot')">
          更多 ›
        </span>
      </view>

      <scroll-view class="mt-3 w-full whitespace-nowrap" scroll-x :show-scrollbar="false">
        <view class="inline-flex gap-3 pb-2">
          <view
            v-for="id in hotWorkIds"
            :key="id"
            class="relative h-44 w-32 flex flex-col justify-end overflow-hidden rounded-2xl p-3 shadow-sm active:opacity-90 cursor-pointer"
            :style="{ background: 'linear-gradient(135deg, ' + (workMap[id]?.color || '#22D386') + ', #ffe5db)' }"
            @click="viewWork(id)"
          >
            <span class="inline-block self-start rounded-lg bg-black/35 px-2 py-0.5 text-3 font-semibold text-white">
              {{ workMap[id]?.title }}
            </span>
          </view>
        </view>
      </scroll-view>
  </view>
</template>

<style scoped>
/* 隐藏 scroll-view 滚动条 */
::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.cta-card {
  margin: 4px 0;
  background: linear-gradient(135deg, #22D386, #22D386);
  border-radius: 18px;
  padding: 24px;
  color: #fff;
  box-shadow: 0 14px 26px -14px rgba(7, 160, 87, .4);
  position: relative;
  overflow: hidden;
}

.cta-card::after {
  content: "";
  position: absolute;
  right: -30px;
  top: -30px;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: rgba(255, 255, 255, .14);
}
</style>
