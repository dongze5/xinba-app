<script lang="ts" setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useChatStore } from '@/store/chat'
import { storeToRefs } from 'pinia'
import { useRequireLogin } from '@/composables/useRequireLogin'
import { marked } from 'marked'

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

const sessionId = ref('')
const chatName = ref('智能聊天')
const inputValue = ref('')
const scrollTopValue = ref(0)
const showModelPicker = ref(false)
const keyboardHeight = ref(0)


const currentChat = computed(() => {
  return conversations.value[sessionId.value] || null
})

const userIsAtBottom = ref(true)
let lastScrollTop = 0

const handleScrollToLower = () => {
  userIsAtBottom.value = true
}

const lastScrollInfo = ref<{ scrollTop: number; scrollHeight: number } | null>(null)
const scrollViewHeight = ref(0)
const scrollWithAnim = computed(() => isStreaming.value)

const handleScroll = (e: { detail: { scrollTop: number; scrollHeight: number } }) => {
  const detail = e.detail
  lastScrollInfo.value = { scrollTop: detail.scrollTop, scrollHeight: detail.scrollHeight }
  const currentScrollTop = detail.scrollTop
  if (currentScrollTop < lastScrollTop - 15) {
    userIsAtBottom.value = false
  }
  lastScrollTop = currentScrollTop
}


let _scrollLock = false
let _scrollPending = false
let _scrollCount = 0
let _verifyCount = 0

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
      return
    }
    verifyScrollBottom()
  }, 555)
}

const VERIFY_MAX = 8
const verifyScrollBottom = () => {
  if (!userIsAtBottom.value) {
    _verifyCount = 0
    return
  }
  const info = lastScrollInfo.value
  const viewH = scrollViewHeight.value
  if (!info || viewH <= 0) {
    _verifyCount = 0
    return
  }
  const maxScroll = Math.max(0, info.scrollHeight - viewH)
  if (info.scrollTop >= maxScroll - 30) {
    // 已到底
    _verifyCount = 0
    return
  }
  // 未到底：补滚
  _verifyCount++
  if (_verifyCount > VERIFY_MAX) {
    _verifyCount = 0
    return
  }
  _scrollCount++
  scrollTopValue.value = 999999 + _scrollCount
  setTimeout(() => verifyScrollBottom(), 250)
}

const onMdLoaded = () => {
  if (userIsAtBottom.value) scrollToBottom()
}

const isAiIdle = ref(false)
let idleTimer: ReturnType<typeof setTimeout> | null = null
const AI_IDLE_DELAY = 2000

const markAiBusy = () => {
  isAiIdle.value = false
  if (idleTimer) {
    clearTimeout(idleTimer)
    idleTimer = null
  }
  idleTimer = setTimeout(() => {
    if (isStreaming.value) isAiIdle.value = true
  }, AI_IDLE_DELAY)
}

const resetAiIdle = () => {
  isAiIdle.value = false
  if (idleTimer) {
    clearTimeout(idleTimer)
    idleTimer = null
  }
}

watch(
  () => currentChat.value?.msgs.length,
  () => {
    userIsAtBottom.value = true
    scrollToBottom()
  },
  { immediate: true },
)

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

    markAiBusy()
  },
)

watch(isStreaming, (val) => {
  if (val) {
    markAiBusy()
  }
  else {
    resetAiIdle()
  }
})


watch(
  () => chatStore.activeSessionIdMap[sessionId.value],
  (newId) => {
    if (newId) {
      sessionId.value = newId
    }
  },
)

onLoad(async (options: Record<string, string | undefined>) => {
  if (options?.name) {
    chatName.value = decodeURIComponent(options.name)
    uni.setNavigationBarTitle({ title: chatName.value })
  }
  if (options?.sessionId) {
    sessionId.value = decodeURIComponent(options.sessionId)
  }
  else {

    sessionId.value = await chatStore.initConversation(chatName.value)
  }


  if (sessionId.value && !conversations.value[sessionId.value]) {
    conversations.value[sessionId.value] = {
      sessionId: sessionId.value,
      name: chatName.value,
      chips: [],
      msgs: [],
    }
  }


  if (Object.keys(chatStore.quickEntryMap).length === 0) {
    try {
      await chatStore.loadQuickEntries()
    }
    catch (e) {
      console.error('详情页自动拉取快捷配置失败:', e)
    }
  }

  let targetModelName = ''
  if (options?.modelName) {
    targetModelName = decodeURIComponent(options.modelName)
  }
  else {

    const entry = chatStore.quickEntryMap[chatName.value]
    if (entry && entry.modelName) {
      targetModelName = entry.modelName
    }
  }

  if (targetModelName) {
    chatStore.setModel(targetModelName)
    if (conversations.value[sessionId.value]) {
      conversations.value[sessionId.value].modelName = targetModelName
    }
  }

  if (modelList.value.length === 0) {
    chatStore.loadModels()
  }

  await chatStore.loadHistory(sessionId.value)
  userIsAtBottom.value = true

  // 获取 scroll-view 视口高度，供「验证式滚动」判断是否真正贴底
  uni.createSelectorQuery().select('#chatScrollView').boundingClientRect((rect) => {
    if (rect) scrollViewHeight.value = rect.height
  }).exec()


  uni.onKeyboardHeightChange((res: { height: number }) => {
    keyboardHeight.value = res.height
  })
})

