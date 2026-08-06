import { http } from '@/http/http'


export interface IHomeBannerItem {
  id: number | string

  image: string

  url?: string
  sort?: number
  status?: string
}


export function getHomeBannerList() {
  return http.get<IHomeBannerItem[]>('/homeBanner/enabledList')
}