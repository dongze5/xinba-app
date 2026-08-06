import { http } from '@/http/http'




export function listMyVoices() {
  return http.get<any[]>('/voice/myVoices')
}


export function listPlatformVoices() {
  return http.get<any[]>('/voice/platformVoices')
}


export function getCloneStatus(taskId: number | string) {
  return http.get<any>('/voice/clone/status', { taskId })
}


export function synth(dto: { text: string; voiceId: string | number; preview?: boolean; prompt?: string; speechRate?: number }) {
  return http.post<string>('/voice/synth', dto, undefined, undefined, { timeout: 120000 })
}


export function listSynthHistory() {
  return http.get<any[]>('/voice/synth/history')
}


export function deleteVoice(id: number | string) {
  return http.delete('/voice/myVoices', { id })
}


export function setDefaultVoice(id: number | string) {
  return http.put('/voice/myVoices/default', { id })
}


export function renameVoice(id: number | string, name: string) {
  return http.put('/voice/myVoices/rename', { id, name })
}


export function deleteSynthHistory(id: number | string) {
  return http.delete(`/voice/synth/history?id=${id}`)
}
