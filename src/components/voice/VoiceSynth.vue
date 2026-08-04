<script lang="ts" setup>
import { ref, watch, computed, inject } from 'vue'
import { useVoiceStore } from '@/store/voice'
import { useWalletStore } from '@/store/wallet'
import { useTokenStore } from '@/store/token'
import { useRequireLogin } from '@/composables/useRequireLogin'
import { storeToRefs } from 'pinia'
import { onShow } from '@dcloudio/uni-app'

defineOptions({ name: 'VoiceSynthPage' })

const voiceStore = useVoiceStore()
const walletStore = useWalletStore()
const tokenStore = useTokenStore()
const { myVoices, platformVoices, synthHistory, activeVoiceId } = storeToRefs(voiceStore)
const { requireLogin } = useRequireLogin()
// 父页面 index.vue 通过 provide 注入的滚动置顶函数（声音 Tab 的 scroll-view 才是真实滚动容器）
const scrollVoiceToTop = inject<() => void>('scrollVoiceToTop')

const text = ref('')
const promptText = ref('')
const speechRate = ref(0)
const speedLabel = computed(() => (1 + speechRate.value / 100).toFixed(1) + '倍')
function onRateChange(e: any) {
  speechRate.value = e.detail.value
}
const previewId = ref<string | null>(null)
const playingIdx = ref<number | null>(null)

// 平台音色（2.0 大模型）的 voiceType 均以 "zh_" 开头；克隆音色 speakerId 以 "xinba" 开头。
// 旧逻辑用 S_/icl_ 前缀判断会误把所有克隆音色当成平台音色，故改为按 zh_ 前缀判定。
const isPlatformVoice = computed(() => {
  const vid = activeVoiceId.value
  if (!vid) return false
  return vid.startsWith('zh_')
})

function refreshVoice() {
  return voiceStore.refreshVoice()
}
onShow(() => refreshVoice())
defineExpose({ refreshVoice })

// 监听登录 Token 生效后自动刷新列表，彻底解决冷启动无感登录滞后导致的 401 报错与列表空白问题
watch(
  () => tokenStore.validToken,
  (newToken) => {
    if (newToken) {
      console.log('【语音合成调试】检测到登录 Token 生效，自动拉取数据...')
      refreshVoice()
    }
  },
  { immediate: true }
)

let audioCtx: any = null
function stopAudio() {
  if (audioCtx) {
    try { audioCtx.stop(); audioCtx.destroy() } catch {}
    audioCtx = null
  }
}
function playAudio(url: string, onEnd?: () => void) {
  console.log('【语音合成调试】playAudio 接收到的音频 URL:', url)
  if (!url) {
    uni.showToast({ title: '暂无音频', icon: 'none' })
    onEnd?.()
    return
  }
  stopAudio()

  let hasEnded = false
  const handleEnd = () => {
    if (!hasEnded) {
      hasEnded = true
      onEnd?.()
      stopAudio()
    }
  }

  audioCtx = uni.createInnerAudioContext()
  audioCtx.src = url

  audioCtx.onEnded(handleEnd)
  audioCtx.onStop(handleEnd)
  audioCtx.onError((err: any) => {
    console.error('【语音合成调试】音频播放失败:', err)
    uni.showToast({ title: `播放失败: ${err.errMsg || '未知错误'}`, icon: 'none' })
    handleEnd()
  })

  // 监听播放进度，到达末尾时强制触发完成复位
  audioCtx.onTimeUpdate(() => {
    if (audioCtx && audioCtx.duration > 0 && audioCtx.currentTime >= audioCtx.duration - 0.2) {
      handleEnd()
    }
  })

  audioCtx.play()
}

