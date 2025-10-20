/// <reference types="vite/client" />
/// <reference path="./types/electron.d.ts" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent<object, object, any>
  export default component
}

// Vite 环境变量类型声明
interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string
  readonly VITE_APP_VERSION: string
  readonly VITE_ELECTRON_ENV: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Vite define 全局常量类型声明
declare const __IS_ELECTRON__: boolean
declare const __APP_VERSION__: string
declare const __BUILD_TIME__: string
