<script lang="ts" setup>


import { computed, ref, onMounted, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useChatStore } from '@/store/chat'
import { getChatColor, getChatGradient } from '@/constants/chat'
import { getQuickEntryList, type IQuickEntryItem } from '@/api/quickEntry'
import { getHotWorkList, type IHotWorkItem } from '@/api/hotWork'
import { getHomeBannerList, type IHomeBannerItem } from '@/api/homeBanner'
import { storeToRefs } from 'pinia'
import { useRequireLogin } from '@/composables/useRequireLogin'
import { useTokenStore } from '@/store/token'

defineOptions({
  name: 'HomeContent',
})

const chatStore = useChatStore()
const { conversations, quickEntryMap } = storeToRefs(chatStore)
const { requireLogin } = useRequireLogin()
const tokenStore = useTokenStore()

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



const refreshHome = async () => {
  try {
    await Promise.all([
      chatStore.loadQuickEntries(),
      chatStore.loadConversations(),
      loadHotWorks(),
      loadHotBanners(),
    ])
  }
  catch (err) {
    console.error('首页加载数据失败:', err)
  }
}

onMounted(async () => {
  tickTypewriter()
  await refreshHome()
})

onUnmounted(() => {
  if (typingTimer) clearTimeout(typingTimer)
})


const quickEntries = computed(() => {
  const map = quickEntryMap.value || {}
  const list = Object.values(map)
  return list.sort((a, b) => {
    const sortA = typeof a.sort === 'number' ? a.sort : 999
    const sortB = typeof b.sort === 'number' ? b.sort : 999
    return sortA - sortB
  })
})


const hotWorks = ref<IHotWorkItem[]>([])
const loadHotWorks = async () => {
  try {
    const list = await getHotWorkList()
    hotWorks.value = list || []
  }
  catch (err) {
    console.error('加载热门作品失败:', err)
    hotWorks.value = []
  }
}


const hotWorksPreview = computed(() => hotWorks.value.slice(0, 5))


const hotBanners = ref<IHomeBannerItem[]>([])
const bannerIdx = ref(0)
const loadHotBanners = async () => {
  try {
    const list = await getHomeBannerList()
    hotBanners.value = list || []
  }
  catch (err) {
    console.error('加载首页轮播失败:', err)
    hotBanners.value = []
  }
}

const onBannerScroll = (e: any) => {
  const x = e?.detail?.scrollLeft || 0

  const w = e?.detail?.scrollWidth && hotBanners.value.length
    ? Math.round(e.detail.scrollWidth / hotBanners.value.length)
    : 0
  if (w > 0) bannerIdx.value = Math.round(x / w)
}

const onCtaTap = () => {
  const cur = hotBanners.value[bannerIdx.value]
  if (cur?.url && /^https?:\/\//i.test(cur.url)) {
    uni.navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(cur.url)}` })
    return
  }
  switchTabIdx(2)
}


defineExpose({
  refreshHome,
  refreshHotWorks: loadHotWorks,
  refreshHotBanners: loadHotBanners,
})


const goPage = (url: string) => {
  uni.navigateTo({ url })
}


import { tabbarStore } from '@/tabbar/store'
const switchTabIdx = (idx: number) => {
  tabbarStore.setCurIdx(idx)
}


const goChat = async (name: string) => {
  const sessionId = await chatStore.initConversation(name)
  uni.navigateTo({
    url: `/pages/chat/detail?sessionId=${encodeURIComponent(sessionId)}&name=${encodeURIComponent(name)}`,
  })
}


const goEntryChat = (entry: IQuickEntryItem) => {
  const tempSessionId = chatStore.initLocalConversation(entry)
  uni.navigateTo({
    url: `/pages/chat/detail?sessionId=${encodeURIComponent(tempSessionId)}&name=${encodeURIComponent(entry.name)}&modelName=${encodeURIComponent(entry.modelName || '')}`,
  })
}


const goSearchChat = () => {
  const entry = quickEntryMap.value?.['智能聊天']
  if (entry) {
    goEntryChat(entry)
  }
  else {
    goChat('智能聊天')
  }
}


const viewWork = (item: IHotWorkItem) => {

  if (item.url && /^https?:\/\//i.test(item.url)) {
    uni.navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(item.url)}` })
    return
  }

  uni.setStorageSync('pendingHotWork', { ...item, url: item.cover })
  uni.navigateTo({ url: `/pages/works/detail?id=${item.id}&from=hot` })
}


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


