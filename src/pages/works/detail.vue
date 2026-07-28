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
// 热门作品无本地透传时，按 id 从后端全量列表定位（保证分享链接跨设备可打开）
const hotWorkDetail = ref<Record<string, any> | null>(null)
// hot 来源是否已收藏（来自接口，区别于本地兜底 collected）
const favedByApi = ref(false)

// 读取路由参数
onLoad((options: Record<string, string | undefined>) => {
  if (options && options.id) {
    workId.value = options.id
    fromSource.value = options.from || 'hot'
  }

  // 开启右上角「...」菜单的转发 / 分享到朋友圈能力
  uni.showShareMenu({
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline'],
  })

  // hot 来源但首页未透传（如他人分享链接打开）：从后端拉全量再按 id 定位
  if (fromSource.value === 'hot' && !uni.getStorageSync('pendingHotWork')) {
    getHotWorkList()
      .then((list) => {
        const found = (list || []).find(i => String(i.id) === workId.value)
        if (found) hotWorkDetail.value = { ...found, url: found.cover }
      })
      .catch(() => {})
  }

  // hot 来源：从接口检查是否已收藏，初始化按钮状态
  if (fromSource.value === 'hot') {
    checkWorkCollected(workId.value, 'hot')
      .then((r) => { favedByApi.value = !!r })
      .catch(() => {})
  }
})

// 获取作品数据
const workInfo = computed(() => {
  // 热门作品来源：优先用首页透传的 hotWork 对象（后端动态配置）
  if (fromSource.value === 'hot') {
    const hw = uni.getStorageSync('pendingHotWork')
    if (hw) return hw
    // 透传缺失（分享链接打开）时回退到按 id 远程定位的数据
    if (hotWorkDetail.value) return hotWorkDetail.value
  }
  return workMap.value[workId.value]
})

// 微信转发（点「分享」按钮 open-type="share" 或右上角「...」菜单触发）
onShareAppMessage(() => {
  const w = workInfo.value
  return {
    title: w?.title || '精彩作品',
    path: `/pages/works/detail?id=${workId.value}&from=${fromSource.value}`,
    imageUrl: w?.url || '',
  }
})

// 分享到朋友圈
onShareTimeline(() => {
  const w = workInfo.value
  return {
    title: w?.title || '精彩作品',
    query: `id=${workId.value}&from=${fromSource.value}`,
    imageUrl: w?.url || '',
  }
})

// 判断是否已收藏（hot 来源以接口状态为准，其余以本地兜底为准）
const isFaved = computed(() => {
  if (fromSource.value === 'hot') return favedByApi.value
  return collected.value.includes(workId.value)
})

// 来源文案展示
const subText = computed(() => {
  const src = fromSource.value
  if (src === 'myworks' || src === 'gen') return '我生成的作品'
  if (src === 'collected' || src === 'fav') return '我的收藏'
  return '热门作品'
})

// 收藏按钮状态
const favBtnText = computed(() => {
  return isFaved.value ? '已收藏' : '收藏'
})

// 复制提示词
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

// 收藏/下载/以此生成 (右侧主按钮操作)
const handlePrimaryAction = () => {
  const src = fromSource.value
  const id = workId.value
  const work = workInfo.value
  if (!work) return

  if (src === 'myworks' || src === 'gen') {
    // 动作：下载
    worksStore.downloadWork(id)
    uni.showToast({
      title: '已保存到相册',
      icon: 'success',
    })
  } else if (src === 'collected' || src === 'fav') {
    // 动作：以此生成
    generateFromWork(work.prompt || work.title)
  } else {
    // 动作：hot 以此生成（设为主操作）
    generateFromWork(work.prompt || work.title)
  }
}

