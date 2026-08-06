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

  id: string

  taskId?: number
  name: string
  def: boolean

  demoAudio?: string

  status?: string
}
export interface IPlatformVoice {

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

  prompt?: string

  speechRate?: number

  audioUrl?: string
}

export const useVoiceStore = defineStore(
  'voice',
  () => {
    const myVoices = ref<IVoiceItem[]>([])

    const platformVoices = ref<IPlatformVoice[]>([])
    const synthHistory = ref<ISynthHistoryItem[]>([])
    const activeVoiceId = ref<string>('')

    const refreshMyVoices = async () => {
      const res = await listMyVoices()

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

      paths: ['activeVoiceId'],
    },
  },
)
