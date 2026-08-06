import { ref } from 'vue'
import { getPointsOrderStatus } from '@/api/points'
import type { ICreateOrderRes } from '@/api/points'


export function usePointsPay() {
  const paying = ref(false)


  const pollOrderStatus = (outTradeNo: string, onSuccess: () => void) => {
    let count = 0
    const maxRetry = 20
    uni.showLoading({ title: '支付确认中...', mask: true })
    const timer = setInterval(async () => {
      count++
      try {
        const res = await getPointsOrderStatus(outTradeNo)
        if (res?.status === '4') {
          clearInterval(timer)
          uni.hideLoading()
          paying.value = false
          onSuccess()
        }
        else if (count >= maxRetry) {
          clearInterval(timer)
          uni.hideLoading()
          paying.value = false
          uni.showToast({ title: '支付处理中，请稍后查看积分', icon: 'none' })
        }
      }
      catch {
        if (count >= maxRetry) {
          clearInterval(timer)
          uni.hideLoading()
          paying.value = false
          uni.showToast({ title: '支付处理中，请稍后查看积分', icon: 'none' })
        }
      }
    }, 3000)
  }


  const invokePay = (order: ICreateOrderRes, onSuccess: () => void) => {
    paying.value = true
    uni.requestVirtualPayment({

      signData: order.signData as any,
      mode: order.mode,
      paySig: order.paySig,
      signature: order.signature,
      success: () => {
        pollOrderStatus(order.outTradeNo, onSuccess)
      },
      fail: (err: any) => {
        paying.value = false

        if (err?.errMsg?.includes('cancel'))
          return
        console.error('requestVirtualPayment 失败:', err)
        const msg = err?.errMsg || '支付未完成'
        uni.showModal({
          title: '支付失败',
          content: `${msg}${err?.errCode ? `（errCode: ${err.errCode}）` : ''}`,
          showCancel: false,
        })
      },
    })
  }

  return { paying, invokePay }
}
