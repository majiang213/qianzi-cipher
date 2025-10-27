/**
 * Electron 服务
 * 处理与主进程的通信和桌面功能
 *
 * @author MJ
 * @version 1.0
 * Create Time 2025/01/23
 */

import type { AppInfo, ElectronAPI } from '@/types/electron'
import { computed, ref } from 'vue'

// Electron API 辅助函数
function checkElectronAPI(): boolean {
  return (
    typeof window !== 'undefined'
    && typeof window.electronAPI === 'object'
    && window.electronAPI !== null
  )
}

function getElectronAPI(): ElectronAPI | null {
  return checkElectronAPI() ? window.electronAPI! : null
}

class ElectronAPIError extends Error {
  public readonly code?: string

  constructor(message: string, code?: string) {
    super(message)
    this.name = 'ElectronAPIError'
    this.code = code
  }
}

class ElectronService {
  // Electron API 实例
  private electronAPI: ElectronAPI | null = null

  // 响应式状态
  public isElectronEnv = ref(false)
  public appInfo = ref<AppInfo | null>(null)
  public isInitialized = ref(false)

  // 计算属性
  public isAvailable = computed(() => this.isElectronEnv.value && this.isInitialized.value)

  constructor() {
    this.init()
  }

  /**
   * 初始化 Electron 服务
   */
  private async init() {
    try {
      // 检查 Electron 环境
      this.isElectronEnv.value = checkElectronAPI()

      if (!this.isElectronEnv.value) {
        console.log('当前运行在Web环境，Electron功能不可用')
        return
      }

      // 获取 API 实例
      this.electronAPI = getElectronAPI()

      if (!this.electronAPI) {
        throw new ElectronAPIError('无法获取 Electron API')
      }

      // 获取应用信息
      this.appInfo.value = await this.electronAPI.getAppInfo()

      // 设置事件监听
      this.setupEventListeners()

      this.isInitialized.value = true

      console.log('Electron 服务初始化完成', {
        app: this.appInfo.value,
        platform: this.electronAPI.getPlatform(),
      })
    }
    catch (error) {
      console.error('Electron 服务初始化失败:', error)
      this.isElectronEnv.value = false
      this.isInitialized.value = false
    }
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners() {
    if (!this.electronAPI)
      return

    // 监听加密请求
    this.electronAPI.onProcessEncrypt((text: string) => {
      this.handleEncryptRequest(text)
    })

    // 监听解密请求
    this.electronAPI.onProcessDecrypt((text: string) => {
      this.handleDecryptRequest(text)
    })

    // 监听通知请求
    this.electronAPI.onShowNotification((message: string) => {
      this.showBrowserNotification(message)
    })
  }

  /**
   * 通知Electron主进程应用解锁状态
   */
  notifyAppUnlocked(unlocked: boolean) {
    if (this.electronAPI) {
      // 这里需要通过executeJavaScript在主进程中调用setAppUnlocked
      // 由于我们在主进程中，直接设置状态即可
      console.log('应用解锁状态变更:', unlocked)
    }
  }

  /**
   * 处理加密请求
   */
  private async handleEncryptRequest(text: string) {
    try {
      // 这里调用现有的加密服务
      const encryptedText = await this.processTextEncryption(text)

      if (this.electronAPI) {
        this.electronAPI.sendEncryptResult(encryptedText)
      }
    }
    catch (error) {
      console.error('加密处理失败:', error)

      if (this.electronAPI) {
        this.electronAPI.sendEncryptResult(`加密失败: ${error instanceof Error ? error.message : '未知错误'}`)
      }
    }
  }

  /**
   * 处理解密请求
   */
  private async handleDecryptRequest(text: string) {
    try {
      // 这里调用现有的解密服务
      const decryptedText = await this.processTextDecryption(text)

      if (this.electronAPI) {
        this.electronAPI.sendDecryptResult(decryptedText)
      }
    }
    catch (error) {
      console.error('解密处理失败:', error)

      if (this.electronAPI) {
        this.electronAPI.sendDecryptResult(`解密失败: ${error instanceof Error ? error.message : '未知错误'}`)
      }
    }
  }

  /**
   * 处理文本加密 (使用全局快速加密对话框)
   */
  private async processTextEncryption(text: string): Promise<string> {
    try {
      // 获取联系人列表
      const { useContactStore } = await import('@/stores/contactStore')
      const contactStore = useContactStore()
      const contactList = contactStore.getContactList

      // 检查联系人列表类型
      if (contactList === 'access_denied') {
        throw new Error('联系人列表访问被拒绝，请先解锁应用')
      }

      const contacts = contactList as string[]
      if (contacts.length === 0) {
        throw new Error('没有可用的联系人进行加密')
      }

      // 检查加密对话框函数是否可用
      if (!window.showCryptoDialog) {
        throw new Error('加密功能不可用')
      }

      // 显示加密对话框
      const result = await window.showCryptoDialog('encrypt', text, contacts)

      if (!result.success) {
        throw new Error(result.message || '加密被取消')
      }

      return result.result || ''
    }
    catch (error) {
      throw new Error(`加密失败: ${error instanceof Error ? error.message : '未知错误'}`)
    }
  }

  /**
   * 处理文本解密 (使用全局快速解密对话框)
   */
  private async processTextDecryption(text: string): Promise<string> {
    try {
      // 获取联系人列表
      const { useContactStore } = await import('@/stores/contactStore')
      const contactStore = useContactStore()
      const contactList = contactStore.getContactList

      // 检查联系人列表类型
      if (contactList === 'access_denied') {
        throw new Error('联系人列表访问被拒绝，请先解锁应用')
      }

      const contacts = contactList as string[]
      if (contacts.length === 0) {
        throw new Error('没有可用的联系人进行解密')
      }

      // 检查解密对话框函数是否可用
      if (!window.showCryptoDialog) {
        throw new Error('解密功能不可用')
      }

      // 显示解密对话框
      const result = await window.showCryptoDialog('decrypt', text, contacts)

      if (!result.success) {
        throw new Error(result.message || '解密被取消')
      }

      return result.result || ''
    }
    catch (error) {
      throw new Error(`解密失败: ${error instanceof Error ? error.message : '未知错误'}`)
    }
  }

  /**
   * 显示浏览器通知
   */
  private showBrowserNotification(message: string) {
    // 请求通知权限
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        const notification = new Notification('哈基密语', {
          body: message,
          icon: '/favicon.ico',
        })
        // 可选：设置自动关闭
        setTimeout(() => notification.close(), 5000)
      }
      else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then((permission) => {
          if (permission === 'granted') {
            const notification = new Notification('哈基密语', {
              body: message,
              icon: '/favicon.ico',
            })
            // 可选：设置自动关闭
            setTimeout(() => notification.close(), 5000)
          }
        })
      }
    }

    // 同时在控制台输出
    console.log('通知:', message)
  }

  // ============ 公开 API ============

  /**
   * 显示系统通知
   */
  public async showNotification(message: string): Promise<void> {
    if (!this.isAvailable.value || !this.electronAPI) {
      // 在Web环境中使用浏览器通知
      this.showBrowserNotification(message)
      return
    }

    try {
      await this.electronAPI.showNotification(message)
    }
    catch (error) {
      console.error('显示通知失败:', error)
      // 降级到浏览器通知
      this.showBrowserNotification(message)
    }
  }

  /**
   * 手动加密文本
   */
  public async encryptText(text: string): Promise<string> {
    if (!this.isAvailable.value || !this.electronAPI) {
      throw new ElectronAPIError('Electron API 不可用')
    }

    try {
      return await this.electronAPI.encryptText(text)
    }
    catch (error) {
      throw new ElectronAPIError(`加密失败: ${error instanceof Error ? error.message : '未知错误'}`)
    }
  }

  /**
   * 手动解密文本
   */
  public async decryptText(text: string): Promise<string> {
    if (!this.isAvailable.value || !this.electronAPI) {
      throw new ElectronAPIError('Electron API 不可用')
    }

    try {
      return await this.electronAPI.decryptText(text)
    }
    catch (error) {
      throw new ElectronAPIError(`解密失败: ${error instanceof Error ? error.message : '未知错误'}`)
    }
  }

  /**
   * 获取应用信息
   */
  public getAppInfo(): AppInfo | null {
    return this.appInfo.value
  }

  /**
   * 获取平台信息
   */
  public getPlatform(): NodeJS.Platform | null {
    return this.electronAPI?.getPlatform() || null
  }

  /**
   * 检查是否在Electron环境中
   */
  public isElectron(): boolean {
    return this.isElectronEnv.value
  }

  /**
   * 清理资源
   */
  public destroy() {
    if (this.electronAPI) {
      // 清理事件监听器
      this.electronAPI.removeAllListeners('process-encrypt')
      this.electronAPI.removeAllListeners('process-decrypt')
      this.electronAPI.removeAllListeners('show-notification')
    }

    this.electronAPI = null
    this.isElectronEnv.value = false
    this.isInitialized.value = false
    this.appInfo.value = null

    console.log('Electron 服务已清理')
  }
}

// 创建单例实例
export const electronService = new ElectronService()

// 导出服务类
export { ElectronService }

// 导出类型
export type { AppInfo }
