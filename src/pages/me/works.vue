<script lang="ts" setup>
import { ref, computed } from 'vue'
import { useWorksStore } from '@/store/works'
import { storeToRefs } from 'pinia'
import { getHotWorkList, type IHotWorkItem } from '@/api/hotWork'
import { getWorkCollectList, type IWorkCollectItem } from '@/api/workCollect'

defineOptions({
  name: 'WorksPage',
})

definePage({
  style: {
    navigationBarTitleText: '作品列表',
  },
})

const worksStore = useWorksStore()
const { workMap, myWorks, collected, downloads } = storeToRefs(worksStore)

// 热门作品（查看更多页）：调全量接口，展示所有启用项（首页仅截取前 5 条）
const hotList = ref<IHotWorkItem[]>([])
const loadHot = async () => {
  try {
    hotList.value = (await getHotWorkList()) || []
  }
  catch (err) {
    console.error('加载热门作品失败:', err)
    hotList.value = []
  }
}

// 收藏列表（灵感收藏页）：拉真实收藏接口（hot 类含标题/封面），合并本地生成图兜底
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

const pageType = ref('myworks')

// 页面加载解析类型
onLoad((options: Record<string, string | undefined>) => {
  if (options && options.type) {
    pageType.value = options.type
    let title = '作品列表'
    if (pageType.value === 'myworks') title = '我的作品'
    else if (pageType.value === 'collected' || pageType.value === 'fav') title = '灵感收藏'
    else if (pageType.value === 'downloads') title = '已下载'
    else if (pageType.value === 'hot') title = '热门作品'

    uni.setNavigationBarTitle({ title })
  }
  // 热门作品页拉取全量启用数据（首页仅截取前 5 条，这里展示所有）
  if (pageType.value === 'hot') {
    loadHot()
  }
  else if (pageType.value === 'collected' || pageType.value === 'fav') {
    loadCollect()
  }
})

// 返回页面时刷新（收藏/热门作品数据可能已变化）
onShow(() => {
  if (pageType.value === 'hot') loadHot()
  else if (pageType.value === 'collected' || pageType.value === 'fav') loadCollect()
})

// 根据类型过滤出要显示的 ID 列表（非 hot 类型仍走原有作品数据）
const displayIds = computed(() => {
  if (pageType.value === 'myworks') return myWorks.value
  if (pageType.value === 'collected' || pageType.value === 'fav') return collected.value
  if (pageType.value === 'downloads') return downloads.value
  return []
})

// 统一渲染列表（归一化为 {id,title,color,cover}），hot 取自接口，其余取自 workMap
const displayList = computed(() => {
  if (pageType.value === 'hot') {
    return hotList.value.map(i => ({
      id: String(i.id),
      title: i.title,
      color: i.color,
      cover: i.cover,
    }))
  }
  if (pageType.value === 'collected' || pageType.value === 'fav') {
    // 接口真实收藏（hot 类，含标题/封面）
    const fromApi = collectList.value.map(i => ({
      id: String(i.workId),
      title: i.title,
      color: i.color,
      cover: i.cover,
      workType: i.workType,
    }))
    // 本地生成图兜底（不在接口返回中的本地作品，当前生成图未落库）
    const localGen = collected.value
      .filter(id => workMap.value[id] && !collectList.value.some(c => c.workId === id))
      .map((id) => {
        const w = workMap.value[id]
        return { id: String(id), title: w.title, color: w.color, cover: w.cover, workType: 'image' }
      })
    return [...fromApi, ...localGen]
  }
  return displayIds.value
    .map((id) => {
      const w = workMap.value[id]
      return w ? { id: String(id), title: w.title, color: w.color, cover: w.cover } : null
    })
    .filter(Boolean) as { id: string; title?: string; color?: string; cover?: string }[]
})

// 空状态下的展示内容与操作
const emptyConfig = computed(() => {
  const cfg = {
    icon: 'i-carbon-image',
    title: '这里还什么都没有',
    sub: '快去创作或发现好图吧',
    btnText: '去生图',
    goTab: true,
    url: '/pages/gen/index',
  }

  if (pageType.value === 'hot') {
    cfg.title = '还没有热门作品'
    cfg.sub = '去首页看看推荐吧'
    cfg.btnText = '回首页'
    cfg.goTab = false
    cfg.url = '/pages/index/index'
  } else if (pageType.value === 'collected' || pageType.value === 'fav') {
    cfg.title = '还没有收藏'
    cfg.sub = '去发现页看看，遇到喜欢的就收藏吧'
    cfg.btnText = '去发现好图'
    cfg.goTab = false
    cfg.url = '/pages/me/works?type=hot'
  } else if (pageType.value === 'downloads') {
    cfg.title = '还没有下载任何作品'
    cfg.sub = '在作品里点「下载」即可保存到相册'
    cfg.btnText = '去我的作品'
    cfg.goTab = false
    cfg.url = '/pages/me/works?type=myworks'
  }

  return cfg
})

