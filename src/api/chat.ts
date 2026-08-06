import type { SSEController, SSEOptions } from '@/utils/sse'
import { http } from '@/http/http'
import { sseRequest } from '@/utils/sse'


export interface IModelItem {
  id: number | string
  modelName: string
  modelDescribe: string
  modelPrice?: number
  modelType?: string
  modelShow?: boolean
  systemPrompt?: string
  remark?: string
}


export interface ISessionItem {
  id: string | number

  sessionTitle?: string

  sessionName?: string

  sessionContent?: string
  createTime?: string
  updateTime?: string
}


export interface IMessageItem {
  id?: string
  sessionId: string
  role: 'user' | 'assistant'
  content: string
  createTime?: string
}


export interface ISendDTO {
  model: string
  content: string
  sessionId?: string
  sessionName?: string
  knowledgeId?: string
  enableThinking?: boolean
  enableInternet?: boolean
}


export function getModelList() {
  return http.get<IModelItem[]>('/system/model/modelList')
}


export function getSessionList(params?: { pageNum?: number, pageSize?: number }) {
  return http.get<{ rows: ISessionItem[], total: number }>('/system/session/list', params)
}


export function createSession(data: { sessionName?: string }) {
  return http.post<ISessionItem>('/system/session', data)
}


export function deleteSession(ids: string) {
  return http.delete<void>(`/system/session/${ids}`)
}


export function getMessageList(sessionId: string) {
  return http.get<IMessageItem[]>('/system/message/list', { sessionId })
}


export function sendMessageSSE(
  data: ISendDTO,
  callbacks: {
    onMessage?: SSEOptions['onMessage']
    onDone?: () => void
    onError?: (err: any) => void
  },
): SSEController {
  return sseRequest({
    url: '/chat/send',
    data: data as unknown as Record<string, any>,
    ...callbacks,
  })
}


export function stopChatStream() {
  return http.post<void>('/chat/stop')
}
