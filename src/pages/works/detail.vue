<script lang="ts" setup>
import { ref, computed } from 'vue'
import { useWorksStore } from '@/store/works'
import { storeToRefs } from 'pinia'
import { getHotWorkList } from '@/api/hotWork'
import { addWorkCollect, cancelWorkCollect, checkWorkCollected } from '@/api/workCollect'
import { tabbarStore } from '@/tabbar/store'

defineOptions({
  name: 'WorkDetail',
})

definePage({
  style: {
    navigationBarTitleText: '作品详情',
  },
})

const worksStore = useWorksStore()
const { workMap, collected } = storeToRefs(worksStore)

const workId = ref('')
const fromSource = ref('hot')

const hotWorkDetail = ref<Record<string, any> | null>(null)

const favedByApi = ref(false)


onLoad((options: Record<string, string | undefined>) => {
  if (options && options.id) {
    workId.value = options.id
    fromSource.value = options.from || 'hot'
  }


  uni.showShareMenu({
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline'],
  })


  if (fromSource.value === 'hot' && !uni.getStorageSync('pendingHotWork')) {
    getHotWorkList()
      .then((list) => {
        const found = (list || []).find(i => String(i.id) === workId.value)
        if (found) hotWorkDetail.value = { ...found, url: found.cover }
      })
      .catch(() => {})
  }


  if (fromSource.value === 'hot') {
    checkWorkCollected(workId.value, 'hot')
      .then((r) => { favedByApi.value = !!r })
      .catch(() => {})
  }
})


const workInfo = computed(() => {

  if (fromSource.value === 'hot') {
    const hw = uni.getStorageSync('pendingHotWork')
    if (hw) return hw

    if (hotWorkDetail.value) return hotWorkDetail.value
  }
  return workMap.value[workId.value]
})


onShareAppMessage(() => {
  const w = workInfo.value
  return {
    title: w?.title || '精彩作品',
    path: `/pages/works/detail?id=${workId.value}&from=${fromSource.value}`,
    imageUrl: w?.url || '',
  }
})


onShareTimeline(() => {
  const w = workInfo.value
  return {
    title: w?.title || '精彩作品',
    query: `id=${workId.value}&from=${fromSource.value}`,
    imageUrl: w?.url || '',
  }
})


const isFaved = computed(() => {
  if (fromSource.value === 'hot') return favedByApi.value
  return collected.value.includes(workId.value)
})


const subText = computed(() => {
  const src = fromSource.value
  if (src === 'myworks' || src === 'gen') return '我生成的作品'
  if (src === 'collected' || src === 'fav') return '我的收藏'
  return '热门作品'
})


const favBtnText = computed(() => {
  return isFaved.value ? '已收藏' : '收藏'
})


function copyPrompt() {
  const text = workInfo.value?.prompt || ''
  if (!text) return
  uni.setClipboardData({
    data: text,
    success: () => {
      uni.showToast({ title: '复制成功', icon: 'none' })
    }
  })
}


const handlePrimaryAction = () => {
  const src = fromSource.value
  const id = workId.value
  const work = workInfo.value
  if (!work) return

  if (src === 'myworks' || src === 'gen') {

    worksStore.downloadWork(id)
    uni.showToast({
      title: '已保存到相册',
      icon: 'success',
    })
  } else if (src === 'collected' || src === 'fav') {

    generateFromWork(work.prompt || work.title)
  } else {

    generateFromWork(work.prompt || work.title)
  }
}


const handleSecondaryAction = () => {
  const src = fromSource.value
  const id = workId.value
  const work = workInfo.value
  if (!work) return

  if (src === 'myworks' || src === 'gen') {

    uni.showModal({
      title: '提示',
      content: '确认要删除这件作品吗？',
      success: (res) => {
        if (res.confirm) {
          worksStore.deleteWork(id)
          uni.showToast({
            title: '已删除',
            icon: 'success',
          })
          setTimeout(() => {
            uni.navigateBack()
          }, 1000)
        }
      },
    })
  } else if (src === 'collected' || src === 'fav') {

    worksStore.toggleCollect(id)
    uni.showToast({
      title: '已取消收藏',
      icon: 'success',
    })
    setTimeout(() => {
      uni.navigateBack()
    }, 1000)
  } else {

    if (favedByApi.value) {
      cancelWorkCollect(id, 'hot')
        .then(() => {
          favedByApi.value = false
          if (collected.value.includes(id)) worksStore.toggleCollect(id)
          uni.showToast({ title: '已取消收藏', icon: 'none' })
        })
        .catch(() => uni.showToast({ title: '操作失败', icon: 'none' }))
    }
    else {
      addWorkCollect(id, 'hot')
        .then(() => {
          favedByApi.value = true
          if (!collected.value.includes(id)) worksStore.toggleCollect(id)
          uni.showToast({ title: '收藏成功', icon: 'none' })
        })
        .catch(() => uni.showToast({ title: '操作失败', icon: 'none' }))
    }
  }
}


