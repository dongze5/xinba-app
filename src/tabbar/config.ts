import type { TabBar } from '@uni-helper/vite-plugin-uni-pages'
import type { CustomTabBarItem, NativeTabBarItem } from './types'


export const TABBAR_STRATEGY_MAP = {
  NO_TABBAR: 0,
  NATIVE_TABBAR: 1,
  CUSTOM_TABBAR: 2,
}





export const selectedTabbarStrategy = TABBAR_STRATEGY_MAP.NO_TABBAR



export const nativeTabbarList: NativeTabBarItem[] = [
  {
    iconPath: 'static/tabbar/home.png',
    selectedIconPath: 'static/tabbar/homeHL.png',
    pagePath: 'pages/index/index',
    text: '首页',
  },
  {
    iconPath: 'static/tabbar/chat.png',
    selectedIconPath: 'static/tabbar/chatHL.png',
    pagePath: 'pages/chat/index',
    text: '聊天',
  },
  {
    iconPath: 'static/tabbar/gen.png',
    selectedIconPath: 'static/tabbar/genHL.png',
    pagePath: 'pages/gen/index',
    text: '生图',
  },
  {
    iconPath: 'static/tabbar/voice.png',
    selectedIconPath: 'static/tabbar/voiceHL.png',
    pagePath: 'pages/voice/index',
    text: '声音',
  },
  {
    iconPath: 'static/tabbar/user.png',
    selectedIconPath: 'static/tabbar/userHL.png',
    pagePath: 'pages/me/me',
    text: '我的',
  },
]


export const customTabbarList: CustomTabBarItem[] = [
  {
    pagePath: 'pages/index/index',
    text: '首页',
    iconType: 'image',
    icon: '/static/tabbar/home.png',
    iconActive: '/static/tabbar/homeHL.png',
  },
  {
    pagePath: 'pages/chat/index',
    text: '聊天',
    iconType: 'image',
    icon: '/static/tabbar/chat.png',
    iconActive: '/static/tabbar/chatHL.png',
  },
  {
    pagePath: 'pages/gen/index',
    text: '生图',
    iconType: 'image',
    icon: '/static/tabbar/gen.png',
    iconActive: '/static/tabbar/genHL.png',
  },
  {
    pagePath: 'pages/voice/index',
    text: '声音',
    iconType: 'unocss',
    icon: 'i-my-icons-voice',
  },
  {
    pagePath: 'pages/me/me',
    text: '我的',
    iconType: 'image',
    icon: '/static/tabbar/user.png',
    iconActive: '/static/tabbar/userHL.png',
  },
]


export const tabbarCacheEnable
  = [TABBAR_STRATEGY_MAP.NATIVE_TABBAR, TABBAR_STRATEGY_MAP.CUSTOM_TABBAR].includes(selectedTabbarStrategy)


export const customTabbarEnable = true


export const needHideNativeTabbar = selectedTabbarStrategy === TABBAR_STRATEGY_MAP.CUSTOM_TABBAR

const _tabbarList = customTabbarEnable ? customTabbarList.map(item => ({ text: item.text, pagePath: item.pagePath })) : nativeTabbarList
export const tabbarList = customTabbarEnable ? customTabbarList : nativeTabbarList

const _tabbar: TabBar = {

  custom: selectedTabbarStrategy === TABBAR_STRATEGY_MAP.CUSTOM_TABBAR,
  color: '#999999',
  selectedColor: '#018d71',
  backgroundColor: '#F8F8F8',
  borderStyle: 'black',
  height: '50px',
  fontSize: '10px',
  iconWidth: '24px',
  spacing: '3px',
  list: _tabbarList as unknown as TabBar['list'],
}

export const tabBar = tabbarCacheEnable ? _tabbar : {}