// 按钮引导跳转
const handleEmptyAction = () => {
  const cfg = emptyConfig.value
  if (cfg.goTab) {
    let tabIdx = 0
    if (cfg.url.includes('/pages/gen/index')) {
      tabIdx = 2
    } else if (cfg.url.includes('/pages/chat/index')) {
      tabIdx = 1
    } else if (cfg.url.includes('/pages/me/me')) {
      tabIdx = 3
    }
    uni.reLaunch({
      url: `/pages/index/index?tab=${tabIdx}`,
    })
  } else {
    uni.navigateTo({ url: cfg.url })
  }
}

// 查看详情页
const viewDetail = (id: string) => {
  // 热门作品：配置了外链则直接打开外链，否则进生图详情页
  if (pageType.value === 'hot') {
    const item = hotList.value.find(i => String(i.id) === id)
    if (item && item.url && /^https?:\/\//i.test(item.url)) {
      uni.navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(item.url)}` })
      return
    }
    if (item) {
      uni.setStorageSync('pendingHotWork', { ...item, url: item.cover })
    }
    uni.navigateTo({ url: `/pages/works/detail?id=${id}&from=hot` })
    return
  }
  // 收藏来源：hot 类收藏透传完整对象进详情（from=hot），生成图兜底走本地
  if (pageType.value === 'collected' || pageType.value === 'fav') {
    const item = collectList.value.find(c => c.workId === id)
    if (item && item.workType === 'hot') {
      uni.setStorageSync('pendingHotWork', { ...item, url: item.cover, id: item.workId })
      uni.navigateTo({ url: `/pages/works/detail?id=${id}&from=hot` })
      return
    }
    uni.navigateTo({ url: `/pages/works/detail?id=${id}&from=collected` })
    return
  }
  uni.navigateTo({
    url: `/pages/works/detail?id=${id}&from=${pageType.value}`,
  })
}

// 判断是否已被收藏（接口收藏 + 本地兜底）
const isFaved = (id: string) => collected.value.includes(id) || collectList.value.some(c => c.workId === id)
</script>

<template>
  <view class="min-h-screen bg-[#f5f7f9] px-4 py-4">
    <!-- 空状态展示 (高保真扁平) -->
    <view v-if="!displayList.length" class="flex flex-col items-center justify-center py-20 text-center">
      <view class="h-22 w-22 flex items-center justify-center rounded-[28px] bg-green-50 text-[#22D386] mb-6">
        <view :class="[emptyConfig.icon, 'inline-block text-4xl']" />
      </view>
      <view class="text-lg font-extrabold text-[#1a1a1a] mb-2">{{ emptyConfig.title }}</view>
      <view class="text-sm text-[#8c9199] mb-7 max-w-[220px] leading-relaxed">{{ emptyConfig.sub }}</view>
      <button
        class="h-11 px-7 rounded-[23px] bg-[#22D386] text-white text-[15px] font-bold shadow-sm inline-flex items-center gap-1.5 active:scale-95"
        @click="handleEmptyAction"
      >
        {{ emptyConfig.btnText }}
      </button>
    </view>

    <!-- 网格列表展示 -->
    <view v-else class="grid grid-cols-2 gap-3">
      <view
        v-for="item in displayList"
        :key="item.id"
        class="relative aspect-[4/7] flex flex-col items-center justify-end overflow-hidden rounded-2xl text-white text-xs font-semibold active:opacity-90 shadow-sm"
        :style="{ background: 'linear-gradient(135deg, ' + (item.color || '#22D386') + ', #ffe5db)' }"
        @click="viewDetail(item.id)"
      >
        <image
          v-if="item.cover"
          :src="item.cover"
          class="absolute inset-0 h-full w-full"
          mode="aspectFill"
        />
        <view
          v-if="item.cover"
          class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
        />
        <span class="relative z-10 mb-2 inline-block self-start rounded-lg bg-black/35 px-2 py-0.5 text-3 font-semibold text-white">
          {{ item.title }}
        </span>
        <!-- 收藏星星角标 -->
        <view
          v-if="isFaved(item.id)"
          class="absolute top-2 right-2 z-10 h-6 w-6 flex items-center justify-center rounded-full bg-black/35 text-[11px] text-yellow-400 font-bold"
        >
          ★
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
</style>
