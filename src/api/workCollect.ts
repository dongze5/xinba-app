import { http } from '@/http/http'


export interface IWorkCollectItem {
  id: number | string

  workId: string

  workType: string

  title?: string

  cover?: string

  prompt?: string

  ratio?: string

  color?: string
  createTime?: string
}


export function addWorkCollect(workId: string | number, workType: string) {
  return http.post('/workCollect/add', { workId: String(workId), workType })
}


export function cancelWorkCollect(workId: string | number, workType: string) {
  return http.post('/workCollect/cancel', { workId: String(workId), workType })
}


export function getWorkCollectList() {
  return http.get<IWorkCollectItem[]>('/workCollect/list')
}


export function checkWorkCollected(workId: string | number, workType: string) {
  return http.get<boolean>('/workCollect/check', { workId: String(workId), workType })
}
