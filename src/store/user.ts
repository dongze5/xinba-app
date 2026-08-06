import type { IUserInfoRes } from '@/api/types/login'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  getUserInfo,
} from '@/api/login'


const userInfoState: IUserInfoRes = {
  userId: -1,
  username: '',
  nickname: '',
  avatar: '/static/images/avatar.png',
}

export const useUserStore = defineStore(
  'user',
  () => {

    const userInfo = ref<IUserInfoRes>({ ...userInfoState })

    const setUserInfo = (val: IUserInfoRes) => {
      console.log('设置用户信息', val)

      if (!val.avatar) {
        val.avatar = userInfoState.avatar
      }
      userInfo.value = val
    }
    const setUserAvatar = (avatar: string) => {
      userInfo.value.avatar = avatar
      console.log('设置用户头像', avatar)
      console.log('userInfo', userInfo.value)
    }

    const loginByPhone = (phone: string) => {
      userInfo.value.userId = 1
      userInfo.value.username = phone
      userInfo.value.nickname = `手机用户_${phone.slice(-4)}`
      userInfo.value.avatar = '/static/images/avatar.png'
      console.log('手机一键快捷登录成功', userInfo.value)
    }

    const loginSilently = () => {
      userInfo.value.userId = 1
      userInfo.value.username = ''
      userInfo.value.nickname = '欣叭探索者'
      userInfo.value.avatar = '/static/images/avatar.png'
      console.log('静默登录成功，分配临时游客账号，等待用户绑定手机', userInfo.value)
    }

    const updateProfile = (nickname: string, avatar: string) => {
      userInfo.value.nickname = nickname
      userInfo.value.avatar = avatar
      console.log('同步更新微信资料成功', nickname, avatar)
    }

    const clearUserInfo = () => {
      userInfo.value = { ...userInfoState }
      uni.removeStorageSync('user')
    }


    const fetchUserInfo = async () => {
      const res = await getUserInfo()
      setUserInfo(res)
      return res
    }

    return {
      userInfo,
      clearUserInfo,
      fetchUserInfo,
      setUserInfo,
      setUserAvatar,
      loginByPhone,
      loginSilently,
      updateProfile,
    }
  },
  {
    persist: true,
  },
)
