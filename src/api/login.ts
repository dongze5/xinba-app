import type { IAuthLoginRes, ICaptcha, IDoubleTokenRes, IUpdatePassword, IUpdateProfile, IUserInfoRes } from './types/login'
import { http } from '@/http/http'


export interface ILoginForm {
  username: string
  password: string
}


export function getCode() {
  return http.get<ICaptcha>('/user/getCode')
}


export function login(loginForm: ILoginForm) {
  return http.post<IAuthLoginRes>('/auth/login', loginForm)
}


export function refreshToken(refreshToken: string) {
  return http.post<IDoubleTokenRes>('/auth/refreshToken', { refreshToken })
}


export function getUserInfo() {
  return http.get<IUserInfoRes>('/user/info')
}


export function logout() {
  return http.post<void>('/auth/logout')
}


export function cancelAccount() {
  return http.delete<void>('/user/cancelAccount')
}


export function updateProfile(data: IUpdateProfile) {
  return http.put<void>('/system/user/profile', data)
}


export function updateUserPassword(data: IUpdatePassword) {
  return http.post('/user/updatePassword', data)
}


export function getWxCode() {
  return new Promise<UniApp.LoginRes>((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: res => resolve(res),
      fail: err => reject(new Error(err)),
    })
  })
}


export function wxLogin(data: { code: string }) {
  return http.post<IAuthLoginRes>('/auth/wxLogin', data)
}


export function bindPhone(code: string) {
  return http.post<void>('/user/bindPhone', { code })
}
