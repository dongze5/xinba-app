<script setup lang="ts">
import { computed } from 'vue'

import { customTabbarEnable, needHideNativeTabbar, tabbarCacheEnable } from './config'
import { tabbarList, tabbarStore } from './store'
import TabbarItem from './TabbarItem.vue'


// #ifdef MP-WEIXIN

defineOptions({
  virtualHost: true,
})
// #endif

const curIdx = computed(() => tabbarStore.curIdx)


function handleClickBulge() {
  uni.showToast({
    title: '点击了中间的鼓包tabbarItem',
    icon: 'none',
  })
}

function handleClick(index: number) {
  const list = tabbarList.value
  if (!list[index]) {
    return
  }
  if (list[index].isBulge) {
    handleClickBulge()
    return
  }
  tabbarStore.setCurIdx(index)
}
// #ifndef MP-WEIXIN || MP-ALIPAY

onLoad(() => {

  needHideNativeTabbar
  && uni.hideTabBar({
    fail(err) {
      console.log('hideTabBar fail: ', err)
    },
    success(res) {

    },
  })
})
// #endif

// #ifdef MP-ALIPAY
onMounted(() => {

  customTabbarEnable
  && uni.hideTabBar({
    fail(err) {
      console.log('hideTabBar fail: ', err)
    },
    success(res) {

    },
  })
})
// #endif
const activeColor = '#ffffff'
const inactiveColor = '#aab0b8'
function getColorByIndex(index: number) {
  return curIdx.value === index ? activeColor : inactiveColor
}
</script>

<template>
  <view v-if="customTabbarEnable" class="fixed-tabbar-container" @touchmove.stop.prevent>
    <view class="tabbar-float">

      <view
        class="active-indicator"
        :style="{
          transform: `translateX(${curIdx * 100}%)`
        }"
      />

      <view
        v-for="(item, index) in tabbarList" :key="index"
        class="tab-item"
        :style="{
          color: getColorByIndex(index)
        }"
        @click="handleClick(index)"
      >
        <TabbarItem :item="item" :index="index" class="relative text-center z-10" />
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.fixed-tabbar-container {
  position: fixed;
  bottom: 28px;
  left: 0;
  right: 0;
  z-index: 1000;
  display: flex;
  justify-content: center;
}

.tabbar-float {
  width: 90%;
  height: 62px;
  background: #ffffff;
  border-radius: 30px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  display: flex;
  align-items: center;
  padding: 4px 6px;
  box-sizing: border-box;
  position: relative;
}

.active-indicator {
  position: absolute;
  left: 6px;
  top: 4px;
  width: calc((100% - 12px) / 5);
  height: calc(100% - 8px);
  background: #22D386;
  border-radius: 24px;
  box-shadow: 0 6px 14px rgba(34, 211, 134, 0.4);
  z-index: 1;

  transition: transform 0.38s cubic-bezier(0.25, 1, 0.33, 1);
  will-change: transform;
}

.tab-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  border-radius: 24px;

  transition: color 0.3s ease-in-out;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
  z-index: 10;
}
</style>
