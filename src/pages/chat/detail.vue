<script lang="ts" setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useChatStore } from '@/store/chat'
import { storeToRefs } from 'pinia'
import { useRequireLogin } from '@/composables/useRequireLogin'

defineOptions({
  name: 'ChatDetail',
})

definePage({
  style: {
    navigationBarTitleText: '智能聊天',
  },
})

const chatStore = useChatStore()
const { conversations, isStreaming, modelList, currentModel } = storeToRefs(chatStore)
const { requireLogin } = useRequireLogin()

// 路由参数
const sessionId = ref('')
const chatName = ref('智能聊天')
const inputValue = ref('')
const scrollTopValue = ref(0)
const showModelPicker = ref(false)
const keyboardHeight = ref(0)

// 获取当前会话
const currentChat = computed(() => {
  return conversations.value[sessionId.value] || null
})

// 标记用户当前是否处于最底部附近（智能跟随开关）
const userIsAtBottom = ref(true)
let lastScrollTop = 0

// 滚动到底部触发：重置智能跟随为开启
const handleScrollToLower = () => {
  userIsAtBottom.value = true
}

// 滚动过程检测：如果用户主动向上划屏幕看历史记录，暂停自动跟随
const handleScroll = (e: { detail: { scrollTop: number } }) => {
  const currentScrollTop = e.detail.scrollTop
  if (currentScrollTop < lastScrollTop - 15) {
    userIsAtBottom.value = false
  }
  lastScrollTop = currentScrollTop
}

// 滚动到底部助手函数（增加 250ms 节流，控制向下推移滚动节奏变慢、变平缓）
let _scrollLock = false
let _scrollPending = false
let _scrollCount = 0

const scrollToBottom = () => {
  if (_scrollLock) {
    _scrollPending = true
    return
  }
  _scrollLock = true
  _scrollPending = false
  _scrollCount++
  scrollTopValue.value = 999999 + _scrollCount

  setTimeout(() => {
    _scrollLock = false
    if (_scrollPending) {
      _scrollPending = false
      scrollToBottom()
    }
  }, 500)
}

// 监听消息列表变化，自动滚动到底部
watch(
  () => currentChat.value?.msgs.length,
  () => {
    userIsAtBottom.value = true
    scrollToBottom()
  },
  { immediate: true },
)

// 监听流式内容变化（仅在智能跟随开启状态下，自动下滚跟随吐字）
watch(
  () => {
    const msgs = currentChat.value?.msgs
    if (!msgs || msgs.length === 0) return ''
    const last = msgs[msgs.length - 1]
    return `${last.t || ''}_${last.thinking || ''}`
  },
  () => {
    if (isStreaming.value && userIsAtBottom.value) {
      scrollToBottom()
    }
  },
)

// 监听临时会话 ID 向后端真实会话 ID 的映射同步变化，以更新页面引用
watch(
  () => chatStore.activeSessionIdMap[sessionId.value],
  (newId) => {
    if (newId) {
      sessionId.value = newId
    }
  },
)

