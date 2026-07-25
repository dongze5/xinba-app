import { http } from '@/http/http'

/** 首页轮播图配置项 */
export interface IHomeBannerItem {
  id: number | string
  /** 图片 URL（必填，支持外链或 OSS） */
  image: string
  /** 跳转链接（可选，配置后点击直接跳转） */
  url?: string
  sort?: number
  status?: string
}

/**
 * 获取启用状态的首页轮播图列表
 * 后端已按 sort 升序、status=Y/0/NULL 过滤，无需传参
 */
export function getHomeBannerList() {
  return http.get<IHomeBannerItem[]>('/homeBanner/enabledList')
}