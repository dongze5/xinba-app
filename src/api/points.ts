import { http } from '@/http/http'

/** 创建充值订单返回：调起 wx.requestVirtualPayment 所需参数 */
export interface ICreateOrderRes {
  /** 已签名的紧凑 JSON 串，需原样透传给 wx.requestVirtualPayment 的 signData */
  signData: string
  paySig: string
  signature: string
  mode: 'short_series_goods' | 'short_series_coin'
  outTradeNo: string
}

/** 积分流水（后端返回格式） */
export interface IPointsLedgerItem {
  ledgerId: string
  userId: string
  type: 'recharge' | 'consume'
  points: number
  balance: number
  title: string
  refOrderNo: string
  /** 消费类型: chat=AI对话, image=AI生图 */
  consumeType?: string
  /** 消耗Tokens数 */
  tokens?: number
  /** 使用的模型名称 */
  modelName?: string
  /** 会话ID（AI对话关联的会话） */
  conversationId?: string
  /** 创建时间（后端返回时间戳数字或字符串） */
  createTime: number | string
}

/** 积分套餐（后端 sys_points_package 返回格式） */
export interface IPackageItem {
  productId: string
  packageName: string
  points: number
  /** 价格（单位：分），展示时需 /100 转元 */
  price: number
  sort: number
}

/** 充值记录（后端 sys_points_order 成功订单返回格式） */
export interface IRechargeRecord {
  orderId: string
  /** 商户订单号 */
  outTradeNo: string
  productId: string
  /** 充值积分数 */
  points: number
  /** 金额（单位：分），展示时需 /100 转元 */
  amount: number
  status: string
  /** 微信支付单号 */
  transactionId: string
  /** 支付成功时间（后端返回时间戳数字或字符串） */
  payTime: number | string
  createTime: number | string
}

/**
 * 查询上架中的积分套餐（充值弹窗展示用）
 */
export function getPointsPackages() {
  return http.get<IPackageItem[]>('/points/packages')
}

/**
 * 创建积分充值订单
 * @param productId 积分套餐道具ID，如 points_100
 * @param code 支付前 wx.login 获取的临时凭证，后端用它实时换取 session_key 做签名
 */
export function createPointsOrder(productId: string, code: string) {
  return http.post<ICreateOrderRes>('/points/order/create', { productId, code })
}

/**
 * 待支付订单继续支付（复用原订单重新签名）
 * @param outTradeNo 待支付订单的商户订单号
 * @param code 支付前 wx.login 获取的临时凭证
 */
export function repayPointsOrder(outTradeNo: string, code: string) {
  return http.post<ICreateOrderRes>('/points/order/repay', { outTradeNo, code })
}

/**
 * 查询当前用户积分余额
 */
export function getPointsBalance() {
  return http.get<{ points: number }>('/points/balance')
}

export interface IPageResult<T> {
  rows: T[]
  total: number
}

/**
 * 查询积分流水（支持分页，兼容返回数组或分页对象 { rows, total }）
 */
export function getPointsLedger(params?: { pageNum?: number, pageSize?: number }) {
  return http.get<IPointsLedgerItem[] | IPageResult<IPointsLedgerItem>>('/points/ledger', params)
}

/**
 * 查询充值记录（仅成功订单，按支付时间倒序，支持分页）
 */
export function getRechargeRecords(params?: { pageNum?: number, pageSize?: number }) {
  return http.get<IRechargeRecord[] | IPageResult<IRechargeRecord>>('/points/order/list', params)
}

/**
 * 查询订单状态（支付后轮询确认到账）
 */
export function getPointsOrderStatus(outTradeNo: string) {
  return http.get<{ status: string }>('/points/order/status', { outTradeNo })
}