// 加载页面
onLoad(async (options: Record<string, string | undefined>) => {
  if (options?.name) {
    chatName.value = decodeURIComponent(options.name)
    uni.setNavigationBarTitle({ title: chatName.value })
  }
  if (options?.sessionId) {
    sessionId.value = decodeURIComponent(options.sessionId)
  }
  else {
    // 没有 sessionId，创建新会话
    sessionId.value = await chatStore.initConversation(chatName.value)
  }

  // 确保 store 中存在当前 sessionId 的对话节点，方便历史消息挂载
  if (sessionId.value && !conversations.value[sessionId.value]) {
    conversations.value[sessionId.value] = {
      sessionId: sessionId.value,
      name: chatName.value,
      chips: [],
      msgs: [],
    }
  }

  // 确保已加载快捷入口配置以供模型自动恢复匹配
  if (Object.keys(chatStore.quickEntryMap).length === 0) {
    try {
      await chatStore.loadQuickEntries()
    }
    catch (e) {
      console.error('详情页自动拉取快捷配置失败:', e)
    }
  }

  // 确定最终选用的专属模型
  let targetModelName = ''
  if (options?.modelName) {
    targetModelName = decodeURIComponent(options.modelName)
  }
  else {
    // 路由没带模型（如从历史记录点击进入），尝试用当前会话名在已加载的快捷配置中还原对应的专属模型
    const entry = chatStore.quickEntryMap[chatName.value]
    if (entry && entry.modelName) {
      targetModelName = entry.modelName
    }
  }

  // 应用并绑定为该会话专属模型（会话级 conversation.modelName 在 sendMessage 时优先级高于全局 currentModel）
  if (targetModelName) {
    chatStore.setModel(targetModelName)
    if (conversations.value[sessionId.value]) {
      conversations.value[sessionId.value].modelName = targetModelName
    }
  }

  // 加载模型列表
  if (modelList.value.length === 0) {
    chatStore.loadModels()
  }

  // 加载历史消息并自动移动到底部
  await chatStore.loadHistory(sessionId.value)
  userIsAtBottom.value = true
  setTimeout(() => scrollToBottom(), 150)

  // 监听键盘高度变化（配合 adjust-position="false" 防止标题被顶出）
  uni.onKeyboardHeightChange((res: { height: number }) => {
    keyboardHeight.value = res.height
  })
})

onUnload(() => {
  uni.offKeyboardHeightChange()
})

// 发送消息
const handleSend = () => {
  const text = inputValue.value.trim()
  if (!text || isStreaming.value) return

  userIsAtBottom.value = true
  chatStore.sendMessage(sessionId.value, text)
  inputValue.value = ''
}

// 点击推荐芯片
const clickChip = (txt: string) => {
  if (isStreaming.value) return
  userIsAtBottom.value = true
  chatStore.sendMessage(sessionId.value, txt)
}

// 停止生成
const handleStop = () => {
  chatStore.stopStreaming()
}

// 选择模型
const selectModel = (modelName: string) => {
  chatStore.setModel(modelName)
  showModelPicker.value = false
}

// 当前模型显示名
const currentModelLabel = computed(() => {
  const model = modelList.value.find(m => m.modelName === currentModel.value)
  return model?.modelDescribe || currentModel.value || 'dify'
})

// 统一消息文本解析函数：兼容实时流、本地旧缓存、数据库历史记录等所有数据源
const getParsedMsg = (msg: { t?: string; thinking?: string; m: boolean }) => {
  if (msg.m) return { t: msg.t || '', thinking: '' }

  let t = msg.t || ''
  let thinking = msg.thinking || ''

  if (t.includes('<think>')) {
    const thinkStartIndex = t.indexOf('<think>')
    const thinkEndIndex = t.indexOf('</think>')
    if (thinkEndIndex !== -1) {
      const extractedThink = t.substring(thinkStartIndex + 7, thinkEndIndex).trim()
      if (!thinking && extractedThink) thinking = extractedThink
      t = t.substring(thinkEndIndex + 8).replace(/^\n+/, '')
    }
    else {
      const extractedThink = t.substring(thinkStartIndex + 7).trim()
      if (!thinking && extractedThink) thinking = extractedThink
      t = ''
    }
  }

  return {
    t,
    thinking,
  }
}

/**
 * 小程序原生 <text> 组件对连续无空格字符（代码/URL）不会触发词内换行，
 * 会撑爆气泡宽度被屏幕裁切。此函数对超过 30 字符的连续无空格片段插入
 * 零宽空格 \u200B（不可见），让 text 组件在该位置换行。
 * 注：零宽空格不可见，但复制到剪贴板时会带入，长代码若需干净复制建议改 <view>。
 */
const wrapLongText = (text?: string): string => {
  if (!text) return ''
  const MAX = 30
  return text.replace(/\S{30,}/g, (chunk) => {
    const parts: string[] = []
    for (let i = 0; i < chunk.length; i += MAX) {
      parts.push(chunk.slice(i, i + MAX))
    }
    return parts.join('\u200B')
  })
}
</script>

