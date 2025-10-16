/**
 * 数据库服务统一导出
 */

export { decryptContactKey, encryptContactKey } from './crypto'
export { sqliteStorage } from './sqlite'
export type { ContactKeyInfo } from './sqlite'
export type {
  AppMetadata,
  ContactDbRecord,
  ContactInsertData,
  ContactUpdateData,
  EncryptedContactData,
} from './types'
