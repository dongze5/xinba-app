import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  listMyVoices,
  listPlatformVoices,
  getCloneStatus,
  synth as synthApi,
  listSynthHistory,
  deleteVoice,
  setDefaultVoice,
  renameVoice,
  deleteSynthHistory as deleteSynthHistoryApi,
} from '@/api/voice'

export interface IVoiceItem {
  /** 合成用 voiceId：复刻音色 = speakerId（S_/xinba 开头），平台音色 = voiceType */
  id: string
  /** 复刻音色业务主键（删除/默认/重命名等管理操作用），平台音色无 */
  taskId?: number
  name: string
  def: boolean
  /** 复刻成功后的试听音频地址 */
  demoAudio?: string
  /** 训练状态 0提交 1训练中 2成功 3失败 */
  status?: string
}
export interface IPlatformVoice {
  /** 合成用 voiceId = voiceType */
  id: string
  name: string
  desc: string
  avatar?: string
  gender?: string
  age?: string
  emoji?: string
  languageFlag?: string
  category?: string
  demoAudio?: string
}
export interface ISynthHistoryItem {
  id: number | string
  voiceId: string
  voiceName: string
  text: string
  time: string
  /** 语音指令（语气/情感控制，仅平台音色，可空） */
  prompt?: string
  /** 语速 speech_rate：[-50,100]，100=2.0倍速，-50=0.5倍速，缺省0（1.0倍速） */
  speechRate?: number
  /** 历史音频地址（播放用） */
  audioUrl?: string
}

export const useVoiceStore = defineStore(
  'voice',
  () => {
    const myVoices = ref<IVoiceItem[]>([])
    // 平台音色来自后端配置，不持久化（始终以最新配置为准）
    const platformVoices = ref<IPlatformVoice[]>([])
    const synthHistory = ref<ISynthHistoryItem[]>([])
    const activeVoiceId = ref<string>('')

    const refreshMyVoices = async () => {
      const res = await listMyVoices()
      // 仅展示训练成功(status=2)或已激活(status=4)的克隆音色，训练中/失败的不可用于 TTS 合成
      myVoices.value = (res || [])
        .filter((v: any) => v.status === '2' || v.status === '4')
        .map((v: any) => ({
        id: v.speakerId,
        taskId: v.id,
        name: v.name,
        def: v.isDefault === '1',
        demoAudio: v.demoAudio,
        status: v.status,
      }))
    }
    const refreshPlatformVoices = async () => {
      const res = await listPlatformVoices()
      platformVoices.value = (res || []).map((v: any) => ({
        id: v.voiceType,
        name: v.name,
        desc: v.description || '',
        avatar: v.avatar || '',
        gender: v.gender || '',
        age: v.age || '',
        emoji: v.emoji || '',
        languageFlag: v.languageFlag || '',
        category: v.category || '',
        demoAudio: v.demoAudio || '',
      }))
    }
    const refreshHistory = async () => {
      try {
        const res = await listSynthHistory()
        console.log('【语音合成调试】refreshHistory 接口返回的原始数据 res:', res)
        synthHistory.value = (res || []).map((v: any) => {
          // 安全且精细的日期时间转换函数，完美兼容数字时间戳与ISO字符串
          const formatTime = (tVal: any): string => {
            if (!tVal) return '—'
            let d: Date
            if (typeof tVal === 'number' || /^\d+$/.test(String(tVal))) {
              d = new Date(Number(tVal))
            } else {
              const s = String(tVal).replace('T', ' ').replace(/\.000\+\d{2}:?\d{2}/, '')
              d = new Date(s.includes('-') ? s.replace(/-/g, '/') : s)
            }
            if (isNaN(d.getTime())) return String(tVal)
            const pad = (n: number) => String(n).padStart(2, '0')
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
          }
          return {
            id: v.id,
            voiceId: v.voiceId,
            voiceName: v.voiceName,
            text: v.text,
            prompt: v.prompt,
            speechRate: v.speechRate,
            time: formatTime(v.createTime),
            audioUrl: v.audioUrl,
          }
        })
        console.log('【语音合成调试】列表数据解析映射完毕，当前的 synthHistory:', synthHistory.value)
      } catch (err) {
        console.error('【语音合成调试】refreshHistory 发生异常:', err)
      }
    }
    const refreshVoice = async () => {
      await Promise.all([refreshMyVoices(), refreshPlatformVoices(), refreshHistory()])
      ensureActiveVoice()
    }

    /** 保证 activeVoiceId 一定是当前可选音色之一，否则回退到默认/第一个 */
    const ensureActiveVoice = () => {
      const allIds = [
        ...myVoices.value.map((v) => v.id),
        ...platformVoices.value.map((v) => v.id),
      ]
      if (!activeVoiceId.value || !allIds.includes(activeVoiceId.value)) {
        const def =
          myVoices.value.find((x) => x.def) ||
          myVoices.value[0] ||
          platformVoices.value[0]
        activeVoiceId.value = def ? def.id : ''
      }
    }

    const setActiveVoice = (id: string) => {
      activeVoiceId.value = id
    }

    /**
     * 语音合成（底层调用后端 /voice/synth）
     * @param text 文本
     * @param voiceId 指定音色 voiceId（不传则用当前 activeVoiceId）
     * @param preview true=试听，不扣积分、不存历史
     * @returns 合成音频地址
     */
    const synth = async (text: string, voiceId?: string, preview = false, prompt?: string, speechRate?: number): Promise<string> => {
      const vid = voiceId || activeVoiceId.value
      if (!vid) throw new Error('请先选择音色')
      return await synthApi({ text, voiceId: vid, preview, prompt, speechRate })
    }

    const deleteMyVoice = async (id: string) => {
      const item = myVoices.value.find((x) => x.id === id)
      if (item?.taskId != null) await deleteVoice(item.taskId)
      myVoices.value = myVoices.value.filter((x) => x.id !== id)
      ensureActiveVoice()
    }
    const setDefaultVoiceAction = async (id: string) => {
      const item = myVoices.value.find((x) => x.id === id)
      if (item?.taskId != null) await setDefaultVoice(item.taskId)
      myVoices.value.forEach((v) => (v.def = v.id === id))
    }
    const renameVoiceAction = async (id: string, name: string) => {
      const item = myVoices.value.find((x) => x.id === id)
      if (item?.taskId != null) await renameVoice(item.taskId, name)
      const v = myVoices.value.find((x) => x.id === id)
      if (v) v.name = name
    }
    const addSynthHistory = (item: Omit<ISynthHistoryItem, 'id'>) => {
      synthHistory.value.unshift({ id: Date.now(), ...item })
    }
    const deleteHistoryItem = async (id: number | string) => {
      await deleteSynthHistoryApi(id)
      synthHistory.value = synthHistory.value.filter((x) => x.id !== id)
    }

    return {
      myVoices,
      platformVoices,
      synthHistory,
      activeVoiceId,
      refreshVoice,
      refreshMyVoices,
      refreshPlatformVoices,
      refreshHistory,
      setActiveVoice,
      synth,
      deleteMyVoice,
      setDefaultVoice: setDefaultVoiceAction,
      renameVoice: renameVoiceAction,
      addSynthHistory,
      deleteHistoryItem,
    }
  },
  {
    persist: {
      // 仅持久化当前选中的音色，列表/历史均来自后端
      paths: ['activeVoiceId'],
    },
  },
)
