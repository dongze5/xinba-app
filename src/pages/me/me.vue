<script lang="ts" setup>
import { ref, onMounted } from 'vue'
import { useWalletStore } from '@/store/wallet'
import { useWorksStore } from '@/store/works'
import { storeToRefs } from 'pinia'
import { getChatGradient } from '@/constants/chat'

defineOptions({
  name: 'MePage',
})

definePage({
  style: {
    navigationStyle: 'custom',
  },
})

const walletStore = useWalletStore()
const worksStore = useWorksStore()
const { points } = storeToRefs(walletStore)
const { myWorks, collected, downloads, collectList } = storeToRefs(worksStore)




const fmt = (num: number) => num.toLocaleString('en-US')

import { useUserStore } from '@/store/user'
import { useTokenStore } from '@/store/token'
import { useRequireLogin } from '@/composables/useRequireLogin'

const userStore = useUserStore()
const { userInfo } = storeToRefs(userStore)
const tokenStore = useTokenStore()




const refreshMe = async () => {
  if (tokenStore.hasLogin) {
    try {
      await userStore.fetchUserInfo()
    } catch (error) {
      console.error('刷新个人信息失败:', error)
    }

    walletStore.refreshBalance()

    worksStore.loadCollect()
  } else {

    walletStore.points = 0
    worksStore.myWorks = []
    worksStore.collected = []
    worksStore.downloads = []
    worksStore.collectList = []
  }
}
defineExpose({ refreshMe })


onMounted(refreshMe)


const goPage = (url: string) => {
  uni.navigateTo({ url })
}


const { requireLogin } = useRequireLogin()


const handleCardClick = () => {
  requireLogin(() => goPage('/pages/me/profile'))
}



const onGetPhoneNumber = (e: { detail: { code?: string, errMsg?: string } }) => {
  console.log('微信手机号授权回调', e)
  if (e.detail && e.detail.code) {
    const code = e.detail.code
    console.log('--- 微信手机号授权成功 ---')
    console.log('微信手机号解密凭证 code 为: ', code)


    const virtualPhone = `1380000${code.slice(-4)}`
    userStore.loginByPhone(virtualPhone)
  } else {
    console.warn('用户拒绝手机号授权', e.detail?.errMsg)
    uni.showToast({
      title: '已取消授权',
      icon: 'none',
    })
  }
}
</script>

