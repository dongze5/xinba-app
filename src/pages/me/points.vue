<script lang="ts" setup>
import { ref } from 'vue'
import { useWalletStore } from '@/store/wallet'
import { useTokenStore } from '@/store/token'
import { storeToRefs } from 'pinia'
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app'
import RechargePopup from '@/components/RechargePopup.vue'
import { getPointsLedger } from '@/api/points'
import type { IPointsLedgerItem } from '@/api/points'

defineOptions({
  name: 'PointsPage',
})

definePage({
  style: {
    navigationBarTitleText: '我的积分',
    enablePullDownRefresh: true,
  },
})

const walletStore = useWalletStore()
const tokenStore = useTokenStore()
const { points } = storeToRefs(walletStore)

// 积分明细（后端流水，按时间倒序）
const ledgerList = ref<IPointsLedgerItem[]>([])

// 分页状态
const pageNum = ref(1)
const pageSize = ref(10)
const total = ref(0)
const loading = ref(false)
const isFinished = ref(false)

const loadLedger = async (isRefresh = false) => {
  if (loading.value) return
  if (isRefresh) {
    pageNum.value = 1
    isFinished.value = false
  }
  loading.value = true
  try {
    const res: any = await getPointsLedger({ pageNum: pageNum.value, pageSize: pageSize.value })
    const list: IPointsLedgerItem[] = Array.isArray(res) ? res : (res?.rows || res?.data?.rows || [])
    const totalCount: number = Array.isArray(res) ? list.length : (res?.total ?? res?.data?.total ?? list.length)
    total.value = totalCount

    if (isRefresh) {
      ledgerList.value = list
    } else {
      ledgerList.value = [...ledgerList.value, ...list]
    }

    if (ledgerList.value.length >= totalCount || list.length < pageSize.value) {
      isFinished.value = true
    }
  }
  catch (e) {
    console.error('获取积分明细失败', e)
  }
  finally {
    loading.value = false
    if (isRefresh) {
      uni.stopPullDownRefresh()
    }
  }
}

// 下拉刷新
onPullDownRefresh(() => {
  if (tokenStore.hasLogin) {
    walletStore.refreshBalance()
    loadLedger(true)
  } else {
    uni.stopPullDownRefresh()
  }
})

// 触底加载更多
onReachBottom(() => {
  if (loading.value || isFinished.value) return
  pageNum.value++
  loadLedger(false)
})

// 页面显示时同步后端积分余额与明细
onShow(() => {
  if (tokenStore.hasLogin) {
    walletStore.refreshBalance()
    loadLedger(true)
  }
})

// 格式化积分
const fmt = (num: number) => num.toLocaleString('en-US')

// 格式化时间：后端 java.util.Date 可能序列化为时间戳数字或字符串，需兼容
const fmtTime = (time?: number | string) => {
  if (!time)
    return ''
  // iOS JavaScriptCore 解析日期要求 ISO 格式（空格替换为 T）
  const raw = typeof time === 'string' ? time.replace(' ', 'T') : time
  const d = new Date(raw)
  if (Number.isNaN(d.getTime()))
    return String(time)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9] px-4 py-4 pb-12">
    <!-- 积分钱包卡片 (高保真纯色扁平) -->
    <view class="rounded-2xl bg-[#22D386] p-5 text-white shadow-sm">
      <view class="flex justify-between items-center">
        <span class="text-sm opacity-90">我的积分</span>
        <button
          class="h-7 bg-white/20 text-white rounded-[16px] px-3.5 text-xs font-bold active:bg-white/30 flex items-center justify-center m-0"
          @click="walletStore.openRecharge()"
        >
          充值
        </button>
      </view>
      <view class="mt-3.5 text-[38px] font-extrabold flex items-baseline tracking-wide">
        {{ fmt(points) }}
        <span class="text-sm font-semibold ml-1 opacity-90">积分</span>
      </view>
      <view class="mt-2 text-xs opacity-85 leading-normal">
        生图 10 积分 / 张 · 可用于智能生图、智能翻译等创作
      </view>
    </view>

    <!-- 积分明细标题 -->
    <view class="text-sm font-bold text-[#8c9199] px-1 py-4">积分明细</view>

    <!-- 空明细状态 -->
    <view v-if="!ledgerList.length && !loading" class="flex flex-col items-center justify-center py-16 text-center">
      <view class="h-22 w-22 flex items-center justify-center rounded-[28px] bg-green-50 text-[#22D386] mb-5">
        <view class="i-carbon-flow-connection inline-block text-[#22D386] text-4xl" />
      </view>
      <view class="text-base font-bold text-[#1a1a1a] mb-1">还没有积分变动</view>
      <view class="text-xs text-[#8c9199] mb-4 max-w-[200px]">生图或充值后，记录会显示在这里</view>
      <button
        class="h-9 px-6 rounded-2xl bg-[#22D386] text-white text-xs font-bold shadow-sm active:scale-95 flex items-center justify-center"
        @click="walletStore.openRecharge()"
      >
        去充值
      </button>
    </view>

    <!-- 明细流水列表 -->
    <view v-else class="flex flex-col gap-3">
      <view
        v-for="item in ledgerList"
        :key="item.ledgerId"
        class="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm"
      >
        <view
          class="h-11 w-11 flex items-center justify-center rounded-2xl text-white text-[16px] font-bold"
          :class="item.type === 'recharge' ? 'bg-[#22D386]' : 'bg-[#FF8A3D]'"
        >
          {{ item.type === 'recharge' ? '¥' : '✦' }}
        </view>
        <view class="flex-1 min-w-0">
          <view class="text-sm font-bold text-[#1a1a1a]">{{ item.title }}</view>
          <view class="mt-1 text-xs text-[#8c9199]">{{ fmtTime(item.createTime) }}</view>
        </view>
        <view
          class="text-sm font-extrabold"
          :class="item.type === 'recharge' ? 'text-[#22D386]' : 'text-[#FF8A3D]'"
        >
          {{ item.points >= 0 ? '+' : '' }}{{ item.points }}
        </view>
      </view>

      <!-- 分页加载提示 -->
      <view v-if="ledgerList.length" class="text-center py-4 text-xs text-[#8c9199]">
        <text v-if="loading">加载中...</text>
        <text v-else-if="isFinished">已加载全部积分明细</text>
      </view>
    </view>

    <!-- 引入的全局充值弹窗 -->
    <RechargePopup />
  </view>
</template>

<style scoped>
</style>
