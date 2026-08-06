import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getWorkCollectList, type IWorkCollectItem } from '@/api/workCollect'

export interface WorkItem {
  id: string
  title: string
  color: string
  prompt: string
  ratio?: string
  url?: string
}

export const useWorksStore = defineStore(
  'works',
  () => {

    const myWorks = ref<string[]>([])
    const collected = ref<string[]>([])
    const downloads = ref<string[]>([])


    const collectList = ref<IWorkCollectItem[]>([])
    const loadCollect = async () => {
      try {
        collectList.value = (await getWorkCollectList()) || []
      }
      catch (err) {
        console.error('加载收藏失败:', err)
        collectList.value = []
      }
    }


    const workMap = ref<Record<string, WorkItem>>({
      p1: { id: 'p1', title: '插画', color: '#22D386', prompt: '梦幻森林插画，治愈绿色调', ratio: '3:4' },
      p2: { id: 'p2', title: '海报', color: '#FF9F43', prompt: '夏日沙滩复古海报，暖橙阳光', ratio: '16:9' },
      p3: { id: 'p3', title: '头像', color: '#2F86FF', prompt: '极简线条情侣头像，清爽蓝色', ratio: '1:1' },
      p4: { id: 'p4', title: '壁纸', color: '#41E09A', prompt: '治愈系星空宇航员壁纸，夜空绿', ratio: '9:16' },
    })


    const toggleCollect = (id: string) => {
      const idx = collected.value.indexOf(id)
      if (idx > -1) {
        collected.value.splice(idx, 1)
      }
      else {
        collected.value.push(id)
      }
    }


    const downloadWork = (id: string) => {
      if (!downloads.value.includes(id)) {
        downloads.value.push(id)
      }
    }


    const deleteWork = (id: string) => {
      const idx = myWorks.value.indexOf(id)
      if (idx > -1) {
        myWorks.value.splice(idx, 1)
      }

      const cIdx = collected.value.indexOf(id)
      if (cIdx > -1)
        collected.value.splice(cIdx, 1)
      const dIdx = downloads.value.indexOf(id)
      if (dIdx > -1)
        downloads.value.splice(dIdx, 1)
    }


    const addGeneratedWork = (id: string, title: string, color: string, prompt: string, ratio?: string, url?: string) => {
      workMap.value[id] = { id, title, color, prompt, ratio, url }
      myWorks.value.push(id)
    }

    return {
      myWorks,
      collected,
      downloads,
      workMap,
      collectList,
      loadCollect,
      toggleCollect,
      downloadWork,
      deleteWork,
      addGeneratedWork,
    }
  },
  {
    persist: true,
  },
)