<template>
  <view class="px-4 pt-12">

    <view class="pb-2 pt-2">
      <view class="text-2xl font-extrabold text-[#1a1a1a]">我的</view>
    </view>


    <view
      class="mt-3 flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm active:bg-gray-50 cursor-pointer"
      @click="handleCardClick"
    >
      <image
        :src="userInfo.avatar || '/static/images/df_avatar.png'"
        class="h-16 w-16 rounded-full bg-white border border-solid border-[#f0f2f5]"
      />
      <view class="flex-1 min-w-0">
        <view class="text-xl font-extrabold text-[#1a1a1a] truncate">
          {{ tokenStore.hasLogin ? (userInfo.nickname || '欣叭探索者') : '未登录' }}
        </view>
        <view class="mt-1 text-xs text-[#8c9199] truncate flex items-center">
          {{ tokenStore.hasLogin ? ('已创作 ' + myWorks.length + ' 次 · 点击编辑资料') : '一键授权微信登录，体验完整功能' }}
        </view>
      </view>
      <span class="text-xs text-[#b2b8c2] font-semibold">›</span>
    </view>



    <view
      class="mt-3 flex items-center justify-between rounded-2xl p-5 text-white shadow-sm"
      :style="{ background: getChatGradient('智能创作助手') }"
      @click="requireLogin(() => goPage('/pages/me/points'))"
    >
      <view>
        <view class="text-xs opacity-90">我的积分</view>
        <view class="mt-2.5 text-3xl font-extrabold flex items-baseline">
          {{ tokenStore.hasLogin ? fmt(points) : '0' }}
          <span class="text-xs font-semibold ml-1.5 opacity-90">积分</span>
        </view>
      </view>
      <button
        class="h-9 rounded-2xl bg-white px-4 text-sm font-bold text-[#22D386] border-none active:bg-gray-100 flex items-center justify-center m-0"
        @click.stop="requireLogin(() => walletStore.openRecharge())"
      >
        充值
      </button>
    </view>


    <view class="mt-3 flex items-center rounded-2xl bg-white py-3.5 shadow-sm">
      <view
        class="flex flex-1 flex-col items-center justify-center border-r border-r-solid border-r-[#f0f2f5] cursor-pointer"
        @click="requireLogin(() => goPage('/pages/me/works?type=myworks'))"
      >
        <span class="text-xl font-extrabold text-[#1a1a1a]">{{ tokenStore.hasLogin ? myWorks.length : 0 }}</span>
        <span class="mt-0.5 text-xs text-[#8c9199]">作品</span>
      </view>
      <view
        class="flex flex-1 flex-col items-center justify-center border-r border-r-solid border-r-[#f0f2f5] cursor-pointer"
        @click="requireLogin(() => goPage('/pages/me/works?type=collected'))"
      >
        <span class="text-xl font-extrabold text-[#1a1a1a]">{{ tokenStore.hasLogin ? collectList.length : 0 }}</span>
        <span class="mt-0.5 text-xs text-[#8c9199]">收藏</span>
      </view>
      <view
        class="flex flex-1 flex-col items-center justify-center cursor-pointer"
        @click="requireLogin(() => goPage('/pages/me/works?type=downloads'))"
      >
        <span class="text-xl font-extrabold text-[#1a1a1a]">{{ tokenStore.hasLogin ? downloads.length : 0 }}</span>
        <span class="mt-0.5 text-xs text-[#8c9199]">已下载</span>
      </view>
    </view>


    <view class="mt-4 flex flex-col rounded-2xl bg-white p-0 overflow-hidden shadow-sm">
      <view
        class="flex items-center gap-3 border-b border-b-solid border-b-[#f0f2f5] py-4.5 px-4 font-semibold text-[15px] active:bg-gray-50"
        @click="requireLogin(() => goPage('/pages/me/points'))"
      >
        <view class="i-carbon-wallet text-lg text-[#22D386]" />
        <span class="text-[#1a1a1a]">我的积分</span>
        <span class="ml-auto text-xs text-[#8c9199] flex items-center">
          {{ tokenStore.hasLogin ? fmt(points) : '0' }} &nbsp;›
        </span>
      </view>

      <view
        class="flex items-center gap-3 border-b border-b-solid border-b-[#f0f2f5] py-4.5 px-4 font-semibold text-[15px] active:bg-gray-50"
        @click="requireLogin(() => goPage('/pages/me/records'))"
      >
        <view class="i-carbon-list-boxes text-lg text-[#22D386]" />
        <span class="text-[#1a1a1a]">充值记录</span>
        <span class="ml-auto text-xs text-[#8c9199]">›</span>
      </view>

      <view
        class="flex items-center gap-3 border-b border-b-solid border-b-[#f0f2f5] py-4.5 px-4 font-semibold text-[15px] active:bg-gray-50"
        @click="requireLogin(() => goPage('/pages/me/works?type=fav'))"
      >
        <view class="i-carbon-star text-lg text-[#22D386]" />
        <span class="text-[#1a1a1a]">灵感收藏</span>
        <span class="ml-auto text-xs text-[#8c9199]">›</span>
      </view>

      <view
        class="flex items-center gap-3 py-4.5 px-4 font-semibold text-[15px] active:bg-gray-50"
        @click="requireLogin(() => goPage('/pages/me/settings'))"
      >
        <view class="i-carbon-settings text-lg text-[#22D386]" />
        <span class="text-[#1a1a1a]">设置</span>
        <span class="ml-auto text-xs text-[#8c9199]">›</span>
      </view>
    </view>
  </view>
</template>

<style scoped>
</style>