onHide(() => {
  chatStore.stopStreaming()
})

onUnload(() => {
  uni.offKeyboardHeightChange()
  resetAiIdle()

  chatStore.stopStreaming()
})


const handleSend = () => {
  const text = inputValue.value.trim()
  if (!text || isStreaming.value) return

  userIsAtBottom.value = true
  chatStore.sendMessage(sessionId.value, text)
  inputValue.value = ''
}


const clickChip = (txt: string) => {
  if (isStreaming.value) return
  userIsAtBottom.value = true
  chatStore.sendMessage(sessionId.value, txt)
}


const handleStop = () => {
  chatStore.stopStreaming()
}


const selectModel = (modelName: string) => {
  chatStore.setModel(modelName)
  showModelPicker.value = false
}


const currentModelLabel = computed(() => {
  const model = modelList.value.find(m => m.modelName === currentModel.value)
  return model?.modelDescribe || currentModel.value || 'dify'
})


const mdContainerStyle =
  'font-size:15px;line-height:1.7;color:#1a1a1a;word-break:break-word;overflow-wrap:anywhere;'
const mdTagStyle: Record<string, string> = {
  pre: 'background:#f5f7f9;border-radius:8px;padding:12px 14px;margin:8px 0;overflow-x:auto;font-size:13px;',
  code: 'font-family:Menlo,Consolas,monospace;background:#f5f7f9;padding:2px 5px;border-radius:4px;font-size:13px;color:#c7254e;',
  table: 'border-collapse:collapse;width:100%;margin:8px 0;font-size:13px;',
  th: 'border:1px solid #e5e5e5;padding:6px 8px;background:#f5f7f9;font-weight:600;',
  td: 'border:1px solid #e5e5e5;padding:6px 8px;',
  blockquote: 'border-left:3px solid #22D386;padding:4px 12px;margin:8px 0;color:#666;background:#f4faf6;border-radius:4px;',
  h1: 'font-size:18px;font-weight:700;margin:12px 0 8px;line-height:1.4;',
  h2: 'font-size:16px;font-weight:700;margin:10px 0 6px;line-height:1.4;',
  h3: 'font-size:15px;font-weight:700;margin:8px 0 4px;',
  h4: 'font-size:14px;font-weight:700;margin:6px 0 4px;',
  a: 'color:#07C160;text-decoration:underline;',
  ul: 'padding-left:20px;margin:6px 0;',
  ol: 'padding-left:20px;margin:6px 0;',
  li: 'margin:3px 0;',
  p: 'margin:6px 0;',
  hr: 'border:none;border-top:1px solid #e5e5e5;margin:12px 0;',
  img: 'max-width:100%;border-radius:8px;',
}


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

