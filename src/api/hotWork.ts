import { http } from '@/http/http'

/** 首页热门作品配置项 */
export interface IHotWorkItem {
  id: number | string
  title: string
  /** 卡片底色（HEX） */
  color?: string
  /** 封面图 URL（展示用，可空） */
  cover?: string
  /** 生成提示词（点击后用此 prompt 生图） */
  prompt?: string
  /** 生图比例（3:4/1:1/9:16/16:9） */
  ratio?: string
  /** 跳转链接（可选，配置后点击直接跳转） */
  url?: string
  sort?: number
  status?: string
}

/**
 * 获取启用状态的首页热门作品列表
 * 后端已按 sort 升序、status=Y/0/NULL 过滤，无需传参
 */
export function getHotWorkList() {
  return http.get<IHotWorkItem[]>('/hotWork/enabledList')
}
