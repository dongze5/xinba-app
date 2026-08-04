<script lang="ts" setup>
import { ref, computed } from 'vue'
import { useVoiceStore } from '@/store/voice'
import { getCloneStatus } from '@/api/voice'
import { getEnvBaseUrl } from '@/utils'
import { onShow, onUnload } from '@dcloudio/uni-app'

defineOptions({ name: 'VoiceRecordPage' })
definePage({ style: { navigationBarTitleText: '录制声音' } })

const voiceStore = useVoiceStore()
const recorderManager = uni.getRecorderManager()

const recording = ref(false)
const sec = ref(0)
const training = ref(false)
const showName = ref(false)
const name = ref('')

let timer: ReturnType<typeof setInterval> | null = null
let tempFilePath = ''

recorderManager.onStop((res) => {
  if (sec.value < 10) {
    uni.showToast({ title: '录音太短，请重新录制（至少 10 秒）', icon: 'none' })
    return // 时长不足，不上传、不弹命名层
  }
  if (sec.value > 30) {
    uni.showToast({ title: '录音过长，请重新录制（10–30 秒）', icon: 'none' })
    return // 时长超限，不上传、不弹命名层
  }
  tempFilePath = res.tempFilePath
  // 录音完成 → 弹出命名层，确认后再上传训练
  showName.value = true
})
recorderManager.onError(() => {
  uni.showToast({ title: '录音失败，请重试', icon: 'none' })
  recording.value = false
})

const formatSec = computed(() => {
  const m = Math.floor(sec.value / 60)
  const s = sec.value % 60
  return `${m}:${String(s).padStart(2, '0')}`
})

function goBack() {
  if (recording.value) {
    recorderManager.stop()
    return
  }
  uni.navigateBack()
}
function startRec() {
  recorderManager.start({ duration: 600000, format: 'mp3' })
  recording.value = true
  sec.value = 0
  timer = setInterval(() => { sec.value++ }, 1000)
}
function stopRec() {
  recorderManager.stop()
  recording.value = false
  if (timer) { clearInterval(timer); timer = null }
}

/** 上传录音到后端 /voice/clone（uni.uploadFile 已通过全局拦截器自动附带登录态） */
function uploadClone(nm: string, filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: getEnvBaseUrl() + '/voice/clone',
      filePath,
      name: 'audio',
      formData: { name: nm },
      success: (res) => {
        try {
          const parsed = JSON.parse(res.data)
          if (parsed.code === 200 && parsed.data != null) {
            resolve(parsed.data as number)
          } else {
            reject(new Error(parsed.msg || '上传失败'))
          }
        } catch {
          reject(new Error('解析响应失败'))
        }
      },
      fail: (err) => reject(new Error(err.errMsg || '网络错误')),
    })
  })
}

/** 轮询训练状态，直到成功(2)/失败(3)或超时 */
async function pollStatus(taskId: number) {
  for (let i = 0; i < 60; i++) {
    const st = await getCloneStatus(taskId)
    const s = String(st.status)
    if (s === '2') return
    if (s === '3') throw new Error('复刻训练失败')
    await new Promise((r) => setTimeout(r, 3000))
  }
  throw new Error('复刻训练超时')
}

function confirmName() {
  const nm = name.value.trim() || '我的声音'
  training.value = true
  uploadClone(nm, tempFilePath)
    .then((taskId) => pollStatus(taskId))
    .then(() => {
      uni.showToast({ title: '音色已生成', icon: 'success' })
      setTimeout(() => uni.navigateBack(), 600)
    })
    .catch((e: any) => {
      uni.showToast({ title: e?.msg || e?.message || '训练失败，请重试', icon: 'none' })
      training.value = false
      showName.value = false
    })
}
function cancelName() {
  showName.value = false
  uni.navigateBack()
}

onUnload(() => {
  if (timer) { clearInterval(timer); timer = null }
})
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9]">
    <!-- 录制中 -->
    <view v-if="!training" class="flex flex-col items-center justify-center" style="height: calc(100vh - 200px)">
      <view
        class="w-44 h-44 rounded-full flex items-center justify-center transition-all"
        :class="recording ? 'bg-[#fa5151] scale-105' : 'bg-[#22D386] active:scale-95'"
        @click="recording ? stopRec() : startRec()"
      >
        <view class="i-my-icons-voice text-white text-6xl" />
      </view>
      <text class="mt-6 text-[15px]" :class="recording ? 'text-[#fa5151] font-bold' : 'text-[#1a1a1a]'">{{ recording ? '录音中…点击停止' : '点击开始录制' }}</text>
      <text class="mt-2 text-[12px] text-[#8c9199]">{{ formatSec }}</text>
    </view>

    <!-- 训练中 -->
    <view v-else class="flex flex-col items-center justify-center" style="height: calc(100vh - 200px)">
      <view class="w-16 h-16 border-4 border-[#e4e6eb] border-t-[#22D386] rounded-full animate-spin" />
      <text class="mt-5 text-[15px] text-[#1a1a1a]">正在生成你的专属音色…</text>
    </view>

    <!-- 命名弹层 -->
    <view v-if="showName" class="fixed inset-0 z-50" @click="cancelName">
      <view class="absolute inset-0 bg-black/40" />
      <view class="absolute left-0 right-0 bottom-0 bg-white rounded-t-2xl p-4 pb-8 flex flex-col justify-center" @click.stop>
        <view class="w-10 h-1 bg-[#e4e6eb] rounded-full mx-auto mb-4" />
        <view class="text-[15px] font-bold text-[#1a1a1a] text-center mb-4">为这个新声音取个名字</view>
        <input
          v-model="name"
          placeholder="例如：我的声音 / 旅行 vlog 配音"
          class="w-full border border-[#e4e6eb] rounded-xl px-3 py-3 text-[15px] text-[#1a1a1a] outline-none"
          maxlength="20"
        />
        <button class="w-full h-12 mt-4 rounded-2xl bg-[#22D386] text-white text-[15px] font-bold" @click="confirmName">开始训练</button>
        <button class="w-full h-12 mt-2 text-[15px] text-[#8c9199]" @click="cancelName">取消</button>
      </view>
    </view>
  </view>
</template>
