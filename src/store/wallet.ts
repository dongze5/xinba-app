import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getPointsBalance } from '@/api/points'

export interface LedgerItem {
  type: 'recharge' | 'gen'
  title: string
  amt: number
  time: string
}


const getNowStr = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `今天 ${p(d.getHours())}:${p(d.getMinutes())}`
}

export const useWalletStore = defineStore(
  'wallet',
  () => {

    const showRecharge = ref(false)
    const openRecharge = () => {
      showRecharge.value = true
    }
    const closeRecharge = () => {
      showRecharge.value = false
    }


    const points = ref(0)


    const ledger = ref<LedgerItem[]>([])


    const refreshBalance = async () => {
      try {
        const res = await getPointsBalance()
        points.value = res?.points ?? 0
      }
      catch (e) {
        console.error('获取积分余额失败', e)
      }
    }


    const onRechargeSuccess = (amt: number) => {
      ledger.value.push({
        type: 'recharge',
        title: '积分充值',
        amt,
        time: getNowStr(),
      })
      refreshBalance()
    }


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
