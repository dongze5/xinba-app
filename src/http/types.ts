
export type CustomRequestOptions = UniApp.RequestOptions & {
  query?: Record<string, any>

  hideErrorToast?: boolean
} & IUniUploadFileOptions


export type CustomRequestOptions_ = Omit<CustomRequestOptions, 'url'>

export interface HttpRequestResult<T> {
  promise: Promise<T>
  requestTask: UniApp.RequestTask
}


export type IResponse<T = any> = {
  code: number
  data: T
  message: string
  [key: string]: any
} | {
  code: number
  data: T
  msg: string
  [key: string]: any
}


export interface PageParams {
  page: number
  pageSize: number
  [key: string]: any
}


export interface PageResult<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
}
