import type { ContactDbRecord, ContactInsertData, ContactUpdateData, AppMetadata } from '../src/services/db/types'

/**
 * Electron API 定义
 */
export interface ElectronAPI {
  contactDb: {
    // 查询操作
    getByNickname: (nickname: string) => Promise<ContactDbRecord | null>
    getById: (id: number) => Promise<ContactDbRecord | null>
    getAll: (includeDeleted?: boolean) => Promise<ContactDbRecord[]>

    // 写入操作
    insert: (contact: ContactInsertData) => Promise<number>  // 返回新记录的 id
    update: (nickname: string, updates: ContactUpdateData) => Promise<void>
    delete: (nickname: string, soft?: boolean) => Promise<void>  // soft=true 软删除
    rename: (oldNickname: string, newNickname: string) => Promise<void>

    // 批量操作
    insertBatch: (contacts: ContactInsertData[]) => Promise<number[]>

    // 元数据操作
    getMetadata: (key: string) => Promise<string | null>
    setMetadata: (key: string, value: string) => Promise<void>
    getAllMetadata: () => Promise<AppMetadata[]>
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
  }
}
