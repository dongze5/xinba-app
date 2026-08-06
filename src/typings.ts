

export enum TestEnum {
  A = '1',
  B = '2',
}


export interface IUniUploadFileOptions {
  file?: File
  files?: UniApp.UploadFileOptionFiles[]
  filePath?: string
  name?: string
  formData?: any
}


export type RemoveLeadingSlash<S extends string> = S extends `/${infer Rest}` ? Rest : S


export type RemoveLeadingSlashFromUnion<T extends string> = T extends any ? RemoveLeadingSlash<T> : never