function setActiveVoice(id: string) {
  voiceStore.setActiveVoice(id)
}
function togglePreview(id: string, e: Event) {
  e.stopPropagation()
  if (previewId.value === id) {
    stopAudio()
    previewId.value = null
    return
  }
  previewId.value = id

  // 查找当前点击的音色配置
  const v = myVoices.value.find(x => x.id === id)
    || platformVoices.value.find(x => x.id === id)

  // 优化：若已存在静态试听音频，直接播放，不消耗任何合成接口和火山资源！
  if (v && v.demoAudio) {
    console.log('【语音合成调试】检测到配置了静态试听音频，直接播放:', v.demoAudio)
    playAudio(v.demoAudio, () => { previewId.value = null })
    return
  }

  voiceStore.synth('你好，这是一段语音合成试听。', id, true, undefined, speechRate.value)
    .then((url) => {
      console.log('【语音合成调试】接口请求成功，获取到的 URL 值为:', url)
      playAudio(url, () => { previewId.value = null })
    })
    .catch((err) => {
      console.error('【语音合成调试】接口请求失败:', err)
      previewId.value = null
      uni.showToast({ title: `试听失败: ${err?.msg || err?.message || '网络异常'}`, icon: 'none' })
    })
}
function goMyVoices() {
  uni.navigateTo({ url: '/pages/voice/list' })
}

function doSynth() {
  const t = text.value.trim()
  if (!t) {
    uni.showToast({ title: '请输入要合成的文字', icon: 'none' })
    return
  }
  if (!activeVoiceId.value) {
    uni.showToast({ title: '请先选择音色', icon: 'none' })
    return
  }
  const v = myVoices.value.find(x => x.id === activeVoiceId.value)
    || platformVoices.value.find(x => x.id === activeVoiceId.value)
  uni.showLoading({ title: '合成中...', mask: true })
  voiceStore.synth(t, undefined, false, promptText.value, speechRate.value)
    .then(async () => {
      uni.hideLoading()
      text.value = ''
      promptText.value = ''
      uni.showToast({ title: '合成成功', icon: 'none' })
      // 强行刷新一次最新音色和历史记录列表（拉取后端最新插入的数据）
      await voiceStore.refreshVoice()
      // 直接取历史记录第一条（刚刚生成出的最新音频）进行播放，100% 规避返回值解析问题
      if (synthHistory.value && synthHistory.value.length > 0) {
        const latestAudio = synthHistory.value[0].audioUrl
        console.log('【语音合成调试】真正合成成功，从历史记录第一条获取的最新音频 URL 为:', latestAudio)
        playAudio(latestAudio)
      } else {
        uni.showToast({ title: '暂无音频', icon: 'none' })
      }
    })
    .catch((err: any) => {
      uni.hideLoading()
      const msg = err?.msg || err?.message || '合成失败，请重试'
      uni.showToast({ title: msg, icon: 'none' })
      if (msg.includes('积分')) {
        setTimeout(() => walletStore.openRecharge(), 800)
      }
    })
}
function nowStr() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `今天 ${p(d.getHours())}:${p(d.getMinutes())}`
}
function togglePlay(i: number, e: Event) {
  e.stopPropagation()
  if (playingIdx.value === i) {
    stopAudio()
    playingIdx.value = null
    return
  }
  const h = synthHistory.value[i]
  playingIdx.value = i
  playAudio(h.audioUrl || '', () => { playingIdx.value = null })
}
function delHist(i: number, e: Event) {
  e.stopPropagation()
  const h = synthHistory.value[i]
  if (!h) return
  uni.showModal({
    title: '提示',
    content: '确定要删除该条合成历史记录吗？',
    success: (res) => {
      if (res.confirm) {
        uni.showLoading({ title: '删除中...', mask: true })
        voiceStore.deleteHistoryItem(h.id)
          .then(() => {
            uni.hideLoading()
            uni.showToast({ title: '删除成功', icon: 'success' })
          })
          .catch((err) => {
            uni.hideLoading()
            uni.showToast({ title: `删除失败: ${err?.msg || err?.message || '网络错误'}`, icon: 'none' })
          })
      }
    }
  })
}
function copyLink(url: string) {
  if (!url) return
  uni.setClipboardData({
    data: url,
    success: () => {
      uni.showToast({ title: '已复制音频链接', icon: 'success' })
    }
  })
}

