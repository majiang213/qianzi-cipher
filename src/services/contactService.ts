import { sqliteStorage } from '@/services/db'
import { SecureChatService } from '@/services/secureChatService'

/**
 * 联系人管理服务
 * @version 3.0 (SQLite)
 * @author MJ
 * CreateTime: 2025-08-03 03:06
 * UpdateTime: 2025-01-26 (重构为 Service，使用 SQLite 存储)
 */

// 加密参数常量
const CHACHA20_NONCE_LENGTH = 12 // ChaCha20-Poly1305 nonce 长度（IETF 标准）

type ResultStatus
  = | 'success'
    | 'fail'
    | 'access_denied'
    | 'null_user'
    | 'duplicate_user'

interface ContactInfo {
  key: Uint8Array
  note: string // 备注
  createdAt: number // 创建时间戳
  lastUsedAt: number // 最后使用时间戳
  usageCount: number // 使用次数
  tags: string[] // 标签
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

/**
 * 联系人管理服务类
 */
class ContactService {
  private unlocked: boolean = false
  private password: string = ''
  private contactMap: Map<string, ContactInfo> = new Map()
  private currentContact: string = ''
  private hasContactsInDb: boolean = false // 数据库是否有联系人
  private initialized: boolean = false // 是否已初始化

  /**
   * 初始化服务（检查数据库是否有联系人）
   */
  async init(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      // 检查数据库是否有联系人记录
      const contacts = await window.electron.contactDb.getAll(false)
      this.hasContactsInDb = contacts.length > 0
      this.initialized = true
    }
    catch (error) {
      console.error('初始化联系人服务失败:', error)
      this.hasContactsInDb = false
      this.initialized = true
    }
  }

  /**
   * 设置密码（仅支持首次设置）
   */
  async setPassword(pass: string, confirm: string): Promise<ResultStatus> {
    if (pass !== confirm)
      return 'fail'

    // 首次设置密码
    this.password = pass
    this.unlocked = true
    this.contactMap.clear()

    return 'success'
  }

  /**
   * 认证（使用密码解锁）
   * 通过尝试解密数据来验证密码是否正确
   */
  async auth(pass: string): Promise<ResultStatus> {
    try {
      // 尝试用密码解密联系人数据
      const map = await sqliteStorage.loadAllContacts(pass)

      // 解密失败会抛出异常，如果走到这里说明密码正确
      if (map.size === 0) {
        // 数据库为空但没抛异常，说明确实没有联系人
        return 'fail'
      }

      this.contactMap = map
      this.password = pass
      this.unlocked = true
      this.currentContact = map.keys().next().value ?? ''
      return 'success'
    }
    catch (error) {
      // 解密失败说明密码错误
      console.error('认证失败（密码错误或数据损坏）:', error)
      return 'fail'
    }
  }

  /**
   * 获取对称密钥
   */
  getSecretKey(nickname: string): Uint8Array | 'access_denied' | 'null_user' {
    if (!this.unlocked)
      return 'access_denied'
    const info = this.contactMap.get(nickname)
    if (!info)
      return 'null_user'

    // 更新使用时间和次数
    const now = Date.now()
    info.lastUsedAt = now
    info.usageCount++

    // 异步更新数据库（不等待完成，避免阻塞）
    sqliteStorage.updateContact(nickname, {
      lastUsedAt: now,
      usageCount: info.usageCount,
    }).catch((error) => {
      console.error('更新使用统计失败:', error)
    })

    return info.key
  }

  /**
   * 设置对称密钥
   */
  async setSecretKey(nickname: string, key: Uint8Array, note: string = ''): Promise<ResultStatus> {
    if (!this.unlocked)
      return 'access_denied'
    if (this.contactMap.has(nickname))
      return 'duplicate_user'

    // 插入到数据库
    const now = Date.now()
    try {
      await sqliteStorage.insertContact(nickname, key, this.password, note, [])

      // 插入成功后更新内存 Map
      this.contactMap.set(nickname, {
        key,
        note,
        createdAt: now,
        lastUsedAt: now,
        usageCount: 0,
        tags: [],
      })

      this.currentContact = nickname
      this.hasContactsInDb = true // 更新数据库状态
      return 'success'
    }
    catch (error) {
      console.error('插入联系人失败:', error)
      return 'fail'
    }
  }

  /**
   * 获取当前联系人列表
   */
  getContactList(): string[] | 'access_denied' {
    if (!this.unlocked)
      return 'access_denied'
    return Array.from(this.contactMap.keys()).sort()
  }

  /**
   * 重命名联系人
   */
  async rename(oldName: string, newName: string): Promise<ResultStatus> {
    if (!this.unlocked)
      return 'access_denied'
    if (!this.contactMap.has(oldName))
      return 'null_user'
    if (this.contactMap.has(newName))
      return 'duplicate_user'

    try {
      // 更新数据库
      await sqliteStorage.renameContact(oldName, newName)

      // 更新内存 Map
      const info = this.contactMap.get(oldName)!
      this.contactMap.delete(oldName)
      this.contactMap.set(newName, info)

      return 'success'
    }
    catch (error) {
      console.error('重命名联系人失败:', error)
      return 'fail'
    }
  }

  /**
   * 删除联系人
   */
  async remove(nickname: string): Promise<ResultStatus> {
    if (!this.unlocked)
      return 'access_denied'
    if (!this.contactMap.has(nickname))
      return 'null_user'

    try {
      // 从数据库删除（硬删除）
      await sqliteStorage.deleteContact(nickname, false)

      // 从内存 Map 删除
      this.contactMap.delete(nickname)

      return 'success'
    }
    catch (error) {
      console.error('删除联系人失败:', error)
      return 'fail'
    }
  }

  /**
   * 返回现在的认证状态，是否解锁
   */
  get hasAuth(): boolean {
    return this.unlocked
  }

  /**
   * 返回是否是首次使用状态（数据库为空）
   * true: 数据库为空（未设置密码），显示"设置密码"
   * false: 数据库有联系人或已解锁，显示"解锁"或"修改密码"
   */
  get hasClear(): boolean {
    // 如果已解锁，不是 clear 状态
    if (this.unlocked) {
      return false
    }
    // 如果数据库有联系人，说明已设置过密码（应该显示"解锁"）
    if (this.hasContactsInDb) {
      return false
    }
    // 数据库为空且未解锁，才是 clear 状态（显示"设置密码"）
    return true
  }

  /**
   * 获取当前联系人
   */
  getCurrentContact(): string {
    return this.currentContact
  }

  /**
   * 设置当前联系人
   */
  setCurrentContact(nickname: string): void {
    this.currentContact = nickname
  }

  /**
   * 锁定（只清空内存数据，不删除数据库）
   */
  lock(): void {
    this.contactMap.clear()
    this.unlocked = false
    this.password = ''
    this.currentContact = ''
  }

  /**
   * 清空所有密钥数据（包括数据库）
   */
  async clear(): Promise<void> {
    try {
      // 删除所有联系人
      const contacts = await window.electron.contactDb.getAll(true)
      for (const contact of contacts) {
        await window.electron.contactDb.delete(contact.nickname, false)
      }

      // 清空内存状态
      this.contactMap.clear()
      this.unlocked = false
      this.password = ''
      this.hasContactsInDb = false
    }
    catch (error) {
      console.error('清空数据失败:', error)
    }
  }

  /**
   * 获取联系人完整信息（不包含密钥）
   */
  getContactInfo(nickname: string): Omit<ContactInfo, 'key'> | 'access_denied' | 'null_user' {
    if (!this.unlocked)
      return 'access_denied'
    const info = this.contactMap.get(nickname)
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
   */
  async updateNote(nickname: string, note: string): Promise<ResultStatus> {
    if (!this.unlocked)
      return 'access_denied'
    const info = this.contactMap.get(nickname)
    if (!info)
      return 'null_user'

    try {
      // 更新数据库
      await sqliteStorage.updateContact(nickname, { note })

      // 更新内存 Map
      info.note = note

      return 'success'
    }
    catch (error) {
      console.error('更新备注失败:', error)
      return 'fail'
    }
  }

  /**
   * 更新联系人标签
   */
  async updateTags(nickname: string, tags: string[]): Promise<ResultStatus> {
    if (!this.unlocked)
      return 'access_denied'
    const info = this.contactMap.get(nickname)
    if (!info)
      return 'null_user'

    try {
      // 更新数据库
      await sqliteStorage.updateContact(nickname, { tags })

      // 更新内存 Map
      info.tags = tags

      return 'success'
    }
    catch (error) {
      console.error('更新标签失败:', error)
      return 'fail'
    }
  }

  /**
   * 获取包含扩展信息的联系人列表
   */
  getContactsWithInfo(): Array<{
    nickname: string
    note: string
    createdAt: number
    lastUsedAt: number
    usageCount: number
    tags: string[]
  }> | 'access_denied' {
    if (!this.unlocked)
      return 'access_denied'
    return Array.from(this.contactMap.entries()).map(([nickname, info]) => ({
      nickname,
      note: info.note,
      createdAt: info.createdAt,
      lastUsedAt: info.lastUsedAt,
      usageCount: info.usageCount,
      tags: info.tags,
    }))
  }

  /**
   * 加密消息
   */
  encryptMessage(message: string, nickname: string): { success: boolean, ciphertext?: string, message?: string } {
    if (!this.unlocked) {
      return { success: false, message: '需要先解锁' }
    }

    const key = this.getSecretKey(nickname)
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
   */
  decryptMessage(ciphertext: string, nickname: string): { success: boolean, plaintext?: string, message?: string } {
    if (!this.unlocked) {
      return { success: false, message: '需要先解锁' }
    }

    const key = this.getSecretKey(nickname)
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
}

// 导出单例
export const contactService = new ContactService()
