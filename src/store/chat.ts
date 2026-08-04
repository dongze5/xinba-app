import type { SSEController } from '@/utils/sse'
import type { IModelItem, ISendDTO, ISessionItem } from '@/api/chat'
import type { IQuickEntryItem } from '@/api/quickEntry'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { createSession, deleteSession, getMessageList, getModelList, getSessionList, sendMessageSSE } from '@/api/chat'
import { getQuickEntryList } from '@/api/quickEntry'
import { useTokenStore } from '@/store/token'

export interface Message {
  m: boolean // true = 用户发送, false = AI 回复
  t: string  // 消息文本
  thinking?: string // AI 推理过程（深度思考）
  showThinking?: boolean // 是否展示/展开思考过程
  streaming?: boolean // 是否正在流式输出中
}

export interface Conversation {
  sessionId: string // 后端会话 ID
  name: string // 会话名称
  chips: string[]
  msgs: Message[]
  time?: string // 后端返回的更新时间（用于列表展示）
  intro?: string // 后端返回的最后输入提问预览内容
  /** 该会话绑定的模型名称（来自首页快捷入口配置），优先级高于 currentModel */
  modelName?: string
}

export const useChatStore = defineStore(
  'chat',
  () => {
    // ========== 状态 ==========
    /** 会话列表（sessionId → Conversation） */
    const conversations = ref<Record<string, Conversation>>({})

    /** 是否处于流式渲染状态 */
    const isStreaming = ref(false)

    /** 临时会话 ID 到后端真实会话 ID 的映射同步器 */
    const activeSessionIdMap = ref<Record<string, string>>({})

    /** 首页快捷入口配置缓存（name → IQuickEntryItem） */
    const quickEntryMap = ref<Record<string, IQuickEntryItem>>({})

    /** 可用模型列表 */
    const modelList = ref<IModelItem[]>([])

    /** 当前选中的模型名称（默认 dify） */
    const currentModel = ref('dify')

    /** 全局默认模型记录（防止被专属模型污染后无法还原） */
    const defaultModel = ref('dify')

    /** 智能应用卡片绑定的模型；若未绑定（为 NULL/空），则自动重置复位为系统全局默认模型 */
    const applyModelForEntry = (modelName?: string) => {
      if (modelName && modelName.trim()) {
        currentModel.value = modelName.trim()
      }
      else {
        currentModel.value = defaultModel.value || 'dify'
      }
    }

    let activeSSE: SSEController | null = null

    // ========== 模型 ==========
    /** 加载模型列表，默认选中 dify */
    const loadModels = async () => {
      try {
        const list = await getModelList()
        if (list && list.length > 0) {
          modelList.value = list
          // 默认选中 dify，找不到则选第一个
          const difyModel = list.find(m => m.modelName === 'dify' || m.modelDescribe?.includes('dify'))
          if (difyModel) {
            defaultModel.value = difyModel.modelName
          }
          else {
            defaultModel.value = list[0].modelName
          }
          // 仅当当前选中的模型在可用模型列表中不存在时，才回退为系统默认模型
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

    /** 切换模型 */
    const setModel = (modelName: string) => {
      currentModel.value = modelName
    }

    /** 加载首页快捷入口配置（小程序首页 4 个卡片的来源） */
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

    /** 仅在纯前端内存中初始化推荐助手的打招呼消息与推荐芯片（100% 零网络请求、零数据库占用）。
     * 支持传入首页快捷入口配置（IQuickEntryItem），使用其配置的 prompt/chips/modelName；
     * 也可只传 name 走本地 fallback。 */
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

      // 智能应用专属模型或自动重置还原系统默认模型，彻底消除跨卡片全局污染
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

    // ========== 会话管理 ==========
    /** 创建新会话并返回 sessionId */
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
        // 降级：本地生成临时 ID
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

    /** 加载会话历史消息 */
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

    /**
     * 从后端拉取会话列表（聊天列表页使用）
     * 纯粹以接口返回为准，100% 重构覆盖 conversations，杜绝旧缓存污染。
     */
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

        console.log('💡 [SESSION-LIST-TIME-CHECK] 接口返回全量 rows =', rows)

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

        // 100% 纯接口覆盖
        conversations.value = newConvs
      }
      catch (err) {
        console.error('加载会话列表失败:', err)
      }
    }

    // ========== 发送消息（SSE 流式） ==========
    const sendMessage = (sessionId: string, text: string) => {
      const conv = conversations.value[sessionId]
      if (!conv || isStreaming.value) return

      // 推入用户消息
      conv.msgs.push({ m: true, t: text })
      conv.chips = []

      // 创建 AI 占位消息（流式填充）—— 必须从响应式数组中取引用，否则直接修改原始对象不会触发 Vue 更新
      conv.msgs.push({ m: false, t: '', streaming: true, thinking: '' })
      const aiMsg = conv.msgs[conv.msgs.length - 1]
      isStreaming.value = true

      const sendDTO: ISendDTO = {
        // 会话级模型（来自首页快捷入口配置）优先，其次全局 currentModel
        model: conv.modelName || currentModel.value,
        content: text,
        sessionId: sessionId.startsWith('local_') ? undefined : sessionId,
        sessionName: conv.name,
        enableThinking: false,
      }

      // 用于平滑吐字的打字机缓冲区
      let streamTextBuffer = ''
      let streamReasoningBuffer = ''
      let renderIntervalId: any = null
      let isNetworkDone = false
      let isThinking = false // 标记当前是否处于 <think> 标签内

      /** 在 SSE 接收阶段解析 <think> 标签，将思考内容和正文分流到不同缓冲区（移植自 xinba-web-main） */
      const handleContentChunk = (content: string) => {
        let currentText = content

        // 检测 <think> 开始标签
        if (!isThinking && currentText.includes('<think')) {
          const thinkIdx = currentText.indexOf('<think')
          if (thinkIdx > 0) {
            streamTextBuffer += currentText.substring(0, thinkIdx)
          }
          const tagEnd = currentText.indexOf('>', thinkIdx)
          currentText = tagEnd !== -1 ? currentText.substring(tagEnd + 1) : ''
          isThinking = true
        }

        // 检测 </think> 结束标签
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

      const clearRenderInterval = () => {
        if (renderIntervalId) {
          clearInterval(renderIntervalId)
          renderIntervalId = null
        }
      }

      // 开启 30ms 节流渲染定时器
      renderIntervalId = setInterval(() => {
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

        // 当网络传输已结束且缓冲区文字完全吐完时，正式完成
        if (isNetworkDone && !hasMore && streamReasoningBuffer.length === 0 && streamTextBuffer.length === 0) {
          clearRenderInterval()
          finishStream(aiMsg)
        }
      }, 30)

      const handleDone = () => {
        isNetworkDone = true
        // 如果缓冲区为空，直接收尾
        if (streamReasoningBuffer.length === 0 && streamTextBuffer.length === 0) {
          clearRenderInterval()
          finishStream(aiMsg)
        }
      }

      activeSSE = sendMessageSSE(sendDTO, {
        onMessage: (event, data) => {
          if (event === 'session') {
            // 后端 SseEmitterManager 将整个 SseEventDto 序列化成 JSON 发送，
            // data 为对象 {event:'session', content:'真实会话ID'}，真实 id 在 content 字段
            const realId = String(data?.content ?? data ?? '').trim()
            if (realId && sessionId.startsWith('local_') && realId !== sessionId) {
              const oldConv = conversations.value[sessionId]
              if (oldConv) {
                // 1. 迁移会话数据
                conversations.value[realId] = {
                  ...oldConv,
                  sessionId: realId,
                }
                // 2. 写入同步字典以更新页面状态
                activeSessionIdMap.value[sessionId] = realId
                // 3. 清理临时会话节点
                delete conversations.value[sessionId]
              }
            }
          }
          if (event === 'content' || event === 'message') {
            // 兼容两种格式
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
            isNetworkDone = true
            aiMsg.t = aiMsg.t || '抱歉，请求出错了，请重试'
            clearRenderInterval()
            finishStream(aiMsg)
          }
        },
        onDone: () => {
          handleDone()
        },
        onError: (err) => {
          console.error('SSE 请求失败:', err)
          isNetworkDone = true
          aiMsg.t = aiMsg.t || '网络异常，请稍后重试'
          clearRenderInterval()
          finishStream(aiMsg)
        },
      })
    }

    /** 结束流式输出 */
    const finishStream = (aiMsg: Message) => {
      if (!aiMsg.streaming) return
      aiMsg.streaming = false
      if (!aiMsg.t) aiMsg.t = '（无回复内容）'
      isStreaming.value = false
      activeSSE = null
    }

    /** 中止当前流式输出 */
    const stopStreaming = () => {
      if (activeSSE) {
        activeSSE.abort()
        activeSSE = null
      }
      isStreaming.value = false
      // 标记所有 streaming 消息为完成
      Object.values(conversations.value).forEach((conv) => {
        conv.msgs.forEach((msg) => {
          if (msg.streaming) {
            msg.streaming = false
            if (!msg.t) msg.t = '（已停止）'
          }
        })
      })
    }

    /** 初始化会话（从推荐助手进入） */
    const initConversation = async (name: string): Promise<string> => {
      return await startNewSession(name)
    }

    // ========== 辅助函数 ==========
    const getDefaultGreeting = (name: string): string => {
      const greetings: Record<string, string> = {
        '智能创作助手': '你好！我是你的智能助手。今天想聊点什么，还是需要帮你生成内容？',
        '智能翻译': '需要翻译什么内容呢？支持 30+ 种语言～',
        '策划脑暴': '你好！我是你的智能策划脑暴助手。我可以帮你进行品牌起名、撰写营销方案或进行创意脑暴。今天想创意脑暴点什么？',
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

    /** 删除会话 */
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