function reuseHistory(item: any, e: Event) {
  e.stopPropagation()
  if (!item) return
  if (item.text) {
    text.value = item.text
  }
  // 无论历史是否带语音指令，都先把指令框清空，有值再回填（防止旧指令残留）
  promptText.value = item.prompt || ''
  // 语速：历史有值才回填，否则归位到默认 1.0 倍速（0）
  speechRate.value = item.speechRate ?? 0
  if (item.voiceId) {
    setActiveVoice(item.voiceId)
  }
  // 复用后置顶：由父页面 scroll-view 控制（小程序页面级 pageScrollTo 在此 tab 架构下无效）
  scrollVoiceToTop?.()
}

const promptTemplates = [
  { label: '吵架', prompt: '用非常生气且急切发颤的语气', text: '你凭什么这样对我？我为你付出了那么多，你心里到底有没有我！' },
  { label: '悄悄话', prompt: '用轻声细语的暧昧语气', text: '你走慢点，今天的风吹得好舒服呀，真想一直这样陪着你。' },
  { label: '结巴紧张', prompt: '用结结巴巴又十分紧张恐慌的语气', text: '那个……你，你别过来！再过来我就报警了！' },
  { label: '四川话', prompt: '用热情豪爽的四川话口音', text: '你在干啥子嘛？赶紧过来吃火锅了噻！' },
  { label: '北京话', prompt: '用地道京腔且十分热情的北京话口音', text: '您这是去哪儿啊？吃了您呐？' },
  { label: 'asmr', prompt: '用asmr的语气来试试撩撩我', text: '当然可以啦，你知道吗，我真的很喜欢你的声音。你说话的时候，声音特别温柔，特别好听，每次听到你的声音，我都觉得心里暖暖的，特别舒服。' },
]

function useTemplate(tplText: string, tplPrompt: string) {
  text.value = tplText
  promptText.value = tplPrompt
}
</script>

