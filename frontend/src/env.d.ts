/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string
  readonly VITE_APP_NAME?: string
  /** 构建时标记发布来源：root = 旧根发布，ranger = 分站 /ranger/ 发布。 */
  readonly VITE_RELEASE_SOURCE?: 'root' | 'ranger' | string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
