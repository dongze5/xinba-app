<script lang="ts" setup>
import { computed } from 'vue'
import { useUserStore } from '@/store/user'
import { useTokenStore } from '@/store/token'
import { cancelAccount } from '@/api/login'
import { tabbarStore } from '@/tabbar/store'

defineOptions({
  name: 'AccountSecurityPage',
})

definePage({
  style: {
    navigationBarTitleText: '账号与安全',
  },
})

const userStore = useUserStore()
const tokenStore = useTokenStore()

const userInfo = computed(() => userStore.userInfo)
const isLogin = computed(() => !!userInfo.value.userId && userInfo.value.userId !== -1)
const displayId = computed(() => isLogin.value ? userInfo.value.userId : '未登录')

// 退出登录：复用已有 tokenStore.logout()（清本地 + 调后端注销），再回首页
const onLogout = () => {
  uni.showModal({
    title: '退出登录',
    content: '确定要退出当前账号吗？',
    confirmColor: '#ff4d4f',
    success: async (res) => {
      if (res.confirm) {
        await tokenStore.logout()
        tabbarStore.setCurIdx(0)
        uni.showToast({ title: '已退出登录', icon: 'success' })
        setTimeout(() => uni.reLaunch({ url: '/pages/index/index' }), 600)
      }
    },
  })
}

// 注销账号：调后端 DELETE /user/cancelAccount（软删除用户 + 清会话），再回首页
const onCancelAccount = () => {
  uni.showModal({
    title: '注销账号',
    content: '注销后账号及关联数据将被永久删除且无法恢复',
    confirmColor: '#ff4d4f',
    success: async (res) => {
      if (res.confirm) {
        uni.showLoading({ title: '注销中...' })
        try {
          await cancelAccount()
          // 后端已清会话 + 软删用户，本地状态同步清理
          await tokenStore.logout()
          tabbarStore.setCurIdx(0)
          uni.hideLoading()
          uni.showToast({ title: '账号已注销', icon: 'success' })
          setTimeout(() => uni.reLaunch({ url: '/pages/index/index' }), 600)
        }
        catch (err) {
          uni.hideLoading()
          console.error('注销账号失败:', err)
        }
      }
    },
  })
}
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9] px-4 pt-4 pb-10">
    <!-- 账号信息卡片 -->
    <view class="mt-3 flex items-center rounded-2xl bg-white p-5 shadow-sm">
      <image
        :src="userInfo.avatar"
        mode="aspectFill"
        class="h-16 w-16 flex-shrink-0 rounded-full bg-[#eef1f5]"
      />
      <view class="ml-4 flex-1">
        <view class="text-lg font-bold text-[#1a1a1a]">
          {{ userInfo.nickname || '未登录' }}
        </view>
        <view class="mt-1 text-xs text-[#8c9199]">用户ID：{{ displayId }}</view>
      </view>
    </view>

    <!-- 操作区：退出登录 / 注销账号 合并到同一卡片，iOS 设置页标准样式 -->
    <view class="mt-3 overflow-hidden rounded-2xl bg-white shadow-sm">
      <button
        class="h-12 w-full border-none bg-white text-[15px] font-bold text-[#1a1a1a] active:bg-gray-50 m-0"
        style="border-radius: 0; line-height: 3rem;"
        @click="onLogout"
      >
        退出登录
      </button>
      <view class="mx-4 h-px bg-[#f0f2f5]" />
      <button
        class="h-12 w-full border-none bg-white text-[15px] font-bold text-[#ff4d4f] active:bg-gray-50 m-0"
        style="border-radius: 0; line-height: 3rem;"
        @click="onCancelAccount"
      >
        注销账号
      </button>
    </view>

    <view class="mt-3 px-2 text-center text-xs text-[#b2b8c2]">
      注销后账号及关联数据将被永久删除且无法恢复
    </view>
  </view>
</template>

<style scoped></style>
