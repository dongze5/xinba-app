import { http } from '@/http/http'

/**
 * 声音复刻 / TTS 合成接口（后端 xinba-voice 模块）
 * 路径与 com.xinba.controller.voice.VoiceController 严格对齐。
 * 后端统一返回 R<T>，http 封装已解包为 data 部分。
 */

/** 我的复刻音色列表（后端 VoiceCloneTaskVo[]：id/speakerId/name/status/demoAudio/isDefault） */
export function listMyVoices() {
  return http.get<any[]>('/voice/myVoices')
}

/** 平台默认音色（火山 voice_type）列表（后端 VoicePlatformVoiceVo[]：id/voiceType/name/description/status） */
export function listPlatformVoices() {
  return http.get<any[]>('/voice/platformVoices')
}

/** 查询复刻训练状态（后端 VoiceCloneTaskVo） */
export function getCloneStatus(taskId: number | string) {
  return http.get<any>('/voice/clone/status', { taskId })
}

/** TTS 合成：返回音频地址字符串（preview=true 为试听，不扣积分、不存历史）。
 *  合成可能耗时较长（TTS 生成），显式加大超时到 120s，避免小程序默认 60s 触发「Error: timeout」 */
export function synth(dto: { text: string; voiceId: string | number; preview?: boolean; prompt?: string; speechRate?: number }) {
  return http.post<string>('/voice/synth', dto, undefined, undefined, { timeout: 120000 })
}

/** 合成历史列表（后端 VoiceSynthHistoryVo[]：id/voiceId/voiceName/text/audioUrl/createTime） */
export function listSynthHistory() {
  return http.get<any[]>('/voice/synth/history')
}

/** 删除我的复刻音色（id 为任务 taskId） */
export function deleteVoice(id: number | string) {
  return http.delete('/voice/myVoices', { id })
}

/** 设为默认音色（id 为任务 taskId） */
export function setDefaultVoice(id: number | string) {
  return http.put('/voice/myVoices/default', { id })
}

/** 重命名音色（id 为任务 taskId） */
export function renameVoice(id: number | string, name: string) {
  return http.put('/voice/myVoices/rename', { id, name })
}

/** 删除合成历史记录 */
export function deleteSynthHistory(id: number | string) {
  return http.delete(`/voice/synth/history?id=${id}`)
}
