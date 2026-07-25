import { http } from '@/http/http'

/** 收藏作品项（后端按 work_type 补全作品信息） */
export interface IWorkCollectItem {
  id: number | string
  /** 作品ID（热门作品=chat_hot_work.id） */
  workId: string
  /** 作品类型（hot=热门作品 image=生成图，预留） */
  workType: string
  /** 作品标题（补全展示用，非表字段） */
  title?: string
  /** 封面图 URL（补全展示用） */
  cover?: string
  /** 生成提示词（补全展示用） */
  prompt?: string
  /** 生图比例（补全展示用） */
  ratio?: string
  /** 卡片底色（补全展示用） */
  color?: string
  createTime?: string
}

/** 收藏作品（幂等：已收藏直接返回） */
export function addWorkCollect(workId: string | number, workType: string) {
  return http.post('/workCollect/add', { workId: String(workId), workType })
}

/** 取消收藏 */
export function cancelWorkCollect(workId: string | number, workType: string) {
  return http.post('/workCollect/cancel', { workId: String(workId), workType })
}

/** 我的收藏列表（按 work_type 补全作品信息） */
export function getWorkCollectList() {
  return http.get<IWorkCollectItem[]>('/workCollect/list')
}

/** 检查某作品是否已收藏 */
export function checkWorkCollected(workId: string | number, workType: string) {
  return http.get<boolean>('/workCollect/check', { workId: String(workId), workType })
}
