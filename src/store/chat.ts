import type { SSEController } from '@/utils/sse'
import type { IModelItem, ISendDTO, ISessionItem } from '@/api/chat'
import type { IQuickEntryItem } from '@/api/quickEntry'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { createSession, deleteSession, getMessageList, getModelList, getSessionList, sendMessageSSE, stopChatStream } from '@/api/chat'
import { getQuickEntryList } from '@/api/quickEntry'
import { useTokenStore } from '@/store/token'

export interface Message {
  m: boolean
  t: string
  thinking?: string
  showThinking?: boolean
  streaming?: boolean
}

export interface Conversation {
  sessionId: string
  name: string
  chips: string[]
  msgs: Message[]
  time?: string
  intro?: string

  modelName?: string
}

export const useChatStore = defineStore(
  'chat',
  () => {


    const conversations = ref<Record<string, Conversation>>({})


    const isStreaming = ref(false)


    const activeSessionIdMap = ref<Record<string, string>>({})


    const quickEntryMap = ref<Record<string, IQuickEntryItem>>({})


    const modelList = ref<IModelItem[]>([])


    const currentModel = ref('dify')


    const defaultModel = ref('dify')


    const applyModelForEntry = (modelName?: string) => {
      if (modelName && modelName.trim()) {
        currentModel.value = modelName.trim()
      }
      else {
        currentModel.value = defaultModel.value || 'dify'
      }
    }

    let activeSSE: SSEController | null = null

    let activeRenderTimer: any = null


    const clearRenderTimer = () => {
      if (activeRenderTimer) {
        clearInterval(activeRenderTimer)
        activeRenderTimer = null
      }
    }



    const loadModels = async () => {
      try {
        const list = await getModelList()
        if (list && list.length > 0) {
          modelList.value = list

          const difyModel = list.find(m => m.modelName === 'dify' || m.modelDescribe?.includes('dify'))
          if (difyModel) {
            defaultModel.value = difyModel.modelName
          }
          else {
            defaultModel.value = list[0].modelName
          }

          const exists = list.some(m => m.modelName === currentModel.value)
          if (!exists) {
            currentModel.value = defaultModel.value
          }
        }
      }
      catch (err) {
        console.error('加载模型列表失败:', err)
      }
    }


    const setModel = (modelName: string) => {
      currentModel.value = modelName
    }


    const loadQuickEntries = async () => {
      try {
        const list = (await getQuickEntryList()) || []
        const map: Record<string, IQuickEntryItem> = {}
        for (const item of list) {
          if (item?.name) map[item.name] = item
        }
        quickEntryMap.value = map
      }
      catch (err) {
        console.error('加载首页快捷入口失败:', err)
      }
    }


    const initLocalConversation = (payload: string | IQuickEntryItem): string => {
      const entry: IQuickEntryItem | null = typeof payload === 'string'
        ? (quickEntryMap.value[payload] || null)
        : payload
      const name = typeof payload === 'string' ? payload : payload.name
      const tempId = `local_${Date.now()}`

      const greeting = entry?.systemPrompt || getDefaultGreeting(name)
      const chips = entry?.suggestChips
        ? entry.suggestChips.split('|').map(s => s.trim()).filter(Boolean)
        : getDefaultChips(name)
      const modelName = entry?.modelName || undefined


      applyModelForEntry(modelName)

      conversations.value[tempId] = {
        sessionId: tempId,
        name,
        chips,
        msgs: [{ m: false, t: greeting }],
        modelName,
      }
      return tempId
    }



    const startNewSession = async (name: string): Promise<string> => {
      try {
        const sessionRaw: any = await createSession({ sessionName: name })
        let sessionId = ''
        if (sessionRaw && typeof sessionRaw === 'object') {
          sessionId = String(sessionRaw.id || sessionRaw.data?.id || sessionRaw.data || '')
        }
        else if (sessionRaw) {
          sessionId = String(sessionRaw)
        }
        if (!sessionId || sessionId === '[object Object]') {
          sessionId = `local_${Date.now()}`
        }

        conversations.value[sessionId] = {
          sessionId,
          name,
          chips: getDefaultChips(name),
          msgs: [
            { m: false, t: getDefaultGreeting(name) },
          ],
        }
        return sessionId
      }
      catch (err) {
        console.error('创建会话失败:', err)

        const tempId = `local_${Date.now()}`
        conversations.value[tempId] = {
          sessionId: tempId,
          name,
          chips: getDefaultChips(name),
          msgs: [
            { m: false, t: getDefaultGreeting(name) },
          ],
        }
        return tempId
      }
    }


    const loadHistory = async (sessionId: string) => {
      if (!sessionId || sessionId === '[object Object]' || sessionId.startsWith('local_')) return
      try {
        const res: any = await getMessageList(sessionId)
        const msgs = Array.isArray(res) ? res : (res?.rows || [])
        if (msgs && msgs.length > 0) {
          if (!conversations.value[sessionId]) {
            conversations.value[sessionId] = {
              sessionId,
              name: '智能聊天',
              chips: [],
              msgs: [],
            }
          }
          conversations.value[sessionId].msgs = msgs.map((item) => {
            let t = item.content || ''
            let thinking = ''
            if (t.includes('<think>')) {
              const thinkStartIndex = t.indexOf('<think>')
              const thinkEndIndex = t.indexOf('</think>')
              if (thinkEndIndex !== -1) {
                thinking = t.substring(thinkStartIndex + 7, thinkEndIndex).trim()
                t = t.substring(thinkEndIndex + 8).replace(/^\n+/, '')
              }
              else {
                thinking = t.substring(thinkStartIndex + 7).trim()
                t = ''
              }
            }
            return {
              m: item.role === 'user',
              t,
              thinking,
            }
          })
        }
      }
      catch (err) {
        console.error('加载历史消息失败:', err)
      }
    }


    const loadConversations = async () => {
      try {
        // #ifdef MP-WEIXIN
        const tokenStore = useTokenStore()
        if (!tokenStore.hasLogin) {
          await tokenStore.wxLogin()
        }
        // #endif
        const res = await getSessionList({ pageNum: 1, pageSize: 50 })
        const rows: ISessionItem[] = (res && (res as any).rows) || []

        const newConvs: Record<string, Conversation> = {}
        for (const item of rows) {
          const id = String(item.id)
          const title = item.sessionTitle || item.sessionName || '新对话'
          const time = item.updateTime || item.createTime || (item as any).update_time || (item as any).create_time || ''
          const intro = item.sessionContent || (item as any).session_content || ''

          newConvs[id] = {
            sessionId: id,
            name: title,
            chips: [],
            msgs: [],
            time,
            intro,
          }
        }


        conversations.value = newConvs
      }
      catch (err) {
        console.error('加载会话列表失败:', err)
      }
    }


    const sendMessage = (sessionId: string, text: string) => {
      const conv = conversations.value[sessionId]
      if (!conv) {
        console.warn('[chat] 发送消息失败：会话不存在', sessionId)
        return
      }
      if (isStreaming.value) {
        console.warn('[chat] 发送被忽略：上一条仍在流式输出中', sessionId)
        return
      }


      conv.msgs.push({ m: true, t: text })
      conv.chips = []


      conv.msgs.push({ m: false, t: '', streaming: true, thinking: '' })
      const aiMsg = conv.msgs[conv.msgs.length - 1]
      isStreaming.value = true

      const sendDTO: ISendDTO = {

        model: conv.modelName || currentModel.value,
        content: text,
        sessionId: sessionId.startsWith('local_') ? undefined : sessionId,
        sessionName: conv.name,
        enableThinking: false,
      }


      let streamTextBuffer = ''
      let streamReasoningBuffer = ''
      let isNetworkDone = false
      let isThinking = false


      const handleContentChunk = (content: string) => {
        let currentText = content


        if (!isThinking && currentText.includes('<think')) {
          const thinkIdx = currentText.indexOf('<think')
          if (thinkIdx > 0) {
            streamTextBuffer += currentText.substring(0, thinkIdx)
          }
          const tagEnd = currentText.indexOf('>', thinkIdx)
          currentText = tagEnd !== -1 ? currentText.substring(tagEnd + 1) : ''
          isThinking = true
        }


        if (isThinking && currentText.includes('</think')) {
          const thinkEndIdx = currentText.indexOf('</think')
          if (thinkEndIdx > 0) {
            streamReasoningBuffer += currentText.substring(0, thinkEndIdx)
          }
          const tagEnd = currentText.indexOf('>', thinkEndIdx)
          currentText = tagEnd !== -1 ? currentText.substring(tagEnd + 1) : ''
          currentText = currentText.replace(/^\n+/, '')
          isThinking = false
        }

        if (currentText) {
          if (isThinking) {
            streamReasoningBuffer += currentText
          }
          else {
            streamTextBuffer += currentText
          }
        }
      }


      activeRenderTimer = setInterval(() => {
        let hasMore = false

        if (streamReasoningBuffer.length > 0) {
          const chunk = streamReasoningBuffer.substring(0, 3)
          streamReasoningBuffer = streamReasoningBuffer.substring(3)
          aiMsg.thinking = (aiMsg.thinking || '') + chunk
          hasMore = true
        }
        else if (streamTextBuffer.length > 0) {
          const chunk = streamTextBuffer.substring(0, 3)
          streamTextBuffer = streamTextBuffer.substring(3)
          aiMsg.t = (aiMsg.t || '') + chunk
          hasMore = true
        }


        if (isNetworkDone && !hasMore && streamReasoningBuffer.length === 0 && streamTextBuffer.length === 0) {
          clearRenderTimer()
          finishStream(aiMsg)
        }
      }, 30)

      const handleDone = () => {
        isNetworkDone = true

        if (streamReasoningBuffer.length === 0 && streamTextBuffer.length === 0) {
          clearRenderTimer()
          finishStream(aiMsg)
        }
      }

      activeSSE = sendMessageSSE(sendDTO, {
        onMessage: (event, data) => {

          console.log(`[chat] SSE事件 会话=${sessionId} event=${event} t=${Date.now()} data=${JSON.stringify(data)?.slice(0, 200)}`)

          if (event === 'session') {


            const realId = String(data?.content ?? data ?? '').trim()
            if (realId && sessionId.startsWith('local_') && realId !== sessionId) {
              const oldConv = conversations.value[sessionId]
              if (oldConv) {

                conversations.value[realId] = {
                  ...oldConv,
                  sessionId: realId,
                }

                activeSessionIdMap.value[sessionId] = realId

                delete conversations.value[sessionId]
              }
            }
          }
          if (event === 'content' || event === 'message') {

            const content = data?.content
              ?? data?.choices?.[0]?.delta?.content
              ?? ''
            const reasoning = data?.reasoningContent
              ?? data?.reasoning_content
              ?? data?.choices?.[0]?.delta?.reasoning_content
              ?? ''

            if (reasoning) {
              streamReasoningBuffer += reasoning
            }

            if (content) {
              handleContentChunk(content)
            }
          }
          else if (event === 'reasoning') {
            const reasoning = data?.content ?? data?.reasoningContent ?? data?.reasoning_content ?? ''
            if (reasoning) streamReasoningBuffer += reasoning
          }
          else if (event === 'done') {
            handleDone()
          }
          else if (event === 'error') {

            console.error('[chat] 收到后端 error 事件，聊天失败:', data)
            isNetworkDone = true


            aiMsg.t = aiMsg.t || String(data?.error ?? data?.content ?? data ?? '抱歉，请求出错了，请重试')
            clearRenderTimer()
            finishStream(aiMsg)
          }
        },
        onDone: () => {
          console.log(`[chat] HTTP连接关闭(success) 会话=${sessionId} t=${Date.now()}`)
          handleDone()
        },
        onError: (err) => {

          console.error('[chat] SSE 请求失败（网络/异常）:', { sessionId, content: text, err })

          stopChatStream().catch(() => {})
          isNetworkDone = true
          aiMsg.t = aiMsg.t || '网络异常，请稍后重试'
          clearRenderTimer()
          finishStream(aiMsg)
        },
      })
    }


    const finishStream = (aiMsg: Message) => {
      if (!aiMsg.streaming) return
      aiMsg.streaming = false

      console.log(`[chat] finishStream 正式结束 正文长度=${aiMsg.t?.length || 0} t=${Date.now()}`)
      if (!aiMsg.t) {
        aiMsg.t = '（无回复内容）'

        console.warn('[chat] 流式结束但 AI 未返回任何正文，疑似空回复/失败:', aiMsg)
      }
      isStreaming.value = false
      activeSSE = null
    }


    const stopStreaming = () => {
      if (activeSSE) {
        activeSSE.abort()
        activeSSE = null



        stopChatStream().catch(() => {})
      }

      clearRenderTimer()
      isStreaming.value = false

      Object.values(conversations.value).forEach((conv) => {
        conv.msgs.forEach((msg) => {
          if (msg.streaming) {
            msg.streaming = false
            if (!msg.t) msg.t = '（已停止）'
          }
        })
      })
    }


    const initConversation = async (name: string): Promise<string> => {
      return await startNewSession(name)
    }


    const getDefaultGreeting = (name: string): string => {
      const greetings: Record<string, string> = {
        '智能创作助手': '你好呀！我是你的专属智能助手。无论是出门前帮你看看天气，还是闲暇时为你深度梳理最新资讯，我都在你身边。今天想聊点什么呢？',
        '智能翻译': '需要翻译什么内容呢？支持 30+ 种语言～',
        '策划脑暴': '嗨！我是你的贴心智能助手~ 无论是替你把关公司资质、定制舒心的出行计划，还是搜罗最前沿的资讯，我都样样在行。有我在，大小事务都能轻松搞定。今天想让我陪你做点什么？',
        '周易八卦': '你好！我是你的智能周易八卦推演助手。太极生两仪，两仪生四象，四象生八卦。请问您今日想占卜何事？',
      }
      return greetings[name] || '你好！我是你的智能助手。今天想聊点什么？'
    }

    const getDefaultChips = (name: string): string[] => {
      const chips: Record<string, string[]> = {
        '智能创作助手': ['再帮我写 3 个标题', '生成一张咖啡馆海报', '翻译成英文'],
        '智能翻译': ['再翻译一段', '导出文档', '换种语言'],
        '策划脑暴': ['帮我给咖啡店起名', '写一份防晒霜营销方案', '新茶饮创意脑暴'],
        '周易八卦': ['占卜今日运势', '帮我测算姻缘', '推演事业发展'],
      }
      return chips[name] || ['随便聊聊', '帮我写文案', '生成一张图']
    }


    const deleteConversation = async (sessionId: string) => {
      try {
        if (!sessionId.startsWith('local_')) {
          await deleteSession(sessionId)
        }
      }
      catch (err) {
        console.error('删除远端会话失败:', err)
      }
      finally {
        delete conversations.value[sessionId]
      }
    }

    return {
      conversations,
      quickEntryMap,
      modelList,
      currentModel,
      isStreaming,
      activeSessionIdMap,
      loadModels,
      setModel,
      loadQuickEntries,
      startNewSession,
      loadConversations,
      loadHistory,
      sendMessage,
      stopStreaming,
      initConversation,
      initLocalConversation,
      applyModelForEntry,
      deleteConversation,
    }
  },
  {
    persist: false,
  },
)
