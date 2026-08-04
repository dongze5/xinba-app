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
    <!-- 主视觉区（标题由系统原生导航栏 definePage 显示"我的声音"） -->
    <view class="pt-[40px] px-[24px] pb-[32px] text-center">
      <view class="text-[28px] font-medium text-[#2C2C2A] tracking-[-0.5px] leading-[1.25] mb-[10px]">声音收藏夹</view>
      <view class="text-[13px] text-[#888780] mb-[28px] leading-[1.6]">你复刻的每一个音色，都安静地保存在这里</view>
      <view class="inline-flex items-center gap-[8px] px-[30px] py-[13px] rounded-[100px] bg-[#22D386] text-white text-[14px] font-medium shadow-[0_6px_16px_rgba(34,211,134,0.25)] active:bg-[#1AB87A] cursor-pointer" @click="goRecord">
        <view class="i-my-icons-voice text-[16px]" />
        <text>录制新声音</text>
      </view>
    </view>

    <!-- 分区标签 -->
    <view class="flex items-center gap-[8px] px-[24px] pt-[4px]">
      <view class="w-[3px] h-[14px] bg-[#22D386] rounded-[2px]" />
      <text class="text-[13px] font-medium text-[#5F5E5A] tracking-[1px]">我的音色</text>
      <text v-if="myVoices.length" class="text-[11px] text-white bg-[#22D386] min-w-[18px] h-[18px] leading-[18px] text-center rounded-[9px] px-[5px]">{{ myVoices.length }}</text>
    </view>

    <!-- 音色列表 -->
    <view v-if="myVoices.length" class="px-[8px]">
      <view
        v-for="v in myVoices" :key="v.id"
        class="flex items-center px-[16px] py-[16px] border-b-[0.5px] border-[#F1EFE8] cursor-pointer active:bg-[#FAFAF9] last:border-b-0"
        @click="togglePlay(v.id, $event)"
      >
        <view class="w-[40px] h-[40px] rounded-full flex items-center justify-center flex-shrink-0 mr-[14px]" :class="playingId === v.id ? 'bg-[#22D386]' : 'border-[1.5px] border-[#D3D1C7]'">
          <text v-if="playingId !== v.id" class="text-[11px] text-[#5F5E5A] ml-[2px]">▶</text>
          <text v-else class="text-[11px] text-white">❚❚</text>
        </view>
        <view class="flex-1 min-w-0">
          <view class="flex items-center mb-[4px]">
            <text class="text-[15px] font-medium text-[#2C2C2A] max-w-[180px] overflow-hidden text-ellipsis whitespace-nowrap">{{ v.name }}</text>
            <text v-if="v.def" class="text-[10px] px-[7px] py-[1px] rounded-full ml-[8px] flex-shrink-0 bg-[#FAEEDA] text-[#854F0B]">默认</text>
            <text v-else-if="v.status === '1'" class="text-[10px] px-[7px] py-[1px] rounded-full ml-[8px] flex-shrink-0 bg-[#E6F1FB] text-[#185FA5]">训练中</text>
          </view>
          <view class="text-[11px] text-[#888780] leading-[1.5]">
            {{ v.def ? '已设为默认 · 可用于合成' : (v.status === '1' ? 'AI 正在学习你的声音特征…' : '已训练 · 可用于合成') }}
          </view>
        </view>
        <view class="text-[#D3D1C7] text-[20px] px-[4px] py-[8px] pl-[12px] cursor-pointer flex-shrink-0" @click.stop="openManage(v.id, $event)">⋯</view>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-else class="flex flex-col items-center text-center py-[48px] px-[40px] rounded-[16px] border border-dashed border-[#e4e6eb] bg-white my-[24px] mx-[8px]">
      <view class="h-12 w-12 rounded-full bg-[#f4f5f7] flex items-center justify-center text-lg mb-2">🎙️</view>
      <view class="text-[12px] font-semibold text-[#b2b8c2] mb-[4px]">还没有复刻音色</view>
      <view class="text-[11px] text-[#b2b8c2] leading-[1.7] max-w-[220px] whitespace-pre-line">录制一段 10–30 秒的语音，\n就能拥有一个专属的 AI 音色</view>
    </view>

    <!-- 管理弹层 -->
    <view v-if="showSheet" class="fixed inset-0 z-50 bg-black/40 flex items-end" @click="closeSheet">
      <view class="w-full bg-white rounded-t-[20px] pt-[8px] px-[8px] pb-[24px]" @click.stop>
        <view class="w-[40px] h-[4px] bg-[#E4E6EB] rounded-[2px] mx-auto mt-[8px] mb-[4px]" />
        <button class="w-full text-center py-[16px] px-[16px] text-[15px] text-[#2C2C2A] bg-transparent border-0 cursor-pointer border-b-[0.5px] border-[#F0F0F0]" @click="rename">重命名</button>
        <button class="w-full text-center py-[16px] px-[16px] text-[15px] text-[#FA5151] bg-transparent border-0 cursor-pointer border-b-[0.5px] border-[#F0F0F0]" @click="del">删除</button>
        <button class="w-full text-center py-[16px] px-[16px] text-[15px] text-[#8C9199] bg-transparent border-0 cursor-pointer border-b-0" @click="closeSheet">取消</button>
      </view>
    </view>
  </view>
</template>

<style scoped>
</style>
