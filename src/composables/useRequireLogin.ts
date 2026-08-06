import { useTokenStore } from '@/store/token'


export function useRequireLogin() {
  const tokenStore = useTokenStore()

  const doWxLogin = async () => {
    uni.showLoading({ title: '登录中...' })
    try {
      await tokenStore.wxLogin()
    }
    catch (error) {
      console.error('微信登录失败:', error)
    }
    finally {
      uni.hideLoading()
    }
  }

  const requireLogin = (goTo: () => void) => {
    if (!tokenStore.hasLogin) {
      doWxLogin()
      return
    }
    goTo()
  }

  return { requireLogin }
}
