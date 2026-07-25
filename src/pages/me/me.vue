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



// 格式化积分
const fmt = (num: number) => num.toLocaleString('en-US')

import { useUserStore } from '@/store/user'
import { useTokenStore } from '@/store/token'
import { useRequireLogin } from '@/composables/useRequireLogin'

const userStore = useUserStore()
const { userInfo } = storeToRefs(userStore)
const tokenStore = useTokenStore()

// 我的页面数据刷新：拉取个人信息、积分、收藏。
// 注意：本页是首页容器内常驻子组件，uni-app 的页面级 onShow 不会触发，
// 故统一由父页面 index.vue 在「切到本 Tab / 下拉刷新」时调用 refreshMe()。
const refreshMe = async () => {
  if (tokenStore.hasLogin) {
    try {
      await userStore.fetchUserInfo()
    } catch (error) {
      console.error('刷新个人信息失败:', error)
    }
    // 同步后端积分余额
    walletStore.refreshBalance()
    // 拉取后端真实收藏列表，让三栏统计显示真实数字
    worksStore.loadCollect()
  } else {
    // 未登录/已注销：本地持久化的积分与作品统计不应再展示旧账号数据
    walletStore.points = 0
    worksStore.myWorks = []
    worksStore.collected = []
    worksStore.downloads = []
    worksStore.collectList = []
  }
}
defineExpose({ refreshMe })

// 首次挂载即拉取最新数据（已登录拉接口，未登录清本地缓存），保证底层 store 干净
onMounted(refreshMe)

// 页面跳转
const goPage = (url: string) => {
  uni.navigateTo({ url })
}

// 统一的登录态拦截（已注销账号重登会被后端拦截并提示"该账号已注销"）
const { requireLogin } = useRequireLogin()

// 个人资料卡片点击：统一走登录态拦截入口
const handleCardClick = () => {
  requireLogin(() => goPage('/pages/me/profile'))
}


// 微信手机号授权快捷登录回调
const onGetPhoneNumber = (e: { detail: { code?: string, errMsg?: string } }) => {
  console.log('微信手机号授权回调', e)
  if (e.detail && e.detail.code) {
    const code = e.detail.code
    console.log('--- 微信手机号授权成功 ---')
    console.log('微信手机号解密凭证 code 为: ', code)

    // 模拟快捷登录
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
    <!-- 页头 -->
    <view class="pb-2 pt-2">
      <view class="text-2xl font-extrabold text-[#1a1a1a]">我的</view>
    </view>

    <!-- 个人信息卡片：采用静默登录，全天候展示精致卡片，点击即可去同步或编辑微信资料 -->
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


    <!-- 积分钱包卡 (使用聊天 icon 同款渐变背景) -->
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

    <!-- 三栏数据统计卡 -->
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

    <!-- 菜单单元格列表 -->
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
