<script lang="ts" setup>
import { computed, watch, provide, nextTick, ref } from 'vue'
import { tabbarStore } from '@/tabbar/store'
import { onLoad, onShow, onShareAppMessage } from '@dcloudio/uni-app'
import HomeContent from './components/HomeContent.vue'
import ChatList from '../chat/index.vue'
import GenPage from '../gen/index.vue'
import MePage from '../me/me.vue'
import VoicePage from '@/components/voice/VoiceSynth.vue'
import Tabbar from '@/tabbar/index.vue'
import RechargePopup from '@/components/RechargePopup.vue'

defineOptions({
  name: 'IndexMain',
})

// 声明页面配置为自定义导航栏
definePage({
  type: 'home',
  style: {
    navigationStyle: 'custom',
  },
})

import { useUserStore } from '@/store/user'

const userStore = useUserStore()

// 拦截路由携带的 tab 切换参数 (如从其它二级页面 reLaunch 回来时)，并在初始化时静默登录
onLoad((options: Record<string, string | undefined>) => {
  // 1. 无感静默登录：若检测为新用户，直接自动生成游客临时账号，无感开启服务
  if (userStore.userInfo.userId === -1) {
    userStore.loginSilently()
  }

  // 2. 路由携带的 Tab 指针解析
  if (options && options.tab !== undefined) {
    const tabIdx = parseInt(options.tab, 10)
    if (!isNaN(tabIdx) && tabIdx >= 0 && tabIdx < 5) {
      tabbarStore.setCurIdx(tabIdx)
    }
  }

  // 3. 拦截处理“好友分享的语音播放”
  if (options && options.shareAudioUrl) {
    const shareAudioUrl = decodeURIComponent(options.shareAudioUrl)
    const shareText = options.shareText ? decodeURIComponent(options.shareText) : '合成语音'
    
    // 稍作延迟，等待页面渲染完备后唤起收听弹窗
    setTimeout(() => {
      uni.showModal({
        title: '收听好友语音分享',
        content: `好友给你分享了一段AI合成的声音：\n"${shareText.slice(0, 30)}${shareText.length > 30 ? '...' : ''}"`,
        confirmText: '立即收听',
        cancelText: '取消',
        success: (modalRes) => {
          if (modalRes.confirm) {
            console.log('【分享播放】用户点击立即收听，音频链接:', shareAudioUrl)
            const audioCtx = uni.createInnerAudioContext()
            audioCtx.src = shareAudioUrl
            uni.showLoading({ title: '语音加载中...' })
            audioCtx.onCanplay(() => {
              uni.hideLoading()
              audioCtx.play()
            })
            audioCtx.onError((playErr) => {
              uni.hideLoading()
              console.error('【分享播放】播放错误:', playErr)
              uni.showToast({ title: '音频播放失败，请重试', icon: 'none' })
            })
            audioCtx.onEnded(() => {
              audioCtx.destroy()
            })
          }
        }
      })
    }, 800)
  }
})

// 监听微信小程序右上角及列表内按钮触发的转发动作
onShareAppMessage((res) => {
  if (res.from === 'button') {
    // 获取列表项按钮上配置的数据集
    const dataset = res.target?.dataset || {}
    const shareUrl = dataset.url || ''
    const shareText = dataset.text || ''
    const voiceName = dataset.voicename || ''
    return {
      title: shareText ? `【AI语音收听】"${shareText.slice(0, 20)}..."` : '好友给你分享了一段超拟真的AI语音，点击立即收听！',
      path: `/pages/voice/share?shareAudioUrl=${encodeURIComponent(shareUrl)}&shareText=${encodeURIComponent(shareText)}&voiceName=${encodeURIComponent(voiceName)}`,
    }
  }
  return {
    title: '欣叭AI语音合成助手',
    path: '/pages/index/index',
  }
})

const curIdx = computed(() => tabbarStore.curIdx)

// 跨 Tab 状态保持：4 个 Tab 的 scroll-view 始终渲染，非活动页用 translateX 移出视口（而非 display:none）。
// 这样 scroll-view 内部真实滚动位置/输入/下拉刷新状态会被小程序完整保留，切回时零丢失，无需任何 scroll-top 恢复。

import { useChatStore } from '@/store/chat'
const chatStore = useChatStore()

const homeTriggered = ref(false)
const chatTriggered = ref(false)
const homeContentRef = ref()
const chatPageRef = ref()
const genPageRef = ref()
const mePageRef = ref()
const voicePageRef = ref()

// 声音 Tab 滚动控制：scroll-view 是其真实滚动容器，需通过 scroll-top 控制置顶
const voiceScrollTop = ref(0)
const voiceCurrentTop = ref(0)
const onVoiceScroll = (e: any) => { voiceCurrentTop.value = e.detail.scrollTop }
const scrollVoiceToTop = () => {
  // 先切到非 0 以触发 scroll-view 重新应用 scroll-top，再回到 0 真正置顶（规避相同值不触发滚动）
  voiceScrollTop.value = voiceCurrentTop.value > 0 ? voiceCurrentTop.value + 1 : 1
  nextTick(() => { voiceScrollTop.value = 0 })
}
provide('scrollVoiceToTop', scrollVoiceToTop)