<template>
  <view class="px-4 pt-12">
    <!-- 页头 -->
    <view class="pb-2 pt-2">
      <view class="text-2xl font-extrabold text-[#1a1a1a]">声音合成</view>
      <view class="mt-1 text-sm text-[#8c9199]">选个音色，把文字读出来</view>
    </view>

    <!-- 合成卡片 -->
    <view class="mt-4 rounded-2xl bg-white p-4.5 shadow-sm">
      <view class="text-sm font-bold text-[#1a1a1a] mb-2.5">选择音色</view>

      <!-- 平台音色 -->
      <view class="text-xs text-[#8c9199] mb-2">平台音色</view>
      <scroll-view scroll-x class="w-full" :show-scrollbar="false">
        <view class="flex items-stretch gap-2.5 pb-1">
          <view
            v-for="p in platformVoices" :key="p.id"
            class="flex-shrink-0 rounded-xl border border-solid p-2.5 transition-all active:scale-95 cursor-pointer flex flex-col justify-between"
            style="width:305rpx;box-sizing:border-box !important;-webkit-box-sizing:border-box !important;-moz-box-sizing:border-box !important;"
            :class="activeVoiceId === p.id ? 'border-[#22D386] bg-[#22D386] text-white' : 'border-[#e4e6eb] bg-white text-[#1a1a1a]'"
            @click="setActiveVoice(p.id)"
          >
            <view class="flex items-center justify-between min-w-0" style="margin-bottom: 2px;">
              <view class="flex items-center gap-1.5 min-w-0">
                <image v-if="p.avatar" :src="p.avatar" class="w-7 h-7 rounded-full bg-[#f0f2f5] flex-shrink-0" mode="aspectFill" />
                <view v-else class="w-7 h-7 rounded-full bg-[#e8e9eb] flex items-center justify-center flex-shrink-0 text-xs text-[#8c9199]">🎙️</view>
                <view class="flex flex-col min-w-0">
                  <view class="flex items-center gap-0.5 min-w-0">
                    <text class="text-[12.5px] font-extrabold truncate" style="max-width: 90rpx;">{{ p.name }}</text>
                    <text class="text-[10px] flex-shrink-0" v-if="p.emoji">{{ p.emoji }}</text>
                  </view>
                  <view class="flex items-center gap-1 text-[9px] mt-0.5" :class="activeVoiceId === p.id ? 'text-white/70' : 'text-[#8c9199]'">
                    <text v-if="p.languageFlag" class="flex-shrink-0">{{ p.languageFlag }}</text>
                    <text v-if="p.gender" class="truncate">{{ p.gender }}</text>
                  </view>
                </view>
              </view>
              <view class="vvp-btn-wrapper" @click.stop="togglePreview(p.id, $event)">
                <view class="vvp" :class="{ playing: previewId === p.id }">
                  <view></view><view></view><view></view><view></view><view></view>
                </view>
              </view>
            </view>
            <text class="text-[10.5px] mt-1 truncate" :class="activeVoiceId === p.id ? 'text-white/80' : 'text-[#8c9199]'">{{ p.desc }}</text>
          </view>
        </view>
      </scroll-view>

      <!-- 我的音色 -->
      <view class="flex items-center justify-between mt-4 mb-2">
        <text class="text-xs text-[#8c9199]">我的音色</text>
        <text class="text-xs text-[#22D386] font-semibold active:opacity-70 cursor-pointer" @click="goMyVoices">我的声音 ›</text>
      </view>
      <scroll-view scroll-x class="w-full" :show-scrollbar="false">
        <view class="flex items-stretch gap-2.5 pb-1">
          <view
            v-for="v in myVoices" :key="v.id"
            class="flex-shrink-0 rounded-xl border border-solid p-2.5 transition-all active:scale-95 cursor-pointer flex flex-col justify-between"
            style="width:305rpx;box-sizing:border-box !important;-webkit-box-sizing:border-box !important;-moz-box-sizing:border-box !important;"
            :class="activeVoiceId === v.id ? 'border-[#22D386] bg-[#22D386] text-white' : 'border-[#e4e6eb] bg-white text-[#1a1a1a]'"
            @click="setActiveVoice(v.id)"
          >
            <view class="flex items-center justify-between min-w-0" style="margin-bottom: 2px;">
              <view class="flex items-center gap-1.5 min-w-0">
                <view class="w-7 h-7 rounded-full bg-[#22D386]/10 flex items-center justify-center flex-shrink-0 text-xs text-[#22D386]" :class="activeVoiceId === v.id ? 'bg-white/20 text-white' : ''">👤</view>
                <view class="flex flex-col min-w-0">
                  <text class="text-[12.5px] font-extrabold truncate" style="max-width: 110rpx;">{{ v.name }}</text>
                  <text class="text-[9px] mt-0.5" :class="activeVoiceId === v.id ? 'text-white/70' : 'text-[#8c9199]'">复刻音色</text>
                </view>
              </view>
              <view class="vvp-btn-wrapper" @click.stop="togglePreview(v.id, $event)">
                <view class="vvp" :class="{ playing: previewId === v.id }">
                  <view></view><view></view><view></view><view></view><view></view>
                </view>
              </view>
            </view>
            <text class="text-[10.5px] mt-1 truncate" :class="activeVoiceId === v.id ? 'text-white/80' : 'text-[#8c9199]'">我的复刻音色</text>
          </view>
        </view>
      </scroll-view>

      <!-- 语音指令输入（控制语气情感，仅平台音色支持） -->
      <view v-if="isPlatformVoice" class="mt-4 flex items-center gap-2.5 rounded-xl bg-[#f7f8fa] px-3.5 py-2.5 border border-solid border-transparent">
        <text class="text-xs text-[#8c9199] font-bold flex-shrink-0">语音指令</text>
        <input
          v-model="promptText"
          placeholder="用轻声细语的暧昧语气（可选）"
          placeholder-class="text-[#b2b8c2]"
          class="flex-1 text-[13.5px] text-[#1a1a1a] bg-transparent outline-none"
        />
      </view>

      <!-- 语速调节（speech_rate: [-50,100]，100=2.0倍速，-50=0.5倍速） -->
      <view class="mt-4 flex items-center gap-3 rounded-xl bg-[#f7f8fa] px-3.5 py-3">
        <text class="text-xs text-[#8c9199] font-bold flex-shrink-0">语速</text>
        <slider
          class="flex-1"
          min="-50"
          max="100"
          :value="speechRate"
          step="1"
          activeColor="#22D386"
          backgroundColor="#e4e6eb"
          block-size="20"
          @change="onRateChange"
          @changing="onRateChange"
        />
        <text class="text-xs text-[#22D386] font-bold flex-shrink-0 w-12 text-right">{{ speedLabel }}</text>
      </view>

      <!-- 文本输入 -->
      <view class="mt-3.5 rounded-xl bg-[#f7f8fa] p-3">
        <textarea
          v-model="text"
          placeholder="输入要合成的主体正文文字…"
          placeholder-class="text-[#b2b8c2]"
          :maxlength="500"
          class="block w-full text-[14.5px] leading-relaxed text-[#1a1a1a] outline-none"
          style="height:120rpx;min-height:120rpx;box-sizing:border-box;"
        />
      </view>
      <view class="flex items-center justify-between mt-2 text-[10px]">
        <text v-if="isPlatformVoice" class="text-[#22D386] font-semibold">支持将正文与指令分离控制</text>
        <text v-else class="text-[#8c9199] font-semibold">当前选中的音色暂不支持语气指令</text>
        <text class="text-[#b2b8c2]">{{ text.length }}/500</text>
      </view>
    </view>

    <!-- 语气指令示例文本（仅平台音色支持） -->
    <view v-if="isPlatformVoice" class="mt-4">
      <view class="text-xs text-[#8c9199] mb-2 font-bold">语音指令</view>
      <scroll-view scroll-x class="w-full" :show-scrollbar="false">
        <view class="flex items-center gap-2.5 pb-1">
          <view
            v-for="item in promptTemplates" :key="item.label"
            class="flex-shrink-0 px-3 py-2 rounded-xl border border-solid border-[#e4e6eb] bg-white text-xs text-[#5c6066] font-semibold transition-all active:scale-95 cursor-pointer"
            @click="useTemplate(item.text, item.prompt)"
          >
            {{ item.label }}
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 合成按钮 -->
    <view class="mt-5 text-center">
      <button
        class="w-full h-13 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#22D386] text-white text-base font-bold shadow-md transition-all active:scale-98 border-none"
        @click="requireLogin(() => doSynth())"
      >
        <text>✦ 开始合成</text>
      </button>
    </view>


    <!-- 历史 -->
    <view class="mt-6">
      <view class="text-base font-extrabold text-[#1a1a1a] mb-3.5">历史生成</view>
      <view v-if="synthHistory.length" class="flex flex-col gap-3 pb-8">
        <view
          v-for="(h, i) in synthHistory" :key="h.id"
          class="rounded-xl p-3.5 border border-solid transition-all duration-200"
          :class="playingIdx === i ? 'border-[#22D386] bg-[#f4fcf7]' : 'border-[#f0f2f5] bg-white'"
        >
          <!-- 卡片头部：音色类型 & 分享控制 -->
          <view class="flex items-center justify-between mb-3">
            <view class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#f2f3f5] text-[11px] text-[#5c6066] font-bold">
              <text class="truncate" style="max-width: 220rpx;">{{ h.voiceName }}</text>
            </view>
            <view class="flex items-center gap-2">
              <text class="text-[11px] text-[#a0a5ad] active:text-[#22D386] transition-all cursor-pointer font-semibold" @click.stop="copyLink(h.audioUrl)">复制链接</text>
              <text class="text-[11px] text-[#e4e6eb] font-normal">|</text>
              <button
                open-type="share"
                :data-url="h.audioUrl"
                :data-text="h.text"
                :data-voicename="h.voiceName"
                @click.stop
                class="share-btn-text font-semibold"
              >
                分享
              </button>
              <text class="text-[11px] text-[#e4e6eb] font-normal">|</text>
              <text class="text-[11px] text-[#a0a5ad] active:text-[#f5222d] transition-all cursor-pointer font-semibold" @click.stop="delHist(i, $event)">删除</text>
            </view>
          </view>

          <!-- 合成文本段落 -->
          <view class="pl-2.5 border-0 border-l-[3px] border-solid border-[#22D386] text-[13.5px] text-[#2d3033] leading-relaxed line-clamp-3 mb-3">
            {{ h.text }}
          </view>

          <!-- 卡片底部：时间 & 复用胶囊 & 播放控制 -->
          <view class="flex items-center justify-between pt-1">
            <view class="flex items-center gap-1 text-[10px] text-[#a0a5ad]">
              <text>{{ h.time }}</text>
            </view>
            <view class="flex items-center gap-2.5">
              <!-- 复用：绿色描边幽灵胶囊，按压填充品牌绿反白 -->
              <view
                class="inline-flex items-center px-3 py-1 rounded-full bg-[#22D386] text-white text-[12px] font-bold transition-all active:scale-95 active:opacity-80 cursor-pointer select-none"
                @click.stop="reuseHistory(h, $event)"
              >
                <text class="inline-block">复用</text>
              </view>
              <!-- 扁平播放波形圆形按钮 -->
              <view class="hplay-circle" :class="{ playing: playingIdx === i }" @click.stop="togglePlay(i, $event)">
                <view v-if="playingIdx !== i" class="play-triangle"></view>
                <view v-else class="hplay-waves">
                  <view></view><view></view><view></view><view></view>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view v-else class="py-12 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#e4e6eb] bg-white">
        <view class="h-12 w-12 rounded-full bg-[#f4f5f7] flex items-center justify-center text-lg mb-2">🎙️</view>
        <view class="text-xs text-[#b2b8c2] font-semibold">暂无合成记录，在上面输入文字合成一条吧</view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.vvp-btn-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-right: -8px;
  margin-top: -10px;
  margin-bottom: -10px;
  background: transparent;
  flex-shrink: 0;
  box-sizing: border-box;
}
.share-btn-text {
  display: inline-block;
  padding: 0;
  margin: 0;
  background: transparent;
  border: none;
  font-size: 11px;
  color: #a0a5ad;
  line-height: 1;
  cursor: pointer;
  box-shadow: none;
}
.share-btn-text::after {
  border: none;
}
.share-btn-text:active {
  color: #22D386;
}
.vvp { width:30px;height:24px;border-radius:12px;border:1px solid #e4e6eb;background:#fff;display:flex;align-items:center;justify-content:center;gap:2px;flex-shrink:0; }
.vvp view { width:2.5px;flex-shrink:0;background:#22D386;border-radius:2px;height:4px; }
.vvp view:nth-child(2){height:9px}.vvp view:nth-child(3){height:13px}.vvp view:nth-child(4){height:9px}
.vvp.playing { background:#22D386;border-color:#22D386 }
.vvp.playing view { background:#fff;animation:bars .85s ease-in-out infinite }
.vvp.playing view:nth-child(2){animation-delay:.12s}.vvp.playing view:nth-child(3){animation-delay:.24s}.vvp.playing view:nth-child(4){animation-delay:.12s}
.hplay-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #22D386;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  transition: all 0.2s;
  box-sizing: border-box;
}
.hplay-circle:active {
  transform: scale(0.92);
}
.hplay-circle.playing {
  background: #1cb572;
}
.play-triangle {
  width: 0;
  height: 0;
  border-top: 5px solid transparent;
  border-bottom: 5px solid transparent;
  border-left: 9px solid #ffffff;
  margin-left: 2px;
  flex-shrink: 0;
}
.hplay-waves {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 12px;
  width: 16px;
  flex-shrink: 0;
}
.hplay-waves view {
  width: 2px;
  background: #ffffff;
  border-radius: 1px;
  height: 3px;
  animation: hplay-bars 0.8s ease-in-out infinite;
}
.hplay-waves view:nth-child(1) { animation-delay: 0s; }
.hplay-waves view:nth-child(2) { animation-delay: 0.15s; }
.hplay-waves view:nth-child(3) { animation-delay: 0.3s; }
.hplay-waves view:nth-child(4) { animation-delay: 0.15s; }

@keyframes bars{0%,100%{height:6px}50%{height:16px}}
@keyframes hplay-bars {
  0%, 100% { height: 3px; }
  50% { height: 11px; }
}
</style>