const MD_IMG_STREAM_RE =
  /!\[[^\]]*\]\([^)\s]*\)|\[[^\]]*\]\([^)\s]*\.(?:png|jpe?g|gif|webp|bmp)[^)\s]*\)|https?(?:%3A%2F%2F|:\/\/)[^\s<>"')]*\.(?:png|jpe?g|gif|webp|bmp)/gi

const MD_IMG_ALL_RE =
  /(!?)\[([^\]]*)\]\(([^)\s]*)\)|(https?(?:%3A%2F%2F|:\/\/)[^\s<>"')]*\.(?:png|jpe?g|gif|webp|bmp))/gi


const decodeImgUrl = (url: string): string => {
  if (!url) return url
  try {
    return decodeURIComponent(url.trim())
  } catch {
    return url.trim()
  }
}

const convertImgMd = (src: string): string => {
  return src.replace(MD_IMG_ALL_RE, (match, bang, text, url, bareUrl) => {

    if (bareUrl) return `![图片](${decodeImgUrl(bareUrl)})`

    if (url && /\.(?:png|jpe?g|gif|webp|bmp)/i.test(url)) {
      const alt = text || '图片'
      return `![${alt}](${decodeImgUrl(url)})`
    }
    return match
  })
}

const renderMd = (md?: string, streaming = false): string => {
  if (!md) return ''
  let src = md
  if (streaming) {

    src = src.replace(/<img\b[^>]*>/gi, '图片生成中…').replace(MD_IMG_STREAM_RE, '图片生成中…')
  } else {

    src = convertImgMd(src)
  }
  try {
    return marked.parse(src, { breaks: true, gfm: true }) as string
  } catch {
    return src
  }
}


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

    <scroll-view
      id="chatScrollView"
      class="flex-1 overflow-y-auto"
      scroll-y
      :scroll-with-animation="scrollWithAnim"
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
            :class="msg.m ? 'justify-end' : 'justify-start'">

            <image
              v-if="!msg.m"
              src="/static/images/avatar.png"
              class="h-9 w-9 rounded-full flex-shrink-0"
              mode="aspectFill"/>

            <view
              class="max-w-[72%] px-4 py-3 rounded-[18px] text-[15px] leading-relaxed break-words shadow-sm"
              :class="msg.m ? 'bg-[#95EC69] text-black rounded-br-[5px]' : 'bg-white text-[#1a1a1a] rounded-bl-[5px]'">

              <view
                v-if="getParsedMsg(msg).thinking"
                class="mb-2.5 rounded-xl bg-[#F4FAF6] border border-solid border-[#E1F3E9] p-2.5 text-xs transition-all">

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

                <view
                  v-if="msg.showThinking ?? true"
                  class="mt-2.5 border-l-2 border-l-solid border-l-[#22D386] pl-2.5 text-[12px] text-[#666666] leading-relaxed whitespace-pre-wrap"
                >
                  <text user-select style="user-select: auto;">{{ getParsedMsg(msg).thinking }}</text>

                  <view v-if="msg.streaming" class="flex items-center gap-1.5 mt-2">
                    <view class="dot-bounce" style="animation-delay: 0ms" />
                    <view class="dot-bounce" style="animation-delay: 150ms" />
                    <view class="dot-bounce" style="animation-delay: 300ms" />
                  </view>
                </view>
              </view>

              <template v-if="!msg.m">
                <mp-html
                  :content="renderMd(getParsedMsg(msg).t || '', msg.streaming)"
                  :container-style="mdContainerStyle"
                  :tag-style="mdTagStyle"
                  :selectable="true"
                  @load="onMdLoaded"
                />
              </template>
              <text
                v-else-if="getParsedMsg(msg).t"
                class="whitespace-pre-wrap"
                user-select
                style="user-select: auto;"
              >{{ wrapLongText(getParsedMsg(msg).t) }}</text>

              <view
                v-if="msg.streaming && !msg.m && index === currentChat.msgs.length - 1 && (
                  (!getParsedMsg(msg).t && !getParsedMsg(msg).thinking)
                  || isAiIdle
                )"
                class="flex items-center gap-1.5 py-1"
              >
                <view class="dot-bounce" style="animation-delay: 0ms" />
                <view class="dot-bounce" style="animation-delay: 150ms" />
                <view class="dot-bounce" style="animation-delay: 300ms" />
<!--                <text class="text-xs text-[#22D386] ml-1">思考中</text>-->
              </view>
            </view>
          </view>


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


          <view id="bottom-anchor" class="h-1 w-full" />
        </template>
      </view>
    </scroll-view>

    <view class="flex-shrink-0 bg-[#EDEDED] border-t border-t-solid border-t-[#E5E5E5] px-3.5 pt-2.5" :style="{ paddingBottom: keyboardHeight > 0 ? (keyboardHeight + 12) + 'px' : '32px' }">
      <view class="flex items-center gap-2.5 bg-white rounded-[22px] px-3.5 py-2.5 shadow-sm">
        <view class="relative flex-1">
          <textarea
            v-model="inputValue"
            auto-height
            disable-default-padding
            placeholder=" "
            maxlength="2000"
            confirm-type="send"
            :adjust-position="false"
            :show-confirm-bar="false"
            :disabled="isStreaming"
            class="w-full min-h-[24px] max-h-[120px] px-2 text-[16px] leading-[24px] outline-none text-[#1a1a1a] bg-transparent"
            @confirm="handleSend"
          />
          <text
            v-if="!inputValue"
            class="absolute left-2 z-0 pointer-events-none text-[16px] leading-[24px] text-[#aab0b8]"
            style="top:50%;transform:translateY(-50%);"
          >输入你想说的…</text>
        </view>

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
