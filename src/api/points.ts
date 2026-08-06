import { http } from '@/http/http'


export interface ICreateOrderRes {

  signData: string
  paySig: string
  signature: string
  mode: 'short_series_goods' | 'short_series_coin'
  outTradeNo: string
}


export interface IPointsLedgerItem {
  ledgerId: string
  userId: string
  type: 'recharge' | 'consume'
  points: number
  balance: number
  title: string
  refOrderNo: string

  consumeType?: string

  tokens?: number

  modelName?: string

  conversationId?: string

  createTime: number | string
}


export interface IPackageItem {
  productId: string
  packageName: string
  points: number

  price: number
  sort: number
}


export interface IRechargeRecord {
  orderId: string

  outTradeNo: string
  productId: string

  points: number

  amount: number
  status: string

  transactionId: string

  payTime: number | string
  createTime: number | string
}


export function getPointsPackages() {
  return http.get<IPackageItem[]>('/points/packages')
}


export function createPointsOrder(productId: string, code: string) {
  return http.post<ICreateOrderRes>('/points/order/create', { productId, code })
}


export function repayPointsOrder(outTradeNo: string, code: string) {
  return http.post<ICreateOrderRes>('/points/order/repay', { outTradeNo, code })
}


export function getPointsBalance() {
  return http.get<{ points: number }>('/points/balance')
}

export interface IPageResult<T> {
  rows: T[]
  total: number
}


export function getPointsLedger(params?: { pageNum?: number, pageSize?: number }) {
  return http.get<IPointsLedgerItem[] | IPageResult<IPointsLedgerItem>>('/points/ledger', params)
}


export function getRechargeRecords(params?: { pageNum?: number, pageSize?: number }) {
  return http.get<IRechargeRecord[] | IPageResult<IRechargeRecord>>('/points/order/list', params)
}


export function getPointsOrderStatus(outTradeNo: string) {
  return http.get<{ status: string }>('/points/order/status', { outTradeNo })
}
