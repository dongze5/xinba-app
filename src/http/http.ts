import type { IDoubleTokenRes } from '@/api/types/login'
import type { CustomRequestOptions, IResponse } from '@/http/types'
import { nextTick } from 'vue'
import { useTokenStore } from '@/store/token'
import { isDoubleTokenMode } from '@/utils'
import { toLoginPage } from '@/utils/toLoginPage'
import { tabbarStore } from '@/tabbar/store'
import { ResultEnum } from './tools/enum'


let refreshing = false
let taskQueue: (() => void)[] = []

export function http<T>(options: CustomRequestOptions) {

  return new Promise<T>((resolve, reject) => {
    uni.request({
      ...options,
      dataType: 'json',
      // #ifndef MP-WEIXIN
      responseType: 'json',
      // #endif

      success: async (res) => {
        console.log(`🔥 [HTTP-RESPONSE] 接口: ${options.url} | 状态码: ${res.statusCode}`, {
          raw_response: res.data,
        })
        const responseData = res.data as IResponse<T>
        const { code } = responseData


        const isTokenExpired = res.statusCode === 401 || code === 401

        if (isTokenExpired) {
          const tokenStore = useTokenStore()
          if (!isDoubleTokenMode) {

            if (!tokenStore.hasLogin) {
              return reject(res)
            }

            await tokenStore.logout()

            tabbarStore.setCurIdx(0)

            uni.showToast({
              title: '登录已失效',
              icon: 'none',
            })
            setTimeout(() => {
              uni.reLaunch({ url: '/pages/index/index' })
            }, 1500)
            return reject(res)
          }


          const { refreshToken } = tokenStore.tokenInfo as IDoubleTokenRes || {}

          if (refreshToken) {
            taskQueue.push(() => {
              resolve(http<T>(options))
            })
          }


          if (refreshToken && !refreshing) {
            refreshing = true
            try {

              await tokenStore.refreshToken()

              refreshing = false
              nextTick(() => {

                uni.hideToast()
                uni.showToast({
                  title: 'token 刷新成功',
                  icon: 'none',
                })
              })

              taskQueue.forEach(task => task())
            }
            catch (refreshErr) {
              console.error('刷新 token 失败:', refreshErr)
              refreshing = false

              nextTick(() => {

                uni.hideToast()
                uni.showToast({
                  title: '登录已过期，请重新登录',
                  icon: 'none',
                })
              })

              await tokenStore.logout()

              setTimeout(() => {
                toLoginPage()
              }, 2000)
            }
            finally {

              taskQueue = []
            }
          }

          return reject(res)
        }


        if (res.statusCode >= 200 && res.statusCode < 300) {

          if (code !== ResultEnum.Success0 && code !== ResultEnum.Success200) {
            const errorMsg = responseData.msg || responseData.message || '请求错误'


            const isAccountDisabled = /禁用|停用|封禁|冻结|disable|banned|frozen/i.test(errorMsg)
            if (isAccountDisabled) {
              const tokenStore = useTokenStore()
              await tokenStore.logout()
              uni.showModal({
                title: '提示',
                content: errorMsg,
                showCancel: false,
              })
              return reject(responseData.data)
            }

            uni.showToast({
              icon: 'none',
              title: errorMsg,
            })


            const errData = responseData.data
            return reject(typeof errData === 'object' && errData !== null
              ? { ...errData, msg: errorMsg, message: errorMsg }
              : { msg: errorMsg, message: errorMsg })
          }

          if (responseData.data !== undefined) {
            return resolve(responseData.data)
          }
          if ((responseData as any).rows !== undefined) {
            return resolve(responseData as any)
          }
          return resolve(responseData.data)
        }


        !options.hideErrorToast
        && uni.showToast({
          icon: 'none',
          title: (res.data as any).msg || '请求错误',
        })
        reject(res)
      },

      fail(err) {

        console.error(`[http] 请求失败 ${options.url}（timeout/网络异常）:`, err)
        uni.showToast({
          icon: 'none',
          title: '网络错误，换个网络试试',
        })
        reject(err)
      },
    })
  })
}


export function httpGet<T>(url: string, query?: Record<string, any>, header?: Record<string, any>, options?: Partial<CustomRequestOptions>) {
  return http<T>({
    url,
    query,
    method: 'GET',
    header,
    ...options,
  })
}


export function httpPost<T>(url: string, data?: Record<string, any>, query?: Record<string, any>, header?: Record<string, any>, options?: Partial<CustomRequestOptions>) {
  return http<T>({
    url,
    query,
    data,
    method: 'POST',
    header,
    ...options,
  })
}

export function httpPut<T>(url: string, data?: Record<string, any>, query?: Record<string, any>, header?: Record<string, any>, options?: Partial<CustomRequestOptions>) {
  return http<T>({
    url,
    data,
    query,
    method: 'PUT',
    header,
    ...options,
  })
}


export function httpDelete<T>(url: string, query?: Record<string, any>, header?: Record<string, any>, options?: Partial<CustomRequestOptions>) {
  return http<T>({
    url,
    query,
    method: 'DELETE',
    header,
    ...options,
  })
}


http.get = httpGet
http.post = httpPost
http.put = httpPut
http.delete = httpDelete


http.Get = httpGet
http.Post = httpPost
http.Put = httpPut
http.Delete = httpDelete