// 删除/取消收藏/收藏与取消收藏 (左侧次级按钮操作)
const handleSecondaryAction = () => {
  const src = fromSource.value
  const id = workId.value
  const work = workInfo.value
  if (!work) return

  if (src === 'myworks' || src === 'gen') {
    // 动作：删除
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
    // 动作：取消收藏
    worksStore.toggleCollect(id)
    uni.showToast({
      title: '已取消收藏',
      icon: 'success',
    })
    setTimeout(() => {
      uni.navigateBack()
    }, 1000)
  } else {
    // 动作：hot 收藏/取消收藏（设为次操作）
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

// 携带提示词跳转到生图
const generateFromWork = (promptText: string) => {
  // 跨页面传值
  uni.setStorageSync('pendingPrompt', promptText)
  // 先切到生图 Tab（全局 store，不重建首页，保留首页滚动位置）
  tabbarStore.setCurIdx(2)
  // 回到已存在的首页实例，关闭所有二级页；首页不重建，滚动状态完整保留
  const pages = getCurrentPages()
  const idx = pages.findIndex(p => p.route === 'pages/index/index')
  if (idx >= 0) {
    uni.navigateBack({ delta: pages.length - 1 - idx })
  }
  else {
    // 首页不在栈中（极少见，如冷启动分享直进详情），退回重建方案
    uni.reLaunch({ url: '/pages/index/index?tab=2' })
  }
}

// 预览大图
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
    <!-- 主体区域 -->
    <view>
      <!-- 大图定格撑满展示区 (去除了原渐变色和阴影，保持扁平纯色) -->
      <view
        class="w-full rounded-none flex items-center justify-center text-white text-lg font-bold overflow-hidden relative"
        :style="{
          aspectRatio: workInfo.ratio ? workInfo.ratio.replace(':', '/') : '1/1',
          backgroundColor: '#f5f7f9'
        }"
        @click="handlePreview"
      >
        <!-- A. 若有真实图片，使用 widthFix 宽度撑满，高度自适应展示 -->
        <image
          v-if="workInfo.url"
          :src="workInfo.url"
          mode="widthFix"
          class="w-full"
        />
        <!-- B. 暂无图片地址时，展示直角极简微缩标识 -->
        <view v-else class="flex flex-col items-center gap-3 py-16 text-center text-[#8c9199]">
          <view class="i-carbon-image text-4xl opacity-80" />
          <span class="bg-black/10 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wider text-[#666]">
            {{ workInfo.ratio || '1:1' }} 画幅 · 点击预览
          </span>
        </view>
      </view>

      <!-- 文字内容限制安全排版区 (重新锁定 mx-4 边距) -->
      <view class="px-4">
        <!-- 作品详情介绍卡片 (改为极细边框，精致排版) -->
        <view class="mt-4 rounded-xl bg-white p-5 border border-solid border-[#eef1f5]">
          <view class="flex items-center justify-between">
            <view class="min-w-0 pr-3 flex-1">
              <view class="flex items-center gap-2 flex-wrap">
                <text class="text-xl font-bold text-[#1a1a1a] leading-snug">{{ workInfo.title }}</text>
                <text class="text-[10px] text-[#8c9199] bg-[#f5f7f9] px-2 py-0.5 rounded-full font-medium">{{ subText }}</text>
              </view>
            </view>
            <!-- 分享作品：调起微信转发（open-type=share 触发 onShareAppMessage） -->
            <button
              open-type="share"
              class="flex-shrink-0 flex items-center justify-center gap-1 px-3.5 h-8 rounded-full border border-solid border-[#22D386]/20 bg-white text-[#22D386] text-xs font-semibold active:bg-green-50/30 m-0 leading-none"
            >
              <view class="i-carbon-share text-[11px]" />
              分享
            </button>
          </view>
        </view>

        <!-- 提示词展示卡片 (增加微凹背景包裹，提供快捷复制) -->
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

    <!-- 底部操作按钮 (按钮圆角微调为更精致的 rounded-xl) -->
    <view 
      class="fixed bottom-0 left-0 right-0 z-50 flex gap-3 bg-white border-t border-solid border-[#f0f2f5] px-4 pt-3"
      style="padding-bottom: calc(12px + env(safe-area-inset-bottom));"
    >
      <!-- 次级操作按钮 -->
      <button
        class="flex-1 h-12 inline-flex items-center justify-center border border-solid border-[#e4e6eb] rounded-xl bg-white text-[15px] font-bold text-[#333] active:bg-gray-50 m-0"
        @click="handleSecondaryAction"
      >
        <template v-if="fromSource === 'myworks' || fromSource === 'gen'">删除</template>
        <template v-else-if="fromSource === 'collected' || fromSource === 'fav'">取消收藏</template>
        <template v-else>{{ favBtnText }}</template>
      </button>

      <!-- 主级操作按钮 -->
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