const onHomeRefresh = async () => {
  homeTriggered.value = true
  try {
    await Promise.all([
      chatStore.loadQuickEntries(),
      chatStore.loadConversations(),
      homeContentRef.value?.refreshHotWorks(),
      homeContentRef.value?.refreshHotBanners(),
    ])
  }
  catch (err) {
    console.error('首页刷新失败:', err)
  }
  finally {
    homeTriggered.value = false
  }
}

const onChatRefresh = async () => {
  chatTriggered.value = true
  try {
    await chatStore.loadConversations()
  }
  catch (err) {
    console.error('聊天页刷新失败:', err)
  }
  finally {
    chatTriggered.value = false
  }
}

const meTriggered = ref(false)

const onMeRefresh = async () => {
  meTriggered.value = true
  try {
    await mePageRef.value?.refreshMe()
  }
  catch (err) {
    console.error('我的页面刷新失败:', err)
  }
  finally {
    meTriggered.value = false
  }
}

const voiceTriggered = ref(false)
const onVoiceRefresh = async () => {
  voiceTriggered.value = true
  try {
    await voicePageRef.value?.refreshVoice?.()
  }
  catch (err) {
    console.error('声音页刷新失败:', err)
  }
  finally {
    voiceTriggered.value = false
  }
}

// 5 个 Tab 都是首页容器内的常驻子组件（translateX 切换，onShow 永不触发），
// 切 Tab / 冷启动 / reLaunch 回来时必须由父页面手动调用各页的刷新函数，保证接口数据实时
onShow(() => {
  if (curIdx.value === 0) homeContentRef.value?.refreshHome?.()
  if (curIdx.value === 1) chatPageRef.value?.refreshChat?.()
  if (curIdx.value === 2) genPageRef.value?.applyPending()
  if (curIdx.value === 3) mePageRef.value?.refreshMe()
  if (curIdx.value === 4) voicePageRef.value?.refreshVoice?.()
})
watch(curIdx, (v) => {
  if (v === 0) homeContentRef.value?.refreshHome?.()
  if (v === 1) chatPageRef.value?.refreshChat?.()
  if (v === 2) genPageRef.value?.applyPending()
  if (v === 3) mePageRef.value?.refreshMe()
  if (v === 4) voicePageRef.value?.refreshVoice?.()
})
</script>

<template>
  <view
    class="h-screen w-full flex flex-col overflow-hidden bg-[#f5f7f9] relative"
  >
    <!-- 5 个 Tab 始终渲染（无 display:none，滚动/输入/下拉刷新状态完整保留）。
         采用横向 flex 行 + 整体平移容器：切换时当前页向左退、目标页从右跟随进，标准横滑动效 -->
    <view class="relative flex-1 min-h-0 w-full overflow-hidden">
      <view
        class="flex h-full transition-transform duration-300"
        :style="{ width: '500%', transform: 'translateX(-' + (curIdx * 20) + '%)' }"
      >
        <scroll-view
          class="h-full w-1/5 flex-shrink-0"
          scroll-y
          :show-scrollbar="false"
          refresher-enabled
          :refresher-triggered="homeTriggered"
          @refresherrefresh="onHomeRefresh"
        >
          <HomeContent ref="homeContentRef" />
          <view class="h-28 w-full flex-shrink-0" />
        </scroll-view>

        <scroll-view
          class="h-full w-1/5 flex-shrink-0"
          scroll-y
          :show-scrollbar="false"
          refresher-enabled
          :refresher-triggered="chatTriggered"
          @refresherrefresh="onChatRefresh"
        >
          <ChatList ref="chatPageRef" />
          <view class="h-28 w-full flex-shrink-0" />
        </scroll-view>

        <scroll-view
          class="h-full w-1/5 flex-shrink-0"
          scroll-y
          :show-scrollbar="false"
        >
          <GenPage ref="genPageRef" />
          <view class="h-28 w-full flex-shrink-0" />
        </scroll-view>

        <scroll-view
          class="h-full w-1/5 flex-shrink-0"
          scroll-y
          :show-scrollbar="false"
          refresher-enabled
          :refresher-triggered="meTriggered"
          @refresherrefresh="onMeRefresh"
        >
          <MePage ref="mePageRef" />
          <view class="h-28 w-full flex-shrink-0" />
        </scroll-view>

        <!-- 第 5 个 Tab：声音（合成主页），常驻子组件，onShow 不触发，由父页面手动转发 refreshVoice -->
        <scroll-view
          class="h-full w-1/5 flex-shrink-0"
          scroll-y
          :show-scrollbar="false"
          refresher-enabled
          :refresher-triggered="voiceTriggered"
          @refresherrefresh="onVoiceRefresh"
          :scroll-top="voiceScrollTop"
          @scroll="onVoiceScroll"
        >
          <VoicePage ref="voicePageRef" />
          <view class="h-28 w-full flex-shrink-0" />
        </scroll-view>
      </view>
    </view>

    <!-- 悬浮胶囊 Tabbar 永久常驻底部，体验丝般顺滑 -->
    <Tabbar />

    <!-- 全局统一的充值弹窗，100% 遮罩且悬浮在真机最上层 -->
    <RechargePopup />
  </view>
</template>

<style scoped>
/* 隐藏滚动条 */
::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}
</style>
