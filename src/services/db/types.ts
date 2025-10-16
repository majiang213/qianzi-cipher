/**
 * 数据库中的联系人记录（包含加密字段）
 */
export interface ContactDbRecord {
  id: number                    // 主键
  nickname: string              // 昵称（唯一）
  encryptedKey: string          // Base64 编码的加密密钥
  keyIv: string                 // Base64 编码的 IV
  keySalt: string               // Base64 编码的 salt
  note: string                  // 备注
  createdAt: number             // 创建时间（毫秒时间戳）
  lastUsedAt: number            // 最后使用时间
  usageCount: number            // 使用次数
  tags: string[]                // 标签数组
  isDeleted: boolean            // 是否已删除
  updatedAt: number             // 最后更新时间
  version: number               // 数据版本
}

/**
 * 插入联系人时的数据结构
 */
export interface ContactInsertData {
  nickname: string
  encryptedKey: string
  keyIv: string
  keySalt: string
  note?: string
  tags?: string[]
}

/**
 * 更新联系人时的数据结构
 */
export interface ContactUpdateData {
  note?: string
  tags?: string[]
  lastUsedAt?: number
  usageCount?: number
}

/**
 * 应用元数据记录
 */
export interface AppMetadata {
  id: number
  metaKey: string
  metaValue: string
  createdAt: number
  updatedAt: number
}

/**
 * 加密后的联系人数据（用于 Renderer 层）
 */
export interface EncryptedContactData {
  encryptedKey: string
  keyIv: string
  keySalt: string
}
