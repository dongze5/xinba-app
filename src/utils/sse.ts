
import { useTokenStore } from '@/store/token'
import { getEnvBaseUrl } from '@/utils'

export interface SSEOptions {

  url: string

  data?: Record<string, any>

  onMessage?: (event: string, data: any) => void

  onDone?: () => void

  onError?: (err: any) => void
}

export interface SSEController {

  abort: () => void
}


export function sseRequest(options: SSEOptions): SSEController {
  const { url, data, onMessage, onDone, onError } = options

  const baseUrl = getEnvBaseUrl()
  const tokenStore = useTokenStore()
  const token = tokenStore.updateNowTime().validToken


  const fullUrl = `${baseUrl}${url}?clientid=445f3912cb13164713f05689d0c50def`

  const header: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'text/event-stream',
  }
  if (token) {
    header['Authorization'] = `Bearer ${token}`
  }

  let buffer = ''
  let finished = false
  let lastChunkAt = Date.now()

  const requestTask = uni.request({
    url: fullUrl,
    method: 'POST',
    data,
    header,
    responseType: 'arraybuffer',
    enableChunked: true,



    timeout: 300000,
    success: () => {

      if (!finished) {
        const silentMs = Date.now() - lastChunkAt
        console.log(`[sse] HTTP连接关闭(success) 距最后收到数据已静默 ${silentMs}ms t=${Date.now()}`)
        finished = true

        flushBuffer()
        onDone?.()
      }
    },
    fail: (err) => {
      if (!finished) {
        finished = true

        console.error(`[sse] 请求失败 ${url}（timeout/网络异常）:`, err)
        onError?.(err)
      }
    },
  })


  function flushBuffer() {

    buffer = buffer.replace(/\r\n/g, '\n')

    const parts = buffer.split('\n\n')

    buffer = parts.pop() || ''

    for (const part of parts) {
      if (!part.trim()) continue
      parseSSEEvent(part)
    }


    if (buffer.endsWith('\n\n')) {
      const remaining = buffer.slice(0, -2)
      buffer = ''
      if (remaining.trim()) {
        parseSSEEvent(remaining)
      }
    }
  }


  function parseSSEEvent(raw: string) {
    let event = 'message'
    let dataStr = ''

    const lines = raw.split('\n')
    for (const line of lines) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim()
      }
      else if (line.startsWith('data:')) {
        dataStr += line.slice(5).trim()
      }
    }

    if (!dataStr) return

    try {
      const parsed = JSON.parse(dataStr)
      onMessage?.(event, parsed)
    }
    catch {

      console.error('[sse] 消息体 JSON 解析失败，已原样透传（可能为错误页/网关响应）:', dataStr.slice(0, 500))
      onMessage?.(event, dataStr)
    }
  }


  requestTask.onChunkReceived((res: { data: ArrayBuffer }) => {
    if (finished) return
    lastChunkAt = Date.now()


    const text = arrayBufferToString(res.data)
    buffer += text
    flushBuffer()
  })

  return {
    abort: () => {
      finished = true
      requestTask.abort()
    },
  }
}


function arrayBufferToString(buf: ArrayBuffer): string {
  // #ifdef MP-WEIXIN

  const bytes = new Uint8Array(buf)
  let result = ''
  let i = 0
  while (i < bytes.length) {
    const byte = bytes[i]
    if (byte < 0x80) {
      result += String.fromCharCode(byte)
      i++
    }
    else if (byte < 0xE0) {
      result += String.fromCharCode(((byte & 0x1F) << 6) | (bytes[i + 1] & 0x3F))
      i += 2
    }
    else if (byte < 0xF0) {
      result += String.fromCharCode(
        ((byte & 0x0F) << 12) | ((bytes[i + 1] & 0x3F) << 6) | (bytes[i + 2] & 0x3F),
      )
      i += 3
    }
    else {

      const codePoint
        = ((byte & 0x07) << 18)
        | ((bytes[i + 1] & 0x3F) << 12)
        | ((bytes[i + 2] & 0x3F) << 6)
        | (bytes[i + 3] & 0x3F)
      const offset = codePoint - 0x10000
      result += String.fromCharCode(0xD800 + (offset >> 10), 0xDC00 + (offset & 0x3FF))
      i += 4
    }
  }
  return result
  // #endif

  // #ifndef MP-WEIXIN
  return new TextDecoder('utf-8').decode(buf)
  // #endif
}
