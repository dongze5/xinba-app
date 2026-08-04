<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { onLoad, onShareAppMessage } from '@dcloudio/uni-app'
import { tabbarStore } from '@/tabbar/store'

definePage({
  style: {
    navigationBarTitleText: '欣享Ai',
  },
})

const audioUrl = ref('')
const text = ref('')
const voiceName = ref('')

const isPlaying = ref(false)
const duration = ref(0)
const currentTime = ref(0)

let audioCtx: any = null

onLoad((options: any) => {
  if (options.shareAudioUrl || options.audioUrl) {
    audioUrl.value = decodeURIComponent(options.shareAudioUrl || options.audioUrl || '')
  }
  if (options.shareText || options.text) {
    text.value = decodeURIComponent(options.shareText || options.text || '')
  }
  if (options.voiceName) {
    voiceName.value = decodeURIComponent(options.voiceName || '')
  }
})

onMounted(() => {
  initAudio()
})

onUnmounted(() => {
  stopAudio()
})

function initAudio() {
  if (!audioUrl.value) return
  stopAudio()
  audioCtx = uni.createInnerAudioContext()
  audioCtx.src = audioUrl.value

  audioCtx.onPlay(() => {
    isPlaying.value = true
  })
  audioCtx.onPause(() => {
    isPlaying.value = false
  })
  audioCtx.onStop(() => {
    isPlaying.value = false
  })
  audioCtx.onEnded(() => {
    isPlaying.value = false
  })
  audioCtx.onError((err: any) => {
    console.error('播放声音失败:', err)
    isPlaying.value = false
    uni.showToast({ title: '音频加载失败', icon: 'none' })
  })

  audioCtx.onTimeUpdate(() => {
    if (audioCtx) {
      currentTime.value = audioCtx.currentTime || 0
      duration.value = audioCtx.duration || 0
    }
  })
}

function togglePlay() {
  if (!audioCtx) {
    initAudio()
  }
  if (!audioCtx) return

  if (isPlaying.value) {
    audioCtx.pause()
  } else {
    audioCtx.play()
  }
}

function stopAudio() {
  if (audioCtx) {
    try {
      audioCtx.stop()
      audioCtx.destroy()
    } catch {}
    audioCtx = null
  }
  isPlaying.value = false
}

function copyText() {
  if (!text.value) return
  uni.setClipboardData({
    data: text.value,
    success: () => {
      uni.showToast({ title: '文本已复制', icon: 'success' })
    }
  })
}

function goSynth() {
  stopAudio()
  tabbarStore.setCurIdx(1) // 切换到语音合成 Tab (索引 1)
  uni.reLaunch({
    url: '/pages/index/index'
  })
}

// 支持当前页面再次分享
onShareAppMessage(() => {
  return {
    title: text.value ? `【AI语音收听】"${text.value.slice(0, 20)}..."` : '好友给你分享了一段超拟真的AI语音',
    path: `/pages/voice/share?shareAudioUrl=${encodeURIComponent(audioUrl.value)}&shareText=${encodeURIComponent(text.value)}&voiceName=${encodeURIComponent(voiceName.value)}`
  }
})
</script>

<template>
  <view class="w-full min-h-screen bg-[#f8f9fa] px-4 py-6 flex flex-col justify-between box-border max-w-full overflow-x-hidden">
    <!-- 顶部卡片区 -->
    <view class="w-full box-border max-w-full">
      <!-- 品牌 Header -->
      <view class="flex items-center justify-between mb-4 w-full box-border">
        <view class="flex items-center gap-2">
          <view class="w-8 h-8 rounded-full bg-[#22D386] flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
            欣
          </view>
          <text class="text-base font-extrabold text-[#1a1a1a]">欣叭 AI 语音</text>
        </view>
        <view v-if="voiceName" class="px-2.5 py-1 rounded-full bg-[#eafaf2] text-[#22D386] text-xs font-bold border border-solid border-[#baf2d8] truncate max-w-[200rpx]">
          音色：{{ voiceName }}
        </view>
      </view>

      <!-- 音频主展示卡片 -->
      <view class="w-full bg-white rounded-2xl p-4.5 border border-solid border-[#e8ecef] shadow-sm mb-5 box-border max-w-full">
        <!-- 文本内容 header -->
        <view class="text-xs text-[#8c9199] font-bold mb-2 flex items-center justify-between w-full box-border">
          <text>朗读内容：</text>
          <text class="text-[#22D386] active:opacity-80 transition-all cursor-pointer font-semibold" @click="copyText">复制文本</text>
        </view>
        <view class="text-base text-[#2c3e50] leading-relaxed font-normal mb-5 break-all w-full box-border">
          {{ text || '暂无朗读文本' }}
        </view>

        <!-- 播放器核心控制区：完美复用历史生成的波形播放按钮 -->
        <view class="bg-[#f4fcf7] rounded-xl p-3.5 border border-solid border-[#d5f5e5] flex items-center justify-between gap-3 w-full box-border">
          <view class="flex items-center gap-3 flex-1 min-w-0">
            <!-- 扁平播放波形圆形按钮（完全复用历史生成样式） -->
            <view class="hplay-circle" :class="{ playing: isPlaying }" @click="togglePlay">
              <view v-if="!isPlaying" class="play-triangle"></view>
              <view v-else class="hplay-waves">
                <view></view><view></view><view></view><view></view>
              </view>
            </view>
            <view class="flex flex-col justify-center min-w-0 flex-1">
              <view class="text-sm font-bold text-[#1a1a1a] truncate">
                {{ isPlaying ? '正在播放中...' : '点击播放收听声音' }}
              </view>
              <view class="text-xs text-[#8c9199] truncate">
                超拟真 AI 语音合成声音
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部行动转化区 (CTA) -->
    <view class="w-full pb-6 box-border max-w-full">
      <view class="bg-white rounded-2xl p-4 border border-solid border-[#e8ecef] text-center shadow-sm w-full box-border">
        <view class="text-sm font-extrabold text-[#1a1a1a] mb-1">
          你也想体验超拟真 AI 语音合成吗？
        </view>
        <view class="text-xs text-[#8c9199] mb-3.5">
          支持数十种媲美真人的高清音色，秒级生成
        </view>
        <button
          class="w-full h-12 rounded-xl bg-[#22D386] text-white text-base font-bold flex items-center justify-center gap-2 border-none active:scale-98 transition-all shadow-sm"
          @click="goSynth"
        >
          <text>🎙️ 我也要免费合成声音</text>
        </button>
      </view>
    </view>
  </view>
</template>

<style scoped>
/* 历史生成完全一致的扁平播放按钮与音波样式 */
.hplay-circle {
  width: 40px;
  height: 40px;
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
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
  border-left: 11px solid #ffffff;
  margin-left: 3px;
  flex-shrink: 0;
}
.hplay-waves {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2.5px;
  height: 16px;
  width: 20px;
  flex-shrink: 0;
}
.hplay-waves view {
  width: 2.5px;
  background: #ffffff;
  border-radius: 2px;
  height: 6px;
  animation: waveBar 0.85s ease-in-out infinite;
}
.hplay-waves view:nth-child(1) { height: 8px; animation-delay: 0s; }
.hplay-waves view:nth-child(2) { height: 14px; animation-delay: 0.15s; }
.hplay-waves view:nth-child(3) { height: 16px; animation-delay: 0.3s; }
.hplay-waves view:nth-child(4) { height: 10px; animation-delay: 0.15s; }

@keyframes waveBar {
  0%, 100% { transform: scaleY(0.4); }
  50% { transform: scaleY(1); }
}
</style>