const recentChats = computed(() => {
  return Object.values(conversations.value)
    .map((conv) => {
      const lastMsg = conv.msgs && conv.msgs.length > 0 ? conv.msgs[conv.msgs.length - 1] : null


      const lastUserMsg = conv.msgs && conv.msgs.length > 0
        ? [...conv.msgs].reverse().find(msg => msg.m === true)
        : null

      const hasInteractive = !conv.sessionId.startsWith('local_') || (conv.msgs && conv.msgs.some(msg => msg.m === true))
      const color = getChatColor(conv.name)
      const gradient = getChatGradient(conv.name)

      return {
        sessionId: conv.sessionId,
        name: conv.name,
        color,
        gradient,
        intro: lastUserMsg ? lastUserMsg.t : (lastMsg ? lastMsg.t : (conv.intro || '')),
        time: formatTime(conv.time) || '刚刚',
        hasInteractive,
      }
    })
    .filter(chat => chat.hasInteractive)
    .reverse()
    .slice(0, 1)
})


const safeRecentChats = computed(() => (tokenStore.hasLogin ? recentChats.value : []))
</script>

<template>
  <view class="px-4 pt-12">

      <view class="flex items-center justify-between pb-4 pt-2">
        <view>
          <view class="text-2xl font-extrabold text-[#1a1a1a] tracking-tight">嗨，探索者</view>
          <view class="mt-1 text-sm text-[#8c9199]">今天想创作点什么？</view>
        </view>
      </view>


      <view
        class="mb-4 flex items-center bg-white border border-solid border-[#e4e6eb]/65 rounded-full px-4.5 py-2.5 shadow-sm active:bg-gray-100/60 cursor-pointer"
        @click="requireLogin(() => goSearchChat())"
      >
        <view class="i-carbon-search text-base text-[#8c9199] mr-2.5 flex-shrink-0" />
        <view class="flex items-center text-[13px] text-[#b2b8c2] font-medium leading-none">
          <text>{{ currentPlaceholder }}</text>

          <text class="ml-0.5 text-[#22D386] font-bold animate-pulse">|</text>
        </view>
      </view>


      <view class="cta-card" @click="onCtaTap">


        <image
          v-if="hotBanners.length === 1"
          :src="hotBanners[0].image"
          mode="aspectFill"
          class="absolute inset-0 h-full w-full"
        />

        <scroll-view
          v-else
          class="absolute inset-0 h-full w-full"
          scroll-x
          :show-scrollbar="false"
          :scroll-into-view="'banner-' + bannerIdx"
          @scroll="onBannerScroll"
        >
          <view class="banner-track">
            <view
              v-for="(b, i) in hotBanners"
              :key="b.id"
              :id="'banner-' + i"
              class="banner-slide"
            >
              <image :src="b.image" mode="aspectFill" class="absolute inset-0 h-full w-full" />
            </view>
          </view>
        </scroll-view>


        <view class="text-2xl font-extrabold z-10 relative">灵感生图</view>
        <view class="mt-2 text-sm opacity-90 z-10 relative">一句话，画出你的小世界</view>
        <view
          class="mt-4 inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#07a857] cursor-pointer transition-all active:scale-95 z-10 relative"
          style="text-shadow: none;"
          @click.stop="switchTabIdx(2)"
        >
          立即体验 →
        </view>


        <view v-if="hotBanners.length > 1" class="banner-dots z-10">
          <view
            v-for="(b, i) in hotBanners"
            :key="b.id"
            class="banner-dot"
            :class="{ 'banner-dot--active': i === bannerIdx }"
          />
        </view>
      </view>


      <view class="mt-4 grid grid-cols-4 gap-3">
        <view
          v-for="entry in quickEntries"
          :key="entry.id"
          class="flex flex-col items-center gap-2 rounded-2xl bg-white py-4 shadow-sm active:bg-gray-100 cursor-pointer"
          @click="requireLogin(() => goEntryChat(entry))"
        >
          <view
            :class="[entry.icon || 'i-carbon-chat', 'text-xl']"
            :style="{ color: entry.color || '#22D386' }"
          />
          <span class="text-xs font-medium text-[#333333]">{{ entry.name }}</span>
        </view>
      </view>


      <view class="mt-6 flex items-baseline justify-between">
        <span class="text-lg font-extrabold text-[#1a1a1a]">最近对话</span>
        <span class="text-xs font-normal text-[#8c9199] cursor-pointer" @click="switchTabIdx(1)">
          更多 ›
        </span>
      </view>


      <view class="mt-3 flex flex-col gap-3">
        <template v-if="safeRecentChats.length > 0">
          <view
            v-for="chat in safeRecentChats"
              :key="chat.sessionId"
            class="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm active:bg-gray-50 cursor-pointer"
            @click="requireLogin(() => uni.navigateTo({ url: `/pages/chat/detail?sessionId=${encodeURIComponent(chat.sessionId)}&name=${encodeURIComponent(chat.name)}` }))"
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
        <view v-else class="rounded-2xl bg-white/50 p-6 text-center">
          <view class="text-sm font-bold text-[#8c9199] mb-1">暂无最近对话</view>
          <view class="text-xs text-[#aab0b8]">点击上方的“智能聊天”开始体验吧</view>
        </view>
      </view>

      <view class="mt-6 flex items-baseline justify-between">
        <span class="text-lg font-extrabold text-[#1a1a1a]">热门作品</span>
        <span class="text-xs font-normal text-[#8c9199] cursor-pointer" @click="requireLogin(() => goPage('/pages/me/works?type=hot'))">
          更多 ›
        </span>
      </view>

      <scroll-view class="mt-3 w-full whitespace-nowrap" scroll-x :show-scrollbar="false">
        <view class="inline-flex gap-3 pb-2">
          <view
            v-for="item in hotWorksPreview"
            :key="item.id"
            class="relative h-56 w-32 flex flex-col justify-end overflow-hidden rounded-2xl p-3 shadow-sm active:opacity-90 cursor-pointer"
            :style="{ background: 'linear-gradient(135deg, ' + (item.color || '#22D386') + ', #ffe5db)' }"
            @click="requireLogin(() => viewWork(item))"
          >
            <image
              v-if="item.cover"
              :src="item.cover"
              class="absolute inset-0 h-full w-full"
              mode="aspectFill"
            />
            <view
              v-if="item.cover"
              class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
            />
            <span class="relative z-10 inline-block self-start rounded-lg bg-black/35 px-2 py-0.5 text-3 font-semibold text-white">
              {{ item.title }}
            </span>
          </view>
        </view>
      </scroll-view>
  </view>
</template>

<style scoped>

::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.cta-card {
  margin: 4px 0;
  background: #22D386;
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


.cta-card .z-10 {
  text-shadow: 0 2rpx 6rpx rgba(0, 0, 0, .55);
}


.banner-track {
  display: inline-flex;
  flex-direction: row;
  height: 100%;
}
.banner-slide {
  position: relative;
  width: 100vw;
  height: 100%;
  flex-shrink: 0;
}


.banner-dots {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 14rpx;
  display: flex;
  justify-content: center;
  gap: 10rpx;
  pointer-events: none;
}
.banner-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, .45);
  transition: background-color .2s ease;
}
.banner-dot--active {
  background: #ffffff;
}
</style>
