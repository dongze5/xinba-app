import { http } from '@/http/http'

/** 首页快捷入口配置项 */
export interface IQuickEntryItem {
  id: number | string
  name: string
  icon?: string
  color?: string
  desc?: string
  /** 绑定的模型名称（点击进入聊天时使用） */
  modelName?: string
  /** 系统提示词（打招呼文案） */
  systemPrompt?: string
  /** 推荐芯片，竖线 | 分隔 */
  suggestChips?: string
  sort?: number
  status?: string
}

/**
 * 获取启用状态的首页快捷入口列表
 * 后端已按 sort 升序、status=0 过滤，无需传参
 */
export function getQuickEntryList() {
  return http.get<IQuickEntryItem[]>('/quickEntry/enabledList')
}