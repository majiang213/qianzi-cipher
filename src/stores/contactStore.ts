import type { ComputedRef } from 'vue'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { SecureChatService } from '@/services/secureChatService'

/**
 * 本地浏览器加密缓存联系人的对称密钥
 * @version 2.0
 * @author MJ
 * CreateTime: 2025-08-03 03:06
 * UpdateTime: 2025-01-25 (添加扩展信息字段)
 */

const STORAGE_KEY = 'encrypted_contacts_v2'

// 加密参数常量
const PBKDF2_ITERATIONS = 100_000 // PBKDF2 密钥派生迭代次数（OWASP 推荐最小值）
const AES_GCM_NONCE_LENGTH = 12 // AES-GCM nonce 长度（96 位标准）
const CHACHA20_NONCE_LENGTH = 12 // ChaCha20-Poly1305 nonce 长度（IETF 标准）
const DATA_VERSION = 2

type ResultStatus
  = | 'success'
    | 'fail'
    | 'access_denied'
    | 'null_user'
    | 'duplicate_user'

interface EncryptedPayload {
  version: number
  encryptedData: string // base64
  iv: string
  salt: string
  iterations: number
}

interface ContactInfo {
  key: Uint8Array
  note: string // 备注
  createdAt: number // 创建时间戳
  lastUsedAt: number // 最后使用时间戳
  usageCount: number // 使用次数
  tags: string[] // 标签
}

/**
 * 存储格式的联系人信息（序列化后，key 为 hex 字符串）
 */
interface StoredContactInfo {
  key: string // hex 格式的密钥
  note?: string
  createdAt?: number
  lastUsedAt?: number
  usageCount?: number
  tags?: string[]
}

function base64Encode(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  return btoa(String.fromCharCode(...bytes))
}

function base64Decode(str: string): ArrayBuffer {
  const binary = atob(str)
  const buf = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    buf[i] = binary.charCodeAt(i)
  }
  return buf.buffer
}

export const useContactStore = defineStore('contact', () => {
  const unlocked = ref(false)
  const password = ref('')
  const contactMap = ref(new Map<string, ContactInfo>())
  const localKeyCache = ref(localStorage.getItem(STORAGE_KEY))
  const currentContact = ref('')

  /**
   * 返回值是以下枚举值：'success' | 'fail' | 'access_denied'，
   * 失败是因为两次密码不一致，
   * 如果本地是空的，相当于第一次设置密码，直接设，
   * 如果本地有东西，设置密码肯定是修改密码，那必须得解锁才行
   * @param pass 密码
   * @param confirm 确认密码
   */
  async function setPassword(pass: string, confirm: string): Promise<ResultStatus> {
    const exists = localStorage.getItem(STORAGE_KEY)
    if (exists) {
      if (!unlocked.value)
        return 'access_denied'
      if (pass !== confirm)
        return 'fail'
      password.value = pass
      await save()
      return 'success'
    }
    else {
      if (pass !== confirm)
        return 'fail'
      password.value = pass
      unlocked.value = true
      contactMap.value.clear()
      await save()
      return 'success'
    }
  }

  /**
   * 返回值是以下枚举值：'success' | 'fail'，失败是因为密码错了或者本地根本就没有
   * @param pass
   */
  async function auth(pass: string): Promise<ResultStatus> {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw)
      return 'fail'

    try {
      const payload: EncryptedPayload = JSON.parse(raw)
      const salt = base64Decode(payload.salt)
      const iv = base64Decode(payload.iv)
      const encryptedData = base64Decode(payload.encryptedData)

      const pwKey = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(pass),
        { name: 'PBKDF2' },
        false,
        ['deriveKey'],
      )

      const derivedKey = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt,
          iterations: payload.iterations,
          hash: 'SHA-256',
        },
        pwKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt'],
      )

      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        derivedKey,
        encryptedData,
      )

      const json = new TextDecoder().decode(decrypted)
      const obj = JSON.parse(json)

      const map = new Map<string, ContactInfo>()

      // 格式：{dataVersion: 2, contacts: Record<string, StoredContactInfo>}
      for (const [k, v] of Object.entries(obj.contacts)) {
        const info = v as StoredContactInfo
        map.set(k, {
          key: SecureChatService.hexToUint8Array(info.key),
          note: info.note || '',
          createdAt: info.createdAt || Date.now(),
          lastUsedAt: info.lastUsedAt || Date.now(),
          usageCount: info.usageCount || 0,
          tags: info.tags || [],
        })
      }

      contactMap.value = map
      password.value = pass
      unlocked.value = true
      currentContact.value = map.keys().next().value ?? ''
      return 'success'
    }
    catch {
      return 'fail'
    }
  }

  /**
   * 把Pinia的状态存localStorage
   */
  async function save(): Promise<void> {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_NONCE_LENGTH))
    const iterations = PBKDF2_ITERATIONS

    const pwKey = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password.value),
      { name: 'PBKDF2' },
      false,
      ['deriveKey'],
    )

    const aesKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations,
        hash: 'SHA-256',
      },
      pwKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    )

    const contacts: Record<string, any> = {}
    for (const [k, v] of contactMap.value.entries()) {
      contacts[k] = {
        key: SecureChatService.uint8ArrayToHex(v.key),
        note: v.note,
        createdAt: v.createdAt,
        lastUsedAt: v.lastUsedAt,
        usageCount: v.usageCount,
        tags: v.tags,
      }
    }

    const obj = {
      dataVersion: DATA_VERSION,
      contacts,
    }

    const plaintext = new TextEncoder().encode(JSON.stringify(obj))
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plaintext)

    const payload: EncryptedPayload = {
      version: 1,
      encryptedData: base64Encode(encrypted),
      iv: base64Encode(iv),
      salt: base64Encode(salt),
      iterations,
    }
    const result = JSON.stringify(payload)
    localStorage.setItem(STORAGE_KEY, result)
    localKeyCache.value = result
  }

  /**
   * 获取对称密钥
   * @param nickname 联系人昵称
   */
  function getSecretKey(nickname: string): Uint8Array | 'access_denied' | 'null_user' {
    if (!unlocked.value)
      return 'access_denied'
    const info = contactMap.value.get(nickname)
    if (!info)
      return 'null_user'

    // 更新使用时间和次数
    info.lastUsedAt = Date.now()
    info.usageCount++

    return info.key
  }

  /**
   * 设置对称密钥
   * @param nickname 联系人昵称
   * @param key 密钥
   * @param note 备注（可选）
   */
  async function setSecretKey(nickname: string, key: Uint8Array, note: string = ''): Promise<ResultStatus> {
    if (!unlocked.value)
      return 'access_denied'
    if (contactMap.value.has(nickname))
      return 'duplicate_user'
    const now = Date.now()
    contactMap.value.set(nickname, {
      key,
      note,
      createdAt: now,
      lastUsedAt: now,
      usageCount: 0,
      tags: [],
    })
    await save()
    currentContact.value = nickname
    return 'success'
  }

  /**
   * 获取当前联系人列表
   */
  const getContactList: ComputedRef<string[] | 'access_denied'> = computed(() => {
    if (!unlocked.value)
      return 'access_denied'
    return Array.from(contactMap.value.keys()).sort()
  })

  /**
   * 重命名联系人
   * @param oldName 被重命名的人
   * @param newName 新名字
   */
  async function rename(oldName: string, newName: string): Promise<ResultStatus> {
    if (!unlocked.value)
      return 'access_denied'
    if (!contactMap.value.has(oldName))
      return 'null_user'
    if (contactMap.value.has(newName))
      return 'duplicate_user'
    const info = contactMap.value.get(oldName)!
    contactMap.value.delete(oldName)
    contactMap.value.set(newName, info)
    await save()
    return 'success'
  }

  /**
   * 删除联系人
   * @param nickname 联系人昵称
   */
  async function remove(nickname: string): Promise<ResultStatus> {
    if (!unlocked.value)
      return 'access_denied'
    if (!contactMap.value.has(nickname))
      return 'null_user'
    contactMap.value.delete(nickname)
    await save()
    return 'success'
  }

  /**
   * 返回现在的认证状态，是否解锁
   */
  const hasAuth: ComputedRef<boolean> = computed(() => unlocked.value)

  /**
   * 返回现在的缓存状态，本地是否没有密钥数据
   */
  const hasClear: ComputedRef<boolean> = computed(() => !localKeyCache.value)

  /**
   * 清空本地所有密钥数据
   */
  function clear(): void {
    localStorage.removeItem(STORAGE_KEY)
    localKeyCache.value = null
    contactMap.value.clear()
    unlocked.value = false
    password.value = ''
  }

  /**
   * 导出本地缓存的联系人密钥
   */
  function exportRaw(): string {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ?? ''
  }

  /**
   * 导入其他地方导出的缓存联系人密钥
   * @param payload
   */
  function importRaw(payload: string): 'success' | 'fail' {
    try {
      const parsed = JSON.parse(payload)
      if (
        typeof parsed === 'object'
        && typeof parsed.version === 'number'
        && typeof parsed.encryptedData === 'string'
        && typeof parsed.iv === 'string'
        && typeof parsed.salt === 'string'
        && typeof parsed.iterations === 'number'
      ) {
        localStorage.setItem(STORAGE_KEY, payload)
        return 'success'
      }
      return 'fail'
    }
    catch {
      return 'fail'
    }
  }

  /**
   * 获取联系人完整信息（不包含密钥）
   * @param nickname 联系人昵称
   */
  function getContactInfo(nickname: string): Omit<ContactInfo, 'key'> | 'access_denied' | 'null_user' {
    if (!unlocked.value)
      return 'access_denied'
    const info = contactMap.value.get(nickname)
    if (!info)
      return 'null_user'
    return {
      note: info.note,
      createdAt: info.createdAt,
      lastUsedAt: info.lastUsedAt,
      usageCount: info.usageCount,
      tags: info.tags,
    }
  }

  /**
   * 更新联系人备注
   * @param nickname 联系人昵称
   * @param note 新备注
   */
  async function updateNote(nickname: string, note: string): Promise<ResultStatus> {
    if (!unlocked.value)
      return 'access_denied'
    const info = contactMap.value.get(nickname)
    if (!info)
      return 'null_user'
    info.note = note
    await save()
    return 'success'
  }

  /**
   * 更新联系人标签
   * @param nickname 联系人昵称
   * @param tags 新标签数组
   */
  async function updateTags(nickname: string, tags: string[]): Promise<ResultStatus> {
    if (!unlocked.value)
      return 'access_denied'
    const info = contactMap.value.get(nickname)
    if (!info)
      return 'null_user'
    info.tags = tags
    await save()
    return 'success'
  }

  /**
   * 获取包含扩展信息的联系人列表
   */
  const getContactsWithInfo = computed(() => {
    if (!unlocked.value)
      return 'access_denied'
    return Array.from(contactMap.value.entries()).map(([nickname, info]) => ({
      nickname,
      note: info.note,
      createdAt: info.createdAt,
      lastUsedAt: info.lastUsedAt,
      usageCount: info.usageCount,
      tags: info.tags,
    }))
  })

  /**
   * 加密消息
   * @param message 要加密的消息
   * @param nickname 联系人昵称
   * @returns 加密结果
   */
  function encryptMessage(message: string, nickname: string): { success: boolean, ciphertext?: string, message?: string } {
    if (!unlocked.value) {
      return { success: false, message: '需要先解锁' }
    }

    const key = getSecretKey(nickname)
    if (key === 'access_denied') {
      return { success: false, message: '需要先解锁' }
    }
    if (key === 'null_user') {
      return { success: false, message: '联系人不存在' }
    }

    try {
      const { nonce, ciphertext } = SecureChatService.encryptByKeyAEAD(message, key)
      // 将 nonce 和 ciphertext 合并，nonce 在前
      const combined = new Uint8Array(nonce.length + ciphertext.length)
      combined.set(nonce, 0)
      combined.set(ciphertext, nonce.length)
      // 转换为 base64
      const result = base64Encode(combined)
      return { success: true, ciphertext: result }
    }
    catch (error) {
      console.error('加密失败:', error)
      return { success: false, message: '加密失败' }
    }
  }

  /**
   * 解密消息
   * @param ciphertext 要解密的密文（base64格式）
   * @param nickname 联系人昵称
   * @returns 解密结果
   */
  function decryptMessage(ciphertext: string, nickname: string): { success: boolean, plaintext?: string, message?: string } {
    if (!unlocked.value) {
      return { success: false, message: '需要先解锁' }
    }

    const key = getSecretKey(nickname)
    if (key === 'access_denied') {
      return { success: false, message: '需要先解锁' }
    }
    if (key === 'null_user') {
      return { success: false, message: '联系人不存在' }
    }

    try {
      // 从 base64 解码
      const combined = new Uint8Array(base64Decode(ciphertext))
      // nonce 是前 12 字节
      const nonceLength = CHACHA20_NONCE_LENGTH
      if (combined.length <= nonceLength) {
        return { success: false, message: '密文格式错误' }
      }
      const nonce = combined.slice(0, nonceLength)
      const encryptedData = combined.slice(nonceLength)
      // 解密
      const plaintext = SecureChatService.decryptByKeyAEAD(encryptedData, nonce, key) as string
      return { success: true, plaintext }
    }
    catch (error) {
      console.error('解密失败:', error)
      return { success: false, message: '解密失败，可能密文已损坏或使用了错误的联系人' }
    }
  }

  return {
    getSecretKey,
    setSecretKey,
    auth,
    setPassword,
    clear,
    getContactList,
    currentContact,
    rename,
    remove,
    hasAuth,
    hasClear,
    exportRaw,
    importRaw,
    getContactInfo,
    updateNote,
    updateTags,
    getContactsWithInfo,
    encryptMessage,
    decryptMessage,
  }
})
