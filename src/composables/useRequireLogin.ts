import { useTokenStore } from '@/store/token'

/**
 * 统一的登录态拦截 composable。
 * 页面内任意"需要登录才能进入/操作"的点击入口，统一通过 requireLogin(goTo) 包裹：
 * - 已登录：直接执行 goTo
 * - 未登录/已注销：触发微信一键登录（已注销账号重登会被后端拦截并提示"该账号已注销"）
 */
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
