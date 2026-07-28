<script lang="ts" setup>
import { ref } from 'vue'
import { useVoiceStore } from '@/store/voice'
import { storeToRefs } from 'pinia'
import { onShow } from '@dcloudio/uni-app'

defineOptions({ name: 'VoiceListPage' })
definePage({ style: { navigationBarTitleText: '我的声音' } })

const voiceStore = useVoiceStore()
const { myVoices } = storeToRefs(voiceStore)

const playingId = ref<number | string | null>(null)
const curManage = ref<number | string | null>(null)
const showSheet = ref(false)

onShow(() => {
  // 后端就绪可在此 voiceStore.refreshMyVoices()
})

function goBack() {
  uni.navigateBack()
}
function goRecord() {
  uni.navigateTo({ url: '/pages/voice/record' })
}
function togglePlay(id: number | string, e: Event) {
  e.stopPropagation()
  playingId.value = playingId.value === id ? null : id
}
function openManage(id: number | string, e: Event) {
  e.stopPropagation()
  curManage.value = id
  showSheet.value = true
}
function closeSheet() {
  showSheet.value = false
}
function setDefault() {
  if (curManage.value != null) voiceStore.setDefaultVoice(curManage.value)
  closeSheet()
}
function rename() {
  const id = curManage.value
  if (id == null) return
  const v = myVoices.value.find(x => x.id === id)
  uni.showModal({
    title: '重命名音色',
    editable: true,
    content: v?.name || '',
    placeholderText: '输入新名称',
    success: (r) => {
      if (r.confirm && r.content) voiceStore.renameVoice(id, r.content.trim())
    },
  })
  closeSheet()
}
function del() {
  if (curManage.value != null) voiceStore.deleteMyVoice(curManage.value)
  closeSheet()
}
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9]">
    <view class="px-4">
      <!-- 录制入口 -->
      <view class="mt-3 rounded-2xl bg-[#22D386] p-4 flex items-center gap-3 active:scale-98 cursor-pointer" @click="goRecord">
        <view class="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
          <view class="i-my-icons-voice text-white text-xl" />
        </view>
        <view class="flex-1">
          <view class="text-white text-[15px] font-bold">录制新声音</view>
          <view class="text-white/80 text-[11px] mt-0.5">约 10–30 秒，让 AI 学你的声音</view>
        </view>
        <view class="text-white text-xl">›</view>
      </view>

      <!-- 我的声音 -->
      <view class="text-base font-extrabold text-[#1a1a1a] mt-6 mb-3">我的声音</view>

      <view v-if="myVoices.length" class="flex flex-col gap-3 pb-10">
        <view
          v-for="v in myVoices" :key="v.id"
          class="rounded-2xl bg-white p-4 shadow-sm flex items-center justify-between"
        >
          <view class="flex items-center gap-3 min-w-0">
            <view class="hplay" :class="{ playing: playingId === v.id }" @click.stop="togglePlay(v.id, $event)">
              <text v-if="playingId !== v.id">▶</text><text v-else>❚❚</text>
            </view>
            <view class="min-w-0">
              <text class="text-[15px] font-semibold text-[#1a1a1a] truncate block">{{ v.name }}</text>
              <text class="text-[11px] text-[#8c9199] mt-0.5 block">我的复刻</text>
            </view>
          </view>
          <view class="text-xl text-[#b2b8c2] px-2" @click.stop="openManage(v.id, $event)">⋯</view>
        </view>
      </view>

      <view v-else class="py-16 flex flex-col items-center justify-center">
        <view class="h-16 w-16 rounded-full bg-[#eef1f5] flex items-center justify-center text-[#b2b8c2] mb-3.5">
          <view class="i-my-icons-voice text-3xl" />
        </view>
        <view class="text-xs text-[#b2b8c2] font-medium">还没有复刻音色，点上面录制一个吧</view>
      </view>
    </view>

    <!-- 管理弹层 -->
    <view v-if="showSheet" class="fixed inset-0 z-50" @click="closeSheet">
      <view class="absolute inset-0 bg-black/40" />
      <view class="absolute left-0 right-0 bottom-0 bg-white rounded-t-2xl p-2 pb-8" @click.stop>
        <view class="w-10 h-1 bg-[#e4e6eb] rounded-full mx-auto my-2" />
        <button class="w-full text-left px-4 py-3.5 text-[15px] text-[#1a1a1a] border-b border-[#f0f0f0]" @click="rename">重命名</button>
        <button class="w-full text-left px-4 py-3.5 text-[15px] text-[#fa5151]" @click="del">删除</button>
        <button class="w-full text-left px-4 py-3.5 text-[15px] text-[#8c9199] text-center" @click="closeSheet">取消</button>
      </view>
    </view>
  </view>
</template>

<style scoped>
.hplay{width:38px;height:38px;border-radius:50%;background:#22D386;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;flex-shrink:0}
.hplay.playing{background:#06a050}
</style>
