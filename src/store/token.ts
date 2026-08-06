import type {
  ILoginForm,
} from '@/api/login'
import type { IAuthLoginRes } from '@/api/types/login'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  login as _login,
  logout as _logout,
  refreshToken as _refreshToken,
  wxLogin as _wxLogin,
  getWxCode,
} from '@/api/login'
import { isDoubleTokenRes, isSingleTokenRes } from '@/api/types/login'
import { isDoubleTokenMode } from '@/utils'
import { useUserStore } from './user'


const tokenInfoState = isDoubleTokenMode
  ? {
      accessToken: '',
      accessExpiresIn: 0,
      refreshToken: '',
      refreshExpiresIn: 0,
    }
  : {
      token: '',
      expiresIn: 0,
    }

export const useTokenStore = defineStore(
  'token',
  () => {

    const tokenInfo = ref<IAuthLoginRes>({ ...tokenInfoState })


    const nowTime = ref(Date.now())

    const updateNowTime = () => {
      nowTime.value = Date.now()
      return useTokenStore()
    }


    const setTokenInfo = (val: IAuthLoginRes) => {
      updateNowTime()

      const adaptedVal = { ...val } as IAuthLoginRes & { access_token?: string, expire_in?: number }
      if (adaptedVal.access_token && !(adaptedVal as any).token) {
        (adaptedVal as any).token = adaptedVal.access_token
      }
      if (adaptedVal.expire_in && !(adaptedVal as any).expiresIn) {
        (adaptedVal as any).expiresIn = adaptedVal.expire_in
      }

      tokenInfo.value = adaptedVal


      const now = Date.now()
      if (isSingleTokenRes(adaptedVal)) {

        const expireTime = now + adaptedVal.expiresIn * 1000
        uni.setStorageSync('accessTokenExpireTime', expireTime)
      }
      else if (isDoubleTokenRes(adaptedVal)) {

        const accessExpireTime = now + adaptedVal.accessExpiresIn * 1000
        const refreshExpireTime = now + adaptedVal.refreshExpiresIn * 1000
        uni.setStorageSync('accessTokenExpireTime', accessExpireTime)
        uni.setStorageSync('refreshTokenExpireTime', refreshExpireTime)
      }
    }


    const isTokenExpired = computed(() => {
      if (!tokenInfo.value) {
        return true
      }

      const now = nowTime.value
      const expireTime = uni.getStorageSync('accessTokenExpireTime')

      if (!expireTime)
        return true
      return now >= expireTime
    })


    const isRefreshTokenExpired = computed(() => {
      if (!isDoubleTokenMode)
        return true

      const now = nowTime.value
      const refreshExpireTime = uni.getStorageSync('refreshTokenExpireTime')

      if (!refreshExpireTime)
        return true
      return now >= refreshExpireTime
    })


    async function _postLogin(tokenInfo: IAuthLoginRes) {
      setTokenInfo(tokenInfo)
      const userStore = useUserStore()
      await userStore.fetchUserInfo()

      try {
        const { useWalletStore } = await import('@/store/wallet')
        const { useChatStore } = await import('@/store/chat')
        const { useWorksStore } = await import('@/store/works')
        const walletStore = useWalletStore()
        const chatStore = useChatStore()
        const worksStore = useWorksStore()
        await Promise.allSettled([
          walletStore.refreshBalance(),
          chatStore.loadConversations(),
          chatStore.loadQuickEntries(),
          worksStore.loadCollect(),
        ])
      }
      catch (e) {
        console.error('登录后刷新业务数据失败:', e)
      }
    }


    const login = async (loginForm: ILoginForm) => {
      try {
        const res = await _login(loginForm)
        console.log('普通登录-res: ', res)
        await _postLogin(res)
        return res
      }
      catch (error) {
        console.error('登录失败:', error)
        throw error
      }
      finally {
        updateNowTime()
      }
    }


    const wxLogin = async () => {
      try {

        const code = await getWxCode()
        console.log('微信登录-code: ', code)
        const res = await _wxLogin(code)
        console.log('微信登录-res: ', res)
        await _postLogin(res)
        return res
      }
      catch (error) {
        console.error('微信登录失败:', error)
        throw error
      }
      finally {
        updateNowTime()
      }
    }


    const logout = async () => {

      updateNowTime()
      uni.removeStorageSync('accessTokenExpireTime')
      uni.removeStorageSync('refreshTokenExpireTime')
      console.log('退出登录-清除用户信息')
      tokenInfo.value = { ...tokenInfoState }
      uni.removeStorageSync('token')
      const userStore = useUserStore()
      userStore.clearUserInfo()


      try {
        const { useWalletStore } = await import('@/store/wallet')
        const { useWorksStore } = await import('@/store/works')
        const { useChatStore } = await import('@/store/chat')
        const walletStore = useWalletStore()
        const worksStore = useWorksStore()
        const chatStore = useChatStore()
        walletStore.points = 0
        walletStore.ledger = []
        worksStore.myWorks = []
        worksStore.collected = []
        worksStore.downloads = []
        worksStore.collectList = []
        chatStore.conversations = []
      }
      catch (e) {
        console.error('清理业务缓存失败:', e)
      }

      try {
        await _logout()
      }
      catch (error) {
        console.error('退出登录失败:', error)
      }
    }


    const refreshToken = async () => {
      if (!isDoubleTokenMode) {
        console.error('单token模式不支持刷新token')
        throw new Error('单token模式不支持刷新token')
      }

      try {

        if (!isDoubleTokenRes(tokenInfo.value) || !tokenInfo.value.refreshToken) {
          throw new Error('无效的refreshToken')
        }

        const refreshToken = tokenInfo.value.refreshToken
        const res = await _refreshToken(refreshToken)
        console.log('刷新token-res: ', res)
        setTokenInfo(res)
        return res
      }
      catch (error) {
        console.error('刷新token失败:', error)
        throw error
      }
      finally {
        updateNowTime()
      }
    }


    const getValidToken = computed(() => {

      if (isTokenExpired.value) {
        return ''
      }

      if (!isDoubleTokenMode) {
        return isSingleTokenRes(tokenInfo.value) ? tokenInfo.value.token : ''
      }
      else {
        return isDoubleTokenRes(tokenInfo.value) ? tokenInfo.value.accessToken : ''
      }
    })


    const hasLoginInfo = computed(() => {
      if (!tokenInfo.value) {
        return false
      }
      if (isDoubleTokenMode) {
        return isDoubleTokenRes(tokenInfo.value) && !!tokenInfo.value.accessToken
      }
      else {
        return isSingleTokenRes(tokenInfo.value) && !!tokenInfo.value.token
      }
    })


    const hasValidLogin = computed(() => {
      return hasLoginInfo.value && !isTokenExpired.value
    })


    const tryGetValidToken = async (): Promise<string> => {
      updateNowTime()
      if (!getValidToken.value && isDoubleTokenMode && !isRefreshTokenExpired.value) {
        try {
          await refreshToken()
          return getValidToken.value
        }
        catch (error) {
          console.error('尝试刷新token失败:', error)
          return ''
        }
      }
      return getValidToken.value
    }

    return {

      login,
      wxLogin,
      logout,


      hasLogin: hasValidLogin,


      refreshToken,
      tryGetValidToken,
      validToken: getValidToken,


      tokenInfo,
      setTokenInfo,
      updateNowTime,
    }
  },
  {

    persist: true,
  },
)
