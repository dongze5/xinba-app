import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface IVoiceItem {
  id: number | string
  name: string
  def: boolean
}
export interface IPlatformVoice {
  id: string
  name: string
  desc: string
}
export interface ISynthHistoryItem {
  id: number | string
  voiceId: number | string
  voiceName: string
  text: string
  time: string
}

// 本地 demo 数据——后端 voice 模块就绪后，将下方各 action 内的 demo 分支替换为 src/api/voice 的真实调用即可
const DEMO_MY_VOICES: IVoiceItem[] = [
  { id: 1, name: '我的声音', def: false },
  { id: 2, name: '旅行 vlog 配音', def: false },
]
const DEMO_PLATFORM_VOICES: IPlatformVoice[] = [
  { id: 'plat_yunxi', name: '云希', desc: '温柔女声' },
  { id: 'plat_yunmeng', name: '云小梦', desc: '甜美女声' },
  { id: 'plat_yuntao', name: '云涛', desc: '沉稳男声' },
]
const DEMO_HISTORY: ISynthHistoryItem[] = [
  { id: 101, voiceId: 1, voiceName: '我的声音', text: '今天天气真好，我们一起去公园散步吧。', time: '今天 10:24' },
]

export const useVoiceStore = defineStore(
  'voice',
  () => {
    const myVoices = ref<IVoiceItem[]>(DEMO_MY_VOICES.map(v => ({ ...v })))
    // 平台音色为静态配置，不持久化（始终以最新配置为准）
    const platformVoices = ref<IPlatformVoice[]>(DEMO_PLATFORM_VOICES.map(v => ({ ...v })))
    const synthHistory = ref<ISynthHistoryItem[]>(DEMO_HISTORY.map(v => ({ ...v })))
    const activeVoiceId = ref<number | string>(1)

    // 真实接入时替换为 listMyVoices() 等
    const refreshMyVoices = async () => {
      // const res = await listMyVoices(); myVoices.value = res
    }
    const refreshPlatformVoices = async () => {
      // const res = await listPlatformVoices(); platformVoices.value = res
    }
    const refreshHistory = async () => {
      // const res = await listSynthHistory(); synthHistory.value = res
    }
    const refreshVoice = async () => {
      await Promise.all([refreshMyVoices(), refreshPlatformVoices(), refreshHistory()])
    }

    const setActiveVoice = (id: number | string) => {
      activeVoiceId.value = id
    }
    const addMyVoice = (name: string, def: boolean) => {
      if (def) myVoices.value.forEach(v => (v.def = false))
      const id = Date.now()
      myVoices.value.push({ id, name, def })
      if (def) activeVoiceId.value = id
    }
    const deleteMyVoice = (id: number | string) => {
      myVoices.value = myVoices.value.filter(v => v.id !== id)
      if (activeVoiceId.value === id) {
        activeVoiceId.value = platformVoices.value[0]?.id as number | string
      }
    }
    const setDefaultVoice = (id: number | string) => {
      myVoices.value.forEach(v => (v.def = v.id === id))
    }
    const renameVoice = (id: number | string, name: string) => {
      const v = myVoices.value.find(x => x.id === id)
      if (v) v.name = name
    }
    const addSynthHistory = (item: Omit<ISynthHistoryItem, 'id'>) => {
      synthHistory.value.unshift({ id: Date.now(), ...item })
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
      addMyVoice,
      deleteMyVoice,
      setDefaultVoice,
      renameVoice,
      addSynthHistory,
    }
  },
  {
    persist: {
      paths: ['myVoices', 'synthHistory', 'activeVoiceId'],
    },
  },
)