const generateFromWork = (promptText: string) => {

  uni.setStorageSync('pendingPrompt', promptText)

  tabbarStore.setCurIdx(2)

  const pages = getCurrentPages()
  const idx = pages.findIndex(p => p.route === 'pages/index/index')
  if (idx >= 0) {
    uni.navigateBack({ delta: pages.length - 1 - idx })
  }
  else {

    uni.reLaunch({ url: '/pages/index/index?tab=2' })
  }
}


const handlePreview = () => {
  if (workInfo.value?.url) {
    uni.previewImage({
      urls: [workInfo.value.url],
      current: 0
    })
  } else {
    uni.showToast({
      title: '点击可唤起原图画廊全屏预览 🔍',
      icon: 'none'
    })
  }
}
</script>

<template>
  <view v-if="workInfo" class="min-h-screen bg-[#f5f7f9] pb-28">

    <view>

      <view
        class="w-full rounded-none flex items-center justify-center text-white text-lg font-bold overflow-hidden relative"
        :style="{
          aspectRatio: workInfo.ratio ? workInfo.ratio.replace(':', '/') : '1/1',
          backgroundColor: '#f5f7f9'
        }"
        @click="handlePreview"
      >

        <image
          v-if="workInfo.url"
          :src="workInfo.url"
          mode="widthFix"
          class="w-full"
        />

        <view v-else class="flex flex-col items-center gap-3 py-16 text-center text-[#8c9199]">
          <view class="i-carbon-image text-4xl opacity-80" />
          <span class="bg-black/10 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wider text-[#666]">
            {{ workInfo.ratio || '1:1' }} 画幅 · 点击预览
          </span>
        </view>
      </view>


      <view class="px-4">

        <view class="mt-4 rounded-xl bg-white p-5 border border-solid border-[#eef1f5]">
          <view class="flex items-center justify-between">
            <view class="min-w-0 pr-3 flex-1">
              <view class="flex items-center gap-2 flex-wrap">
                <text class="text-xl font-bold text-[#1a1a1a] leading-snug">{{ workInfo.title }}</text>
                <text class="text-[10px] text-[#8c9199] bg-[#f5f7f9] px-2 py-0.5 rounded-full font-medium">{{ subText }}</text>
              </view>
            </view>

            <button
              open-type="share"
              class="flex-shrink-0 flex items-center justify-center gap-1 px-3.5 h-8 rounded-full border border-solid border-[#22D386]/20 bg-white text-[#22D386] text-xs font-semibold active:bg-green-50/30 m-0 leading-none"
            >
              <view class="i-carbon-share text-[11px]" />
              分享
            </button>
          </view>
        </view>


        <view class="mt-3 rounded-xl bg-white p-5 border border-solid border-[#eef1f5]">
          <view class="flex items-center justify-between mb-3">
            <view class="text-xs font-bold text-[#8c9199]">生成提示词</view>
            <view
              v-if="workInfo.prompt"
              class="text-xs text-[#8c9199] font-semibold active:opacity-70 cursor-pointer flex items-center gap-0.5"
              @click="copyPrompt"
            >
              <view class="i-carbon-copy text-[11px]" />
              复制
            </view>
          </view>
          <view class="text-sm text-[#1a1a1a] leading-relaxed bg-[#f8f9fa] p-3 rounded-lg border border-solid border-[#f1f3f5] select-text">
            {{ workInfo.prompt || '暂无描述' }}
          </view>
        </view>
      </view>
    </view>


    <view
      class="fixed bottom-0 left-0 right-0 z-50 flex gap-3 bg-white border-t border-solid border-[#f0f2f5] px-4 pt-3"
      style="padding-bottom: calc(12px + env(safe-area-inset-bottom));"
    >

      <button
        class="flex-1 h-12 inline-flex items-center justify-center border border-solid border-[#e4e6eb] rounded-xl bg-white text-[15px] font-bold text-[#333] active:bg-gray-50 m-0"
        @click="handleSecondaryAction"
      >
        <template v-if="fromSource === 'myworks' || fromSource === 'gen'">删除</template>
        <template v-else-if="fromSource === 'collected' || fromSource === 'fav'">取消收藏</template>
        <template v-else>{{ favBtnText }}</template>
      </button>


      <button
        class="flex-1 h-12 inline-flex items-center justify-center rounded-xl bg-[#22D386] text-white text-[15px] font-bold active:opacity-90 border-none m-0"
        @click="handlePrimaryAction"
      >
        <template v-if="fromSource === 'myworks' || fromSource === 'gen'">下载</template>
        <template v-else-if="fromSource === 'collected' || fromSource === 'fav'">以此生成</template>
        <template v-else>以此生成</template>
      </button>
    </view>
  </view>

  <view v-else class="min-h-screen flex items-center justify-center bg-[#f5f7f9]">
    <view class="text-center text-sm text-[#8c9199]">作品未找到</view>
  </view>
</template>

<style scoped>
</style>
