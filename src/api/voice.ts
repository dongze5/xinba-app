import { http } from '@/http/http'
import type { IVoiceItem, IPlatformVoice, ISynthHistoryItem } from '@/store/voice'

/**
 * 声音复刻 / TTS 合成接口（后端 voice 模块）
 * 注：以下路径为约定占位，待后端 voice 模块落地后按实际路由对齐。
 * 当前小程序侧通过 src/store/voice 的本地 demo 数据驱动 UI；后端就绪后，
 * 将 store 内 refresh*/addMyVoice 等 action 改为调用本文件函数即可。
 */

/** 我的复刻音色列表 */
export function listMyVoices() {
  return http.get<IVoiceItem[]>('/voice/myVoices')
}

/** 平台默认音色（豆包 voice_type）列表 */
export function listPlatformVoices() {
  return http.get<IPlatformVoice[]>('/voice/platformVoices')
}

/** 提交复刻训练：上传录音文件，返回训练任务 id */
export function submitClone(formData: Record<string, any>) {
  return http.post<{ taskId: string }>('/voice/clone', formData)
}

/** 查询训练任务状态 */
export function getCloneStatus(taskId: string) {
  return http.get<{ status: 'pending' | 'success' | 'fail'; speakerId?: string }>('/voice/clone/status', { taskId })
}

/** TTS 合成：返回音频地址（或任务 id） */
export function synth(dto: {
  text: string
  /** 平台音色传 voice_type（字符串 id），复刻音色传 speaker_id（数字 id） */
  voiceId: number | string
}) {
  return http.post<{ audioUrl: string }>('/voice/synth', dto)
}

/** 合成历史列表 */
export function listSynthHistory() {
  return http.get<ISynthHistoryItem[]>('/voice/synth/history')
}

/** 删除我的音色 */
export function deleteVoice(id: number | string) {
  return http.delete('/voice/myVoices', { id })
}

/** 设为默认音色 */
export function setDefaultVoice(id: number | string) {
  return http.put('/voice/myVoices/default', { id })
}

/** 重命名音色 */
export function renameVoice(id: number | string, name: string) {
  return http.put('/voice/myVoices/rename', { id, name })
}