<template>
  <view class="flex flex-col h-screen bg-[#EDEDED]">
    <!-- 消息滚动列表 -->
    <scroll-view
      class="flex-1 overflow-y-auto"
      scroll-y
      scroll-with-animation
      :scroll-top="scrollTopValue"
      :show-scrollbar="false"
      @scroll="handleScroll"
      @scrolltolower="handleScrollToLower"
    >
      <view class="px-4 py-5 flex flex-col gap-5">
        <template v-if="currentChat">
          <view
            v-for="(msg, index) in currentChat.msgs"
            :key="index"
            :id="`msg-${index}`"
            class="flex items-end gap-2.5"
            :class="msg.m ? 'justify-end' : 'justify-start'"
          >
            <!-- AI 头像 -->
            <image
              v-if="!msg.m"
              src="/static/images/avatar.png"
              class="h-9 w-9 rounded-full flex-shrink-0"
              mode="aspectFill"
            />

            <!-- 消息气泡 -->
            <view
              class="max-w-[72%] px-4 py-3 rounded-[18px] text-[15px] leading-relaxed break-words shadow-sm"
              :class="msg.m ? 'bg-[#95EC69] text-black rounded-br-[5px]' : 'bg-white text-[#1a1a1a] rounded-bl-[5px]'"
            >
              <!-- 深度思考展示区（契合整体绿白 UI 风格） -->
              <view
                v-if="getParsedMsg(msg).thinking"
                class="mb-2.5 rounded-xl bg-[#F4FAF6] border border-solid border-[#E1F3E9] p-2.5 text-xs transition-all"
              >
                <!-- 头部控制栏 -->
                <view
                  class="flex items-center justify-between cursor-pointer active:opacity-80"
                  @click="msg.showThinking = !(msg.showThinking ?? true)"
                >
                  <view class="flex items-center gap-1.5 font-bold text-[#18C97A]">
                    <view class="i-carbon-star-filled text-xs" />
                    <text class="text-[12px]">深度思考</text>
                  </view>
                  <view class="flex items-center gap-1 text-[11px] text-[#8C9199]">
                    <text>{{ (msg.showThinking ?? true) ? '收起' : '展开' }}</text>
                    <view
                      class="i-carbon-chevron-down text-xs transition-transform duration-200"
                      :class="(msg.showThinking ?? true) ? 'rotate-180' : ''"
                    />
                  </view>
                </view>

                <!-- 思考正文 (引语感高亮侧边线，长按可选中复制) -->
                <view
                  v-if="msg.showThinking ?? true"
                  class="mt-2.5 border-l-2 border-l-solid border-l-[#22D386] pl-2.5 text-[12px] text-[#666666] leading-relaxed whitespace-pre-wrap"
                >
                  <text user-select style="user-select: auto;">{{ getParsedMsg(msg).thinking }}</text>
                </view>
              </view>

              <!-- 消息正文（长按可选中复制：微信原生 user-select + H5 覆盖全局 user-select:none） -->
              <text v-if="getParsedMsg(msg).t" class="whitespace-pre-wrap" user-select style="user-select: auto;">{{ wrapLongText(getParsedMsg(msg).t) }}</text>

              <!-- 流式加载动画（仅在未吐出任何思考过程与正文内容时展示） -->
              <view v-if="msg.streaming && !getParsedMsg(msg).t && !getParsedMsg(msg).thinking" class="flex items-center gap-1.5 py-1">
                <view class="dot-bounce" style="animation-delay: 0ms" />
                <view class="dot-bounce" style="animation-delay: 150ms" />
                <view class="dot-bounce" style="animation-delay: 300ms" />
<!--                <text class="text-xs text-[#22D386] ml-1">AI 正在思考中…</text>-->
              </view>
            </view>
          </view>

          <!-- 推荐提示词芯片列表 -->
          <view v-if="currentChat.chips && currentChat.chips.length && !isStreaming" class="ml-11 flex flex-wrap gap-2.5">
            <span
              v-for="chip in currentChat.chips"
              :key="chip"
              class="bg-white border border-solid border-[#E5E5E5] text-[#07C160] text-xs px-3.5 py-2 rounded-2xl shadow-sm active:bg-[#F2FBF6]"
              @click="requireLogin(() => clickChip(chip))"
            >
              {{ chip }}
            </span>
          </view>

          <!-- 隐藏的底部滚动定位锚点 -->
          <view id="bottom-anchor" class="h-1 w-full" />
        </template>
      </view>
    </scroll-view>

    <view class="flex-shrink-0 bg-[#EDEDED] border-t border-t-solid border-t-[#E5E5E5] px-3.5 pt-2.5" :style="{ paddingBottom: keyboardHeight > 0 ? keyboardHeight + 'px' : '32px' }" @touchmove.stop.prevent>
      <!-- 模型选择按钮 + 停止按钮 -->
