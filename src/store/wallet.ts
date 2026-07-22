import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getPointsBalance } from '@/api/points'

export interface LedgerItem {
  type: 'recharge' | 'gen'
  title: string
  amt: number
  time: string
}

// 格式化当前时间为: 今天 HH:MM
const getNowStr = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `今天 ${p(d.getHours())}:${p(d.getMinutes())}`
}

export const useWalletStore = defineStore(
  'wallet',
  () => {
    // 全局充值弹窗状态
    const showRecharge = ref(false)
    const openRecharge = () => {
      showRecharge.value = true
    }
    const closeRecharge = () => {
      showRecharge.value = false
    }

    // 积分余额（以后端为准）
    const points = ref(0)

    // 账单流水（本地展示）
    const ledger = ref<LedgerItem[]>([])

    // 从后端同步积分余额
    const refreshBalance = async () => {
      try {
        const res = await getPointsBalance()
        points.value = res?.points ?? 0
      }
      catch (e) {
        console.error('获取积分余额失败', e)
      }
    }

    // 充值成功后：记录一条本地流水（展示用）并同步后端余额
    const onRechargeSuccess = (amt: number) => {
      ledger.value.push({
        type: 'recharge',
        title: '积分充值',
        amt,
        time: getNowStr(),
      })
      refreshBalance()
    }

    // 消费/扣减积分（本地，智能生图等场景）
    const deductPoints = (v: number, title: string) => {
      if (points.value >= v) {
        points.value -= v
        ledger.value.push({
          type: 'gen',
          title,
          amt: -v,
          time: getNowStr(),
        })
        return true
      }
      return false
    }

    return {
      showRecharge,
      openRecharge,
      closeRecharge,
      points,
      ledger,
      refreshBalance,
      onRechargeSuccess,
      deductPoints,
    }
  },
  {
    persist: {
      paths: ['points', 'ledger'],
    },
  },
)
