import { http } from '@/http/http'

export interface IFoo {
  id: number
  name: string
}

export function foo() {
  return http.Get<IFoo>('/foo', {
    params: {
      name: '测试',
      page: 1,
      pageSize: 10,
    },
  })
}

export interface IFooItem {
  id: string
  name: string
}


export async function getFooAPI(name: string) {
  return await http.get<IFooItem>('/foo', { name })
}

export function getFooAPI2(name: string) {
  return http.get<IFooItem>('/foo', { name }, { 'Content-Type-100': '100' })
}


export function postFooAPI(name: string) {
  return http.post<IFooItem>('/foo', { name })
}

export function postFooAPI2(name: string) {
  return http.post<IFooItem>('/foo', { name }, { a: 1, b: 2 })
}

export function postFooAPI3(name: string) {
  return http.post<IFooItem>('/foo', { name }, { a: 1, b: 2 }, { 'Content-Type-100': '100' })
}
