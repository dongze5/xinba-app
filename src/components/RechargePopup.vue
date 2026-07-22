<script lang="ts" setup>
import { ref, watch } from 'vue'
import { useWalletStore } from '@/store/wallet'
import { createPointsOrder, getPointsPackages } from '@/api/points'
import type { IPackageItem } from '@/api/points'
import { getWxCode } from '@/api/login'
import { usePointsPay } from '@/hooks/usePointsPay'

const walletStore = useWalletStore()

// 套餐列表从后端动态加载（管理后台可配置），价格为分
const packages = ref<IPackageItem[]>([])
// 当前选中的道具ID
const rechargeSelected = ref('')
const { paying, invokePay } = usePointsPay()

// 价格分转元
const fmtPrice = (fen: number) => (fen / 100).toFixed(2).replace(/\.00$/, '')

const selectRecharge = (productId: string) => {
  rechargeSelected.value = productId
}

// 弹窗打开时拉取最新套餐，保证管理后台改价后实时生效
const loadPackages = async () => {
  try {
    const res = await getPointsPackages()
    packages.value = res || []
    // 默认选中第一个；若已选套餐被下架则重置
    if (packages.value.length) {
      const stillValid = packages.value.some(item => item.productId === rechargeSelected.value)
      if (!stillValid) {
        rechargeSelected.value = packages.value[0].productId
      }
    }
    else {
      rechargeSelected.value = ''
    }
  }
  catch (e) {
    console.error('获取积分套餐失败', e)
  }
}

watch(() => walletStore.showRecharge, (show) => {
  if (show) {
    loadPackages()
  }
})

const handlePay = async () => {
  if (paying.value)
    return
  const pkg = packages.value.find(item => item.productId === rechargeSelected.value)
  if (!pkg) {
    uni.showToast({ title: '请选择充值套餐', icon: 'none' })
    return
  }
  paying.value = true
  try {
    // 1. 支付前获取新的 wx.login code，供后端实时换取 session_key 做签名
    const loginRes = await getWxCode()
    // 2. 后端创建订单，返回签名参数
    const order = await createPointsOrder(pkg.productId, loginRes.code)
    // 3. 创建订单成功，立即关闭充值弹窗
    walletStore.closeRecharge()
    // 4. 调起微信虚拟支付并轮询到账（复用 usePointsPay）
    invokePay(order, () => {
      walletStore.onRechargeSuccess(pkg.points)
      uni.showToast({ title: `已成功充值 ${pkg.points} 积分`, icon: 'success' })
    })
  }
  catch {
    paying.value = false
    uni.showToast({ title: '创建订单失败，请重试', icon: 'none' })
  }
}
</script>

<template>
  <view
    v-if="walletStore.showRecharge"
    class="fixed inset-0 z-[9999] bg-black/45 flex flex-col justify-end"
    @click="walletStore.closeRecharge"
  >
    <view class="bg-white rounded-t-[22px] p-6 pb-8" style="padding-bottom: calc(24px + env(safe-area-inset-bottom));" @click.stop>
      <view class="relative text-center mb-5">
        <span class="text-lg font-extrabold">积分充值</span>
        <view
          class="absolute right-0 top-0.5 text-2xl leading-none text-[#aaa]"
          @click="walletStore.closeRecharge"
        >
          ×
        </view>
      </view>
      <view v-if="packages.length" class="grid grid-cols-2 gap-3">
        <view
          v-for="item in packages"
          :key="item.productId"
          class="border border-solid rounded-2xl text-center py-4 active:scale-98"
          :class="rechargeSelected === item.productId ? 'border-[#22D386] bg-green-50' : 'border-[#f0f2f5] bg-white'"
          @click="selectRecharge(item.productId)"
        >
          <view class="text-xl font-extrabold" :class="rechargeSelected === item.productId ? 'text-[#22D386]' : 'text-[#1a1a1a]'">{{ item.points }}</view>
          <view class="text-xs mt-0.5" :class="rechargeSelected === item.productId ? 'text-[#22D386]' : 'text-[#8c9199]'">¥{{ fmtPrice(item.price) }}</view>
        </view>
      </view>
      <view v-else class="py-10 text-center text-xs text-[#8c9199]">
        暂无可购套餐，请稍后再试
      </view>
      <button
        class="w-full h-12 mt-6 rounded-2xl text-base font-bold shadow-md flex items-center justify-center border-none"
        :class="paying || !packages.length ? 'bg-[#22D386]/60 text-white/80' : 'bg-[#22D386] text-white active:opacity-90'"
        :disabled="paying || !packages.length"
        @click="handlePay"
      >
        {{ paying ? '支付中...' : '确认支付' }}
      </button>
    </view>
  </view>
</template>

<style scoped>
</style>
