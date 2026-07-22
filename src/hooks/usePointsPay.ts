import { ref } from 'vue'
import { getPointsOrderStatus } from '@/api/points'
import type { ICreateOrderRes } from '@/api/points'

/**
 * 积分支付组合式函数：封装调起微信虚拟支付 + 轮询订单状态 + 失败提示的通用逻辑，
 * 供充值弹窗（新建订单）与充值记录页（继续支付）复用。
 */
export function usePointsPay() {
  const paying = ref(false)

  /** 轮询订单状态，等待微信回调或定时任务完成入账（3 秒一次，最多 1 分钟） */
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

  /**
   * 调起微信虚拟支付
   * @param order 后端返回的支付参数（signData/paySig/signature/mode/outTradeNo）
   * @param onSuccess 支付并确认到账后的回调
   */
  const invokePay = (order: ICreateOrderRes, onSuccess: () => void) => {
    paying.value = true
    uni.requestVirtualPayment({
      // wx 类型定义误将 signData 声明为对象，运行时要求传已签名的 JSON 字符串
      signData: order.signData as any,
      mode: order.mode,
      paySig: order.paySig,
      signature: order.signature,
      success: () => {
        pollOrderStatus(order.outTradeNo, onSuccess)
      },
      fail: (err: any) => {
        paying.value = false
        // 用户主动取消支付不提示错误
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