<!--      <view class="flex items-center justify-between mb-2">-->
<!--        <view-->
<!--          class="flex items-center gap-1 text-xs text-[#8c9199] bg-white rounded-full px-3 py-1.5 shadow-sm active:bg-gray-100"-->
<!--          @click="showModelPicker = !showModelPicker"-->
<!--        >-->
<!--          <view class="i-carbon-machine-learning-model text-sm text-[#22D386]" />-->
<!--          <text>{{ currentModelLabel }}</text>-->
<!--          <view class="i-carbon-chevron-down text-xs" />-->
<!--        </view>-->

<!--        <view-->
<!--          v-if="isStreaming"-->
<!--          class="flex items-center gap-1 text-xs text-white bg-[#FF6B6B] rounded-full px-3 py-1.5 shadow-sm active:opacity-80"-->
<!--          @click="handleStop"-->
<!--        >-->
<!--          <view class="i-carbon-stop-filled text-sm" />-->
<!--          <text>停止生成</text>-->
<!--        </view>-->
<!--      </view>-->

<!--      &lt;!&ndash; 模型选择弹出层 &ndash;&gt;-->
<!--      <view v-if="showModelPicker" class="mb-2 bg-white rounded-2xl p-3 shadow-sm">-->
<!--        <view class="text-xs text-[#8c9199] mb-2 font-bold">选择模型</view>-->
<!--        <view class="flex flex-wrap gap-2">-->
<!--          <view-->
<!--            v-for="model in modelList"-->
<!--            :key="model.modelName"-->
<!--            class="text-xs px-3 py-1.5 rounded-full border border-solid transition-colors"-->
<!--            :class="model.modelName === currentModel-->
<!--              ? 'bg-[#22D386] border-[#22D386] text-white font-bold'-->
<!--              : 'border-[#E5E5E5] text-[#666]'"-->
<!--            @click="requireLogin(() => selectModel(model.modelName))"-->
<!--          >-->
<!--            {{ model.modelDescribe || model.modelName }}-->
<!--          </view>-->
<!--        </view>-->
<!--      </view>-->

      <!-- 输入框 -->
      <view class="flex items-center gap-2.5 bg-white rounded-3xl px-3.5 py-1.5 shadow-sm">
        <input
          v-model="inputValue"
          placeholder="输入你想说的…"
          maxlength="2000"
          confirm-type="send"
          :adjust-position="false"
          class="flex-1 h-9 text-[15px] outline-none text-[#1a1a1a]"
          :disabled="isStreaming"
          @confirm="handleSend"
        />
        <!-- 发送/停止二合一按钮 -->
        <button
          class="h-9 w-9 flex items-center justify-center rounded-full flex-shrink-0 active:opacity-90 transition-colors"
          :class="isStreaming ? 'bg-[#FF6B6B]' : 'bg-[#22D386]'"
          @click="requireLogin(() => isStreaming ? handleStop() : handleSend())"
        >
          <view
            class="text-base text-white"
            :class="isStreaming ? 'i-carbon-stop-filled' : 'i-carbon-send'"
          />
        </button>
      </view>
    </view>
  </view>
</template>

<style scoped>
::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

/* 流式等待三点跳动（不依赖 animate-bounce，手写 keyframes 保证真机生效） */
.dot-bounce {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22D386;
  flex-shrink: 0;
  animation: dotBounce 1.2s infinite ease-in-out;
}
@keyframes dotBounce {
  0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
  40% { transform: scale(1); opacity: 1; }
}
</style>
