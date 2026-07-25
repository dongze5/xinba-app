<script lang="ts" setup>
// 预声明首页快捷入口四宫格动态图标（icon 由后台返回，须以字面量形式出现以便 UnoCSS 静态扫描生成 CSS，勿删）
// i-carbon-chat i-carbon-idea i-carbon-globe i-carbon-compass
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

// 首页数据集中刷新：快捷入口 + 会话列表 + 热门作品 + 轮播
// （常驻子组件 onShow 不触发，统一由父页面 index.vue 在切 tab / 冷启动时调用）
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

// 首页热门作品（完全由后端接口配置决定）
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

// 首页只展示前 5 条，其余经「更多 ›」进入查看全部
const hotWorksPreview = computed(() => hotWorks.value.slice(0, 5))

// 首页 CTA 卡片背景轮播（后端可配多张，单图/多图均可工作）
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
// 多图时同步滑动到的索引（仅在 banners 数量>1 时生效）
const onBannerScroll = (e: any) => {
  const x = e?.detail?.scrollLeft || 0
  // 每屏宽度 = 可视宽度；用四舍五入算当前页
  const w = e?.detail?.scrollWidth && hotBanners.value.length
    ? Math.round(e.detail.scrollWidth / hotBanners.value.length)
    : 0
  if (w > 0) bannerIdx.value = Math.round(x / w)
}
// 点击 CTA 卡片：配 url 跳外链，否则切到生图 Tab（保持原行为）
const onCtaTap = () => {
  const cur = hotBanners.value[bannerIdx.value]
  if (cur?.url && /^https?:\/\//i.test(cur.url)) {
    uni.navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(cur.url)}` })
    return
  }
  switchTabIdx(2)
}

// 暴露给父组件 index.vue：切 tab / 冷启动 / 下拉刷新时统一调用
defineExpose({
  refreshHome,
  refreshHotWorks: loadHotWorks,
  refreshHotBanners: loadHotBanners,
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

// 点击热门作品：配置了外链则直接打开外链，否则进入生图详情页
const viewWork = (item: IHotWorkItem) => {
  // 配置了跳转链接（http/https）→ 用 web-view 承载页打开
  if (item.url && /^https?:\/\//i.test(item.url)) {
    uni.navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(item.url)}` })
    return
  }
  // 未配置外链 → 进生图详情页（封面图映射为 url 供大图/分享/保存）
  uni.setStorageSync('pendingHotWork', { ...item, url: item.cover })
  uni.navigateTo({ url: `/pages/works/detail?id=${item.id}&from=hot` })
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

// 动态获取真正互动过的最近会话列表 (至多2条)
const recentChats = computed(() => {
  return Object.values(conversations.value)
    .map((conv) => {
      const lastMsg = conv.msgs && conv.msgs.length > 0 ? conv.msgs[conv.msgs.length - 1] : null
      // 取最后一条用户消息（m=true）作为卡片预览，符合「我最后一句话」语义；
      // 点击进详情拉回完整历史后 AI 回复会进 msgs，reverse().find 仍能稳定命中用户句，不被覆盖
      const lastUserMsg = conv.msgs && conv.msgs.length > 0
        ? [...conv.msgs].reverse().find(msg => msg.m === true)
        : null
      // 已有后端会话（非临时 ID）或本地临时会话已有发言，均视为有效互动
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

// 未登录/已注销：不展示任何最近对话，避免底层 store 清零时序竞态导致的旧数据闪现
const safeRecentChats = computed(() => (tokenStore.hasLogin ? recentChats.value : []))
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
        @click="requireLogin(() => goSearchChat())"
      >
        <view class="i-carbon-search text-base text-[#8c9199] mr-2.5 flex-shrink-0" />
        <view class="flex items-center text-[13px] text-[#b2b8c2] font-medium leading-none">
          <text>{{ currentPlaceholder }}</text>
          <!-- 打字机闪烁光标 -->
          <text class="ml-0.5 text-[#22D386] font-bold animate-pulse">|</text>
        </view>
      </view>

      <!-- Hero 卡片 (高阶渐变毛玻璃纹理卡片，完美保留原本垂直布局)
           背景图改为后台可配的轮播：单图直接展示，多图横向滑动，底部加圆点指示器 -->
      <view class="cta-card" @click="onCtaTap">
        <!-- banner 未加载/为空时：不渲染背景图，露出卡片自身微信绿底色（.cta-card background） -->
        <!-- 单图：直接展示 -->
        <image
          v-if="hotBanners.length === 1"
          :src="hotBanners[0].image"
          mode="aspectFill"
          class="absolute inset-0 h-full w-full"
        />
        <!-- 多图：横向滚动轮播，每张图一屏宽度 -->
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

        <!-- 文字层（始终渲染，覆盖在背景图之上，保留原视觉） -->
        <view class="text-2xl font-extrabold z-10 relative">灵感生图</view>
        <view class="mt-2 text-sm opacity-90 z-10 relative">一句话，画出你的小世界</view>
        <view
          class="mt-4 inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#07a857] cursor-pointer transition-all active:scale-95 z-10 relative"
          style="text-shadow: none;"
          @click.stop="switchTabIdx(2)"
        >
          立即体验 →
        </view>

        <!-- 多图时底部加圆点指示器（与按钮错开，避免视觉冲突） -->
        <view v-if="hotBanners.length > 1" class="banner-dots z-10">
          <view
            v-for="(b, i) in hotBanners"
            :key="b.id"
            class="banner-dot"
            :class="{ 'banner-dot--active': i === bannerIdx }"
          />
        </view>
      </view>

      <!-- 四宫格功能（卡片顺序/名称/图标/绑定模型来自后端配置，视觉样式保持原样） -->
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

      <!-- 最近对话 -->
      <view class="mt-6 flex items-baseline justify-between">
        <span class="text-lg font-extrabold text-[#1a1a1a]">最近对话</span>
        <span class="text-xs font-normal text-[#8c9199] cursor-pointer" @click="switchTabIdx(1)">
          更多 ›
        </span>
      </view>

      <!-- 动态展示真实最近对话 -->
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

      <!-- 热门作品 -->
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
/* 隐藏 scroll-view 滚动条 */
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

/* 卡片内文字统一加阴影，在图片背景上保持可读（不影响图片颜色） */
.cta-card .z-10 {
  text-shadow: 0 2rpx 6rpx rgba(0, 0, 0, .55);
}

/* 多图轮播：横向容器 + 每张占满父（父=卡片，scroll-view absolute inset-0） */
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

/* 底部圆点指示器：居中、与按钮错开 */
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
