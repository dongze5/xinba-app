import { http } from '@/http/http'


export interface IQuickEntryItem {
  id: number | string
  name: string
  icon?: string
  color?: string
  desc?: string

  modelName?: string

  systemPrompt?: string

  suggestChips?: string
  sort?: number
  status?: string
}


export function getQuickEntryList() {
  return http.get<IQuickEntryItem[]>('/quickEntry/enabledList')
}