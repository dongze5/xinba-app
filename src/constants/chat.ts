/**
 * 会话图标底色预设（规避紫色，保持高阶扁平调性）
 * 未命中预设的会话将根据名称哈希生成固定色
 */
export const CHAT_COLOR_MAP: Record<string, string> = {
  '智能创作助手': '#22D386',
  '文案写作': '#FF9F43',
  '智能翻译': '#2F86FF',
  '旅行规划师': '#FF6B6B',
  '绘画工坊': '#41E09A',
  '知识百科': '#18C97A',
  '策划脑暴': '#FF6B6B',
  '周易八卦': '#E5B26E',
}

/**
 * 根据会话名称获取对应颜色
 * 优先使用预设色，未命中则根据名称哈希生成固定色
 */
export function getChatColor(name: string, fallback = '#aab0b8'): string {
  if (CHAT_COLOR_MAP[name])
    return CHAT_COLOR_MAP[name]
  const hash = Math.abs(name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0))
  return fallback === '#aab0b8' ? `hsl(${hash % 360}, 75%, 60%)` : fallback
}

/**
 * 会话图标底色渐变预设（在纯色基础上升级为彩色渐变圆，色系与 CHAT_COLOR_MAP 一致）
 */
export const CHAT_GRADIENT_MAP: Record<string, string> = {
  '智能创作助手': 'linear-gradient(135deg, #2BE08F 0%, #18C97A 100%)',
  '文案写作': 'linear-gradient(135deg, #FFB056 0%, #FF8A3D 100%)',
  '智能翻译': 'linear-gradient(135deg, #4F9FFF 0%, #2F86FF 100%)',
  '旅行规划师': 'linear-gradient(135deg, #FF8A8A 0%, #FF6B6B 100%)',
  '绘画工坊': 'linear-gradient(135deg, #5FE0AC 0%, #41E09A 100%)',
  '知识百科': 'linear-gradient(135deg, #2FD08F 0%, #18C97A 100%)',
  '策划脑暴': 'linear-gradient(135deg, #FF8A8A 0%, #FF6B6B 100%)',
  '周易八卦': 'linear-gradient(135deg, #F2C587 0%, #E5B26E 100%)',
}

/**
 * 根据会话名称获取对应渐变背景
 * 优先使用预设渐变，未命中则按名称哈希生成同色系双档渐变
 */
export function getChatGradient(name: string): string {
  if (CHAT_GRADIENT_MAP[name])
    return CHAT_GRADIENT_MAP[name]
  const hash = Math.abs(name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0))
  const h = hash % 360
  return `linear-gradient(135deg, hsl(${h}, 75%, 65%) 0%, hsl(${h}, 75%, 52%) 100%)`
}
