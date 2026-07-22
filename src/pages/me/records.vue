<script lang="ts" setup>
import { ref, watch } from 'vue'
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app'
import { getRechargeRecords, repayPointsOrder } from '@/api/points'
import type { IRechargeRecord } from '@/api/points'
import { getWxCode } from '@/api/login'
import { useWalletStore } from '@/store/wallet'
import { usePointsPay } from '@/hooks/usePointsPay'

defineOptions({
  name: 'RecordsPage',
})

definePage({
  style: {
    navigationBarTitleText: '充值记录',
    enablePullDownRefresh: true,
  },
})

const walletStore = useWalletStore()
const { paying, invokePay } = usePointsPay()

const records = ref<IRechargeRecord[]>([])
/** 当前正在支付的订单号，仅禁用对应按钮，不影响列表其他按钮 */
const repayingOrderNo = ref<string | null>(null)

// 分页状态
const pageNum = ref(1)
const pageSize = ref(10)
const total = ref(0)
const loading = ref(false)
const isFinished = ref(false)

// 支付流程结束（成功/超时/失败）后清除按钮状态
watch(paying, (val) => {
  if (!val)
    repayingOrderNo.value = null
})

// 金额分转元
const fmtAmount = (fen: number) => (fen / 100).toFixed(2)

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

// 展示时间：已发货用支付时间，其余用创建时间
const showTime = (item: IRechargeRecord) => fmtTime(item.status === '4' ? item.payTime : item.createTime)

// 订单状态（与微信虚拟支付状态对齐）
const statusMap: Record<string, { text: string, color: string }> = {
  1: { text: '待支付', color: '#ff9500' },
  2: { text: '已支付', color: '#22D386' },
  3: { text: '发货中', color: '#22D386' },
  4: { text: '已成功', color: '#22D386' },
  5: { text: '已退款', color: '#8c9199' },
  6: { text: '已关闭', color: '#8c9199' },
}
const statusOf = (item: IRechargeRecord) => statusMap[item.status] || { text: item.status, color: '#8c9199' }

const loadRecords = async (isRefresh = false) => {
  if (loading.value) return
  if (isRefresh) {
    pageNum.value = 1
    isFinished.value = false
  }
  loading.value = true
  try {
    const res: any = await getRechargeRecords({ pageNum: pageNum.value, pageSize: pageSize.value })
    const list: IRechargeRecord[] = Array.isArray(res) ? res : (res?.rows || res?.data?.rows || [])
    const totalCount: number = Array.isArray(res) ? list.length : (res?.total ?? res?.data?.total ?? list.length)
    total.value = totalCount

    if (isRefresh) {
      records.value = list
    } else {
      records.value = [...records.value, ...list]
    }

    if (records.value.length >= totalCount || list.length < pageSize.value) {
      isFinished.value = true
    }
  }
  catch (e) {
    console.error('获取充值记录失败', e)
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
  loadRecords(true)
})

// 触底加载更多
onReachBottom(() => {
  if (loading.value || isFinished.value) return
  pageNum.value++
  loadRecords(false)
})

// 待支付订单继续支付：复用原订单重新签名后调起支付
const handleRepay = async (item: IRechargeRecord) => {
  if (paying.value)
    return
  repayingOrderNo.value = item.outTradeNo
  try {
    const loginRes = await getWxCode()
    const order = await repayPointsOrder(item.outTradeNo, loginRes.code)
    invokePay(order, () => {
      walletStore.refreshBalance()
      loadRecords(true)
      uni.showToast({ title: `已成功充值 ${item.points} 积分`, icon: 'success' })
    })
  }
  catch (e) {
    console.error('继续支付失败', e)
    repayingOrderNo.value = null
    uni.showToast({ title: '继续支付失败，请重试', icon: 'none' })
  }
}

onShow(() => {
  loadRecords(true)
})

const goRecharge = () => {
  uni.navigateTo({
    url: '/pages/me/points',
  })
}
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9] px-4 py-4 pb-8">
    <!-- 空记录 -->
    <view v-if="!records.length && !loading" class="flex flex-col items-center justify-center py-24 text-center">
      <view class="h-22 w-22 flex items-center justify-center rounded-[28px] bg-green-50 text-[#22D386] mb-5">
        <view class="i-carbon-wallet inline-block text-4xl" />
      </view>
      <view class="text-base font-bold text-[#1a1a1a] mb-1">还没有充值记录</view>
      <view class="text-xs text-[#8c9199] mb-6 max-w-[200px]">充值积分，解锁更多智能创作</view>
      <button
        class="h-9 px-6 rounded-2xl bg-[#22D386] text-white text-xs font-bold shadow-sm active:scale-95 flex items-center justify-center"
        @click="goRecharge"
      >
        去充值
      </button>
    </view>

    <!-- 充值列表 -->
    <view v-else class="flex flex-col gap-3">
      <view
        v-for="item in records"
        :key="item.orderId"
        class="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm"
      >
        <view class="h-11 w-11 flex items-center justify-center rounded-2xl bg-[#22D386] text-white text-[16px] font-bold">
          ¥
        </view>
        <view class="flex-1 min-w-0">
          <view class="flex items-center gap-2">
            <text class="text-sm font-bold text-[#1a1a1a]">充值 {{ item.points }} 积分</text>
            <text
              class="text-[10px] px-1.5 py-0.5 rounded-md"
              :style="{ color: statusOf(item).color, backgroundColor: `${statusOf(item).color}1a` }"
            >
              {{ statusOf(item).text }}
            </text>
          </view>
          <view class="mt-1 text-xs text-[#8c9199]">{{ showTime(item) }}</view>
        </view>

        <!-- 待支付(1)：继续支付按钮（仅当前支付的订单按钮禁用） -->
        <button
          v-if="item.status === '1'"
          class="h-8 px-4 rounded-xl bg-[#22D386] text-white text-xs font-bold active:scale-95 flex items-center justify-center"
          :class="{ 'opacity-50': repayingOrderNo === item.outTradeNo }"
          :disabled="repayingOrderNo === item.outTradeNo"
          @click="handleRepay(item)"
        >
          {{ repayingOrderNo === item.outTradeNo ? '支付中...' : '继续支付' }}
        </button>
        <!-- 已发货(4)：实付金额 -->
        <view v-else-if="item.status === '4'" class="text-sm font-extrabold text-[#22D386]">
          ¥{{ fmtAmount(item.amount) }}
        </view>
        <!-- 其他状态：金额置灰 -->
        <view v-else class="text-sm font-bold text-[#b2b8c2]">
          ¥{{ fmtAmount(item.amount) }}
        </view>
      </view>

      <!-- 分页加载提示 -->
      <view v-if="records.length" class="text-center py-4 text-xs text-[#8c9199]">
        <text v-if="loading">加载中...</text>
        <text v-else-if="isFinished">已加载全部充值记录</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
</style>
