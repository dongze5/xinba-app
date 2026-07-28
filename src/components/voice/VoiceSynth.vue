<script lang="ts" setup>
import { ref, computed } from 'vue'
import { useVoiceStore } from '@/store/voice'
import { useWalletStore } from '@/store/wallet'
import { useRequireLogin } from '@/composables/useRequireLogin'
import { storeToRefs } from 'pinia'
import { onShow } from '@dcloudio/uni-app'

defineOptions({ name: 'VoiceSynthPage' })

const voiceStore = useVoiceStore()
const walletStore = useWalletStore()
const { myVoices, platformVoices, synthHistory, activeVoiceId } = storeToRefs(voiceStore)
const { points } = storeToRefs(walletStore)
const { requireLogin } = useRequireLogin()

const text = ref('')
const previewId = ref<number | string | null>(null)
const playingIdx = ref<number | null>(null)

function refreshVoice() {
  // 后端 voice 模块就绪后调用 voiceStore.refreshVoice()
}
onShow(() => refreshVoice())
defineExpose({ refreshVoice })

function setActiveVoice(id: number | string) {
  voiceStore.setActiveVoice(id)
}
function togglePreview(id: number | string, e: Event) {
  e.stopPropagation()
  previewId.value = previewId.value === id ? null : id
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
  if (activeVoiceId.value == null) {
    uni.showToast({ title: '请先选择音色', icon: 'none' })
    return
  }
  if (points.value < 50) {
    uni.showToast({ title: '积分不足，请先充值', icon: 'none' })
    walletStore.openRecharge()
    return
  }
  walletStore.deductPoints(50, '声音合成')
  const v = myVoices.value.find(x => x.id === activeVoiceId.value)
    || platformVoices.value.find(x => x.id === activeVoiceId.value)
  voiceStore.addSynthHistory({
    voiceId: activeVoiceId.value as number | string,
    voiceName: v ? v.name : '未知音色',
    text: t,
    time: nowStr(),
  })
  text.value = ''
  uni.showToast({ title: '已合成 · 扣 50 积分', icon: 'none' })
}
function nowStr() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `今天 ${p(d.getHours())}:${p(d.getMinutes())}`
}
function togglePlay(i: number, e: Event) {
  e.stopPropagation()
  playingIdx.value = playingIdx.value === i ? null : i
  // 真实播放需后端 synth 接口返回的 audioUrl
}
function delHist(i: number, e: Event) {
  e.stopPropagation()
  synthHistory.value.splice(i, 1)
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
            class="flex-shrink-0 rounded-xl border border-solid p-3 transition-all active:scale-95 cursor-pointer flex flex-col"
            style="width:297rpx;box-sizing:border-box !important;-webkit-box-sizing:border-box !important;-moz-box-sizing:border-box !important;"
            :class="activeVoiceId === p.id ? 'border-[#22D386] bg-[#22D386] text-white' : 'border-[#e4e6eb] bg-white text-[#1a1a1a]'"
            @click="setActiveVoice(p.id)"
          >
            <view class="flex items-center justify-between">
              <text class="text-[14px] font-bold truncate">{{ p.name }}</text>
              <view class="vvp" :class="{ playing: previewId === p.id }" @click.stop="togglePreview(p.id, $event)">
                <view></view><view></view><view></view><view></view><view></view>
              </view>
            </view>
            <text class="text-[11px] mt-1 truncate" :class="activeVoiceId === p.id ? 'text-white/80' : 'text-[#8c9199]'">{{ p.desc }}</text>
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
            class="flex-shrink-0 rounded-xl border border-solid p-3 transition-all active:scale-95 cursor-pointer flex flex-col"
            style="width:297rpx;box-sizing:border-box !important;-webkit-box-sizing:border-box !important;-moz-box-sizing:border-box !important;"
            :class="activeVoiceId === v.id ? 'border-[#22D386] bg-[#22D386] text-white' : 'border-[#e4e6eb] bg-white text-[#1a1a1a]'"
            @click="setActiveVoice(v.id)"
          >
            <view class="flex items-center justify-between">
              <text class="text-[14px] font-bold truncate">{{ v.name }}</text>
              <view class="vvp" :class="{ playing: previewId === v.id }" @click.stop="togglePreview(v.id, $event)">
                <view></view><view></view><view></view><view></view><view></view>
              </view>
            </view>
            <text class="text-[11px] mt-1 truncate" :class="activeVoiceId === v.id ? 'text-white/80' : 'text-[#8c9199]'">我的复刻</text>
          </view>
        </view>
      </scroll-view>

      <!-- 文本输入 -->
      <view class="mt-4 rounded-xl bg-[#f7f8fa] p-3">
        <textarea
          v-model="text"
          placeholder="输入想合成的文字…"
          placeholder-class="text-[#b2b8c2]"
          :maxlength="500"
          class="block w-full text-[15px] leading-relaxed text-[#1a1a1a] outline-none"
          style="height:120rpx;min-height:120rpx;box-sizing:border-box;"
        />
      </view>
      <view class="flex justify-end mt-2 text-[10px] text-[#b2b8c2]">
        <text>{{ text.length }}/500</text>
      </view>
    </view>

    <!-- 合成按钮 -->
    <view class="mt-5 text-center">
      <button
        class="w-full h-13 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#22D386] text-white text-base font-bold shadow-md transition-all active:scale-98 border-none"
        @click="requireLogin(() => doSynth())"
      >
        <text>✦ 开始合成 20 积分</text>
      </button>
    </view>

    <!-- 历史 -->
    <view class="mt-6">
      <view class="text-base font-extrabold text-[#1a1a1a] mb-3.5">历史生成的声音</view>
      <view v-if="synthHistory.length" class="flex flex-col gap-3 pb-8">
        <view
          v-for="(h, i) in synthHistory" :key="h.id"
          class="rounded-2xl bg-white p-3.5 shadow-sm"
          :class="playingIdx === i ? 'border border-[#22D386]' : ''"
        >
          <view class="flex items-center justify-between">
            <view class="flex items-center gap-2 min-w-0">
              <view class="hplay" :class="{ playing: playingIdx === i }" @click.stop="togglePlay(i, $event)">
                <text v-if="playingIdx !== i">▶</text><text v-else>❚❚</text>
              </view>
              <text class="text-[13px] font-semibold text-[#8c9199] truncate">{{ h.voiceName }}</text>
            </view>
            <text class="text-[11px] text-[#b2b8c2]" @click.stop="delHist(i, $event)">删除</text>
          </view>
          <text class="block mt-2 text-[14px] text-[#1a1a1a] leading-snug line-clamp-2">{{ h.text }}</text>
          <text class="block mt-2 text-[11px] text-[#b2b8c2]">{{ h.time }}</text>
        </view>
      </view>
      <view v-else class="py-16 flex flex-col items-center justify-center">
        <view class="h-16 w-16 rounded-full bg-[#eef1f5] flex items-center justify-center text-[#b2b8c2] mb-3.5">
          <view class="i-my-icons-voice text-3xl" />
        </view>
        <view class="text-xs text-[#b2b8c2] font-medium">还没有合成记录，去合成一条试试</view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.vvp { width:30px;height:24px;border-radius:12px;border:1px solid #e4e6eb;background:#fff;display:flex;align-items:center;justify-content:center;gap:2px;flex-shrink:0; }
.vvp view { width:2.5px;flex-shrink:0;background:#22D386;border-radius:2px;height:4px; }
.vvp view:nth-child(2){height:9px}.vvp view:nth-child(3){height:13px}.vvp view:nth-child(4){height:9px}
.vvp.playing { background:#22D386;border-color:#22D386 }
.vvp.playing view { background:#fff;animation:bars .85s ease-in-out infinite }
.vvp.playing view:nth-child(2){animation-delay:.12s}.vvp.playing view:nth-child(3){animation-delay:.24s}.vvp.playing view:nth-child(4){animation-delay:.12s}
.hplay{width:34px;height:34px;border-radius:50%;background:#22D386;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;flex-shrink:0}
.hplay.playing{background:#06a050}
@keyframes bars{0%,100%{height:6px}50%{height:16px}}
</style>
