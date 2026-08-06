

declare global {
  interface IResData<T> {
    code: number
    msg: string
    data: T
  }


  interface IUniUploadFileOptions {
    file?: File
    files?: UniApp.UploadFileOptionFiles[]
    filePath?: string
    name?: string
    formData?: any
  }

  interface IUserInfo {
    nickname?: string
    avatar?: string

    openid?: string
  }

  interface IUserToken {
    token: string
    refreshToken?: string
    refreshExpire?: number
  }
}


declare module '@uni-helper/vite-plugin-uni-pages' {
  interface UserPageMeta {

    type?: 'home'

    layout?: 'default' | false

    excludeLoginPath?: boolean
  }
}





declare global {
  declare namespace UniNamespace {

    type HideLoadingCompleteCallback = (res: GeneralCallbackResult) => void

    type HideLoadingFailCallback = (res: GeneralCallbackResult) => void

    type HideLoadingSuccessCallback = (res: GeneralCallbackResult) => void

    interface HideLoadingOption {

      complete?: HideLoadingCompleteCallback

      fail?: HideLoadingFailCallback
      test: UniNamespace.GeneralCallbackResult

      noConflict?: boolean

      success?: HideLoadingSuccessCallback
    }




    type HideToastCompleteCallback = (res: GeneralCallbackResult) => void

    type HideToastFailCallback = (res: GeneralCallbackResult) => void

    type HideToastSuccessCallback = (res: GeneralCallbackResult) => void
    interface HideToastOption {

      complete?: HideToastCompleteCallback

      fail?: HideToastFailCallback

      noConflict?: boolean

      success?: HideToastSuccessCallback
    }
  }
  interface Uni {

    // eslint-disable-next-line ts/method-signature-style
    hideLoading<T extends UniNamespace.HideToastOption = UniNamespace.HideToastOption>(options?: T): void

    // eslint-disable-next-line ts/method-signature-style
    hideToast<T extends UniNamespace.HideLoadingOption = UniNamespace.HideLoadingOption>(options?: T): void
  }
}

export {}
