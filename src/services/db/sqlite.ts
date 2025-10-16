import type { ContactDbRecord, ContactInsertData, ContactUpdateData } from './types'
import { decryptContactKey, encryptContactKey } from './crypto'

/**
 * 联系人密钥信息（用于内存 Map，与 contactService 兼容）
 */
export interface ContactKeyInfo {
  key: Uint8Array
  note: string
  createdAt: number
  lastUsedAt: number
  usageCount: number
  tags: string[]
}

/**
 * SQLite 存储服务（Renderer 进程）
 * 通过 IPC 与 Main 进程数据库交互
 */
class SqliteStorageService {
  /**
   * 从数据库加载所有联系人（用于 auth）
   * @param password 用户密码（用于解密密钥）
   * @returns 联系人 Map
   */
  async loadAllContacts(password: string): Promise<Map<string, ContactKeyInfo>> {
    const records: ContactDbRecord[] = await window.electron.contactDb.getAll(false)
    const contactMap = new Map<string, ContactKeyInfo>()

    for (const record of records) {
      try {
        // 解密联系人的密钥
        const decryptedKey = await decryptContactKey(
          {
            encryptedKey: record.encryptedKey,
            keyIv: record.keyIv,
            keySalt: record.keySalt,
          },
          password,
        )

        contactMap.set(record.nickname, {
          key: decryptedKey,
          note: record.note,
          createdAt: record.createdAt,
          lastUsedAt: record.lastUsedAt,
          usageCount: record.usageCount,
          tags: record.tags,
        })
      }
      catch (error) {
        console.error(`Failed to decrypt contact "${record.nickname}":`, error)
        // 跳过解密失败的联系人（可能密码错误）
      }
    }

    return contactMap
  }

  /**
   * 插入新联系人
   * @param nickname 昵称
   * @param key 密钥
   * @param password 用户密码（用于加密密钥）
   * @param note 备注
   * @param tags 标签
   * @returns 新记录的 ID
   */
  async insertContact(
    nickname: string,
    key: Uint8Array,
    password: string,
    note: string = '',
    tags: string[] = [],
  ): Promise<number> {
    // 加密密钥
    const encrypted = await encryptContactKey(key as Uint8Array<ArrayBuffer>, password)

    const insertData: ContactInsertData = {
      nickname,
      encryptedKey: encrypted.encryptedKey,
      keyIv: encrypted.keyIv,
      keySalt: encrypted.keySalt,
      note,
      tags,
    }

    return await window.electron.contactDb.insert(insertData)
  }

  /**
   * 更新联系人信息（不包括密钥）
   */
  async updateContact(
    nickname: string,
    updates: ContactUpdateData,
  ): Promise<void> {
    await window.electron.contactDb.update(nickname, updates)
  }

  /**
   * 删除联系人
   * @param nickname 昵称
   * @param soft 是否软删除
   */
  async deleteContact(nickname: string, soft: boolean = false): Promise<void> {
    await window.electron.contactDb.delete(nickname, soft)
  }

  /**
   * 重命名联系人
   */
  async renameContact(oldNickname: string, newNickname: string): Promise<void> {
    await window.electron.contactDb.rename(oldNickname, newNickname)
  }

  /**
   * 获取联系人信息（不含密钥）
   */
  async getContactInfo(nickname: string): Promise<ContactDbRecord | null> {
    return await window.electron.contactDb.getByNickname(nickname)
  }

  /**
   * 检查联系人是否存在
   */
  async contactExists(nickname: string): Promise<boolean> {
    const contact = await window.electron.contactDb.getByNickname(nickname)
    return contact !== null
  }
}

export const sqliteStorage = new SqliteStorageService()
