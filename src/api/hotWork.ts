import { http } from '@/http/http'


export interface IHotWorkItem {
  id: number | string
  title: string

  color?: string

  cover?: string

  prompt?: string

  ratio?: string

  url?: string
  sort?: number
  status?: string
}


export function getHotWorkList() {
  return http.get<IHotWorkItem[]>('/hotWork/enabledList')
}
