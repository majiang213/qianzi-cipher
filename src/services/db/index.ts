/**
 * 数据库服务统一导出
 */

export { sqliteStorage } from './sqlite'
export { encryptContactKey, decryptContactKey } from './crypto'
export type {
  ContactDbRecord,
  ContactInsertData,
  ContactUpdateData,
  AppMetadata,
  EncryptedContactData,
} from './types'
export type { ContactKeyInfo } from './sqlite'
