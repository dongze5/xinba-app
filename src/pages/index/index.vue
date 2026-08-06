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


definePage({
  type: 'home',
  style: {
    navigationStyle: 'custom',
  },
})

import { useUserStore } from '@/store/user'

const userStore = useUserStore()


onLoad((options: Record<string, string | undefined>) => {

  if (userStore.userInfo.userId === -1) {
    userStore.loginSilently()
  }


  if (options && options.tab !== undefined) {
    const tabIdx = parseInt(options.tab, 10)
    if (!isNaN(tabIdx) && tabIdx >= 0 && tabIdx < 5) {
      tabbarStore.setCurIdx(tabIdx)
    }
  }


  if (options && options.shareAudioUrl) {
    const shareAudioUrl = decodeURIComponent(options.shareAudioUrl)
    const shareText = options.shareText ? decodeURIComponent(options.shareText) : '合成语音'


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


onShareAppMessage((res) => {
  if (res.from === 'button') {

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




import { useChatStore } from '@/store/chat'
const chatStore = useChatStore()

const homeTriggered = ref(false)
const chatTriggered = ref(false)
const homeContentRef = ref()
const chatPageRef = ref()
const genPageRef = ref()
const mePageRef = ref()
const voicePageRef = ref()


const voiceScrollTop = ref(0)
const voiceCurrentTop = ref(0)
const onVoiceScroll = (e: any) => { voiceCurrentTop.value = e.detail.scrollTop }
const scrollVoiceToTop = () => {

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



onShow(() => {
  if (curIdx.value === 0) homeContentRef.value?.refreshHome?.()
  if (curIdx.value === 1) chatPageRef.value?.refreshChat?.()
  if (curIdx.value === 2) genPageRef.value?.applyPending()
  if (curIdx.value === 3) voicePageRef.value?.refreshVoice?.()
  if (curIdx.value === 4) mePageRef.value?.refreshMe()
})
watch(curIdx, (v) => {
  if (v === 0) homeContentRef.value?.refreshHome?.()
  if (v === 1) chatPageRef.value?.refreshChat?.()
  if (v === 2) genPageRef.value?.applyPending()
  if (v === 3) voicePageRef.value?.refreshVoice?.()
  if (v === 4) mePageRef.value?.refreshMe()
})
</script>

<template>
  <view
    class="h-screen w-full flex flex-col overflow-hidden bg-[#f5f7f9] relative"
  >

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
          :refresher-triggered="voiceTriggered"
          @refresherrefresh="onVoiceRefresh"
          :scroll-top="voiceScrollTop"
          @scroll="onVoiceScroll"
        >
          <VoicePage ref="voicePageRef" />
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
      </view>
    </view>


    <Tabbar />


    <RechargePopup />
  </view>
</template>

<style scoped>

::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}
</style>
