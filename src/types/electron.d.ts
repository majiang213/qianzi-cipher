/**
 * Electron API 类型声明
 * 为渲染进程提供类型安全的Electron API
 *
 * @author MJ
 * @version 1.0
 * Create Time 2025/01/23
 */

/// <reference types="node" />

// ============ 应用信息接口 ============
export interface AppInfo {
  name: string
  version: string
  platform: NodeJS.Platform
}

// ============ 平台信息接口 ============
export interface PlatformInfo {
  arch: string
  platform: NodeJS.Platform
}

// ============ 版本信息接口 ============
export interface VersionInfo {
  node: string
  chrome: string
  electron: string
}

// ============ 性能信息接口 ============
export interface PerformanceInfo {
  memory: NodeJS.MemoryUsage
  uptime: number
}

// ============ Electron API 接口 ============
export interface ElectronAPI {
  // ============ 应用信息 ============
  /**
   * 获取应用信息
   */
  getAppInfo: () => Promise<AppInfo>

  /**
   * 检查是否在Electron环境中
   */
  isElectron: () => boolean

  /**
   * 获取平台信息
   */
  getPlatform: () => NodeJS.Platform

  // ============ 加密解密 ============
  /**
   * 加密文本
   * @param text 要加密的文本
   * @returns 加密后的文本
   */
  encryptText: (text: string) => Promise<string>

  /**
   * 解密文本
   * @param text 要解密的文本
   * @returns 解密后的文本
   */
  decryptText: (text: string) => Promise<string>

  // ============ 加密解密窗口 ============
  /**
   * 获取联系人列表
   * @returns 联系人列表
   */
  getContactList: () => Promise<string[]>

  /**
   * 关闭加密解密对话框
   */
  closeDialog: () => void

  /**
   * 发送加密解密结果
   * @param result 处理结果
   */
  sendCryptoResult: (result: {
    success: boolean
    result?: string
    mode?: 'encrypt' | 'decrypt'
    contact?: string
    message?: string
  }) => void

  /**
   * 监听对话框设置事件
   * @param callback 回调函数
   */
  onDialogSetup: (callback: (data: {
    mode: 'encrypt' | 'decrypt'
    text: string
    contacts: Array<{ name: string, key: string }>
    error?: boolean
    errorMessage?: string
  }) => void) => void

  /**
   * 调整加密窗口大小
   * @param height 新的高度
   */
  resizeCryptoWindow: (height: number) => void

  // ============ 通知系统 ============
  /**
   * 显示系统通知
   * @param message 通知消息
   */
  showNotification: (message: string) => Promise<void>

  // ============ 事件监听 ============
  /**
   * 监听加密处理请求
   * @param callback 回调函数，接收要加密的文本
   */
  onProcessEncrypt: (callback: (text: string) => void) => void

  /**
   * 监听解密处理请求
   * @param callback 回调函数，接收要解密的文本
   */
  onProcessDecrypt: (callback: (text: string) => void) => void

  /**
   * 监听通知显示请求
   * @param callback 回调函数，接收通知消息
   */
  onShowNotification: (callback: (message: string) => void) => void

  // ============ 发送处理结果 ============
  /**
   * 发送加密结果到主进程
   * @param result 加密结果
   */
  sendEncryptResult: (result: string) => void

  /**
   * 发送解密结果到主进程
   * @param result 解密结果
   */
  sendDecryptResult: (result: string) => void

  // ============ 事件清理 ============
  /**
   * 移除所有监听器
   * @param channel 频道名称
   */
  removeAllListeners: (channel: string) => void

  /**
   * 移除特定监听器
   * @param channel 频道名称
   * @param listener 监听器函数
   */
  removeListener: (channel: string, listener: (...args: any[]) => void) => void
}

// ============ Node API 接口 ============
export interface NodeAPI {
  // 环境变量 (只读)
  env: {
    NODE_ENV?: string
    ELECTRON_ENV: string
  }

  // 版本信息 (只读)
  versions: VersionInfo

  // 平台信息 (只读)
  platform: PlatformInfo
}

// ============ 开发 API 接口 ============
export interface DevAPI {
  /**
   * 发送日志到主进程
   * @param level 日志级别
   * @param args 日志参数
   */
  log: (level: 'log' | 'warn' | 'error' | 'info', ...args: any[]) => void

  /**
   * 获取性能指标
   */
  getPerformance: () => PerformanceInfo
}

// ============ 全局类型声明 ============
declare global {
  // 扩展 Window 接口
  interface Window {
    /**
     * Electron API (生产环境和开发环境都可用)
     */
    electronAPI?: ElectronAPI

    /**
     * Node.js API (只读环境信息)
     */
    nodeAPI?: NodeAPI

    /**
     * 开发环境 API (仅开发环境可用)
     */
    devAPI?: DevAPI

    /**
     * 联系人存储服务 (供Electron主进程检查解锁状态)
     */
    useContactStore?: () => any

    /**
     * 显示加密解密对话框
     * @param mode 模式：'encrypt' 或 'decrypt'
     * @param text 要处理的文本
     * @param contacts 联系人列表
     * @returns 处理结果
     */
    showCryptoDialog?: (
      mode: 'encrypt' | 'decrypt',
      text: string,
      contacts: string[]
    ) => Promise<{
      success: boolean
      result?: string
      message?: string
    }>
  }

  // 全局常量声明
  const __APP_VERSION__: string
  const __IS_ELECTRON__: boolean
  const __BUILD_TIME__: string
}

// ============ 工具类型 ============
/**
 * 检查是否在Electron环境中的类型守卫
 */
export declare function isElectronEnvironment(): boolean

/**
 * 安全地使用Electron API的辅助函数类型
 */
export type SafeElectronCallback<T extends keyof ElectronAPI>
  = ElectronAPI[T] extends (...args: any[]) => any
    ? ElectronAPI[T]
    : never

/**
 * Electron 事件回调类型
 */
export type ElectronEventCallback<T = any> = (data: T) => void

// ============ 事件类型常量 ============
export const ELECTRON_EVENTS = {
  PROCESS_ENCRYPT: 'process-encrypt',
  PROCESS_DECRYPT: 'process-decrypt',
  SHOW_NOTIFICATION: 'show-notification',
  ENCRYPT_RESULT: 'encrypt-result',
  DECRYPT_RESULT: 'decrypt-result',
} as const

export type ElectronEventType = typeof ELECTRON_EVENTS[keyof typeof ELECTRON_EVENTS]

// ============ 错误类型 ============
export declare class ElectronAPIError extends Error {
  constructor(message: string, code?: string)
  readonly code?: string
}

// ============ 辅助类型 ============
/**
 * 检查Electron API是否可用
 */
export declare function checkElectronAPI(): boolean

/**
 * 获取安全的Electron API实例
 */
export declare function getElectronAPI(): ElectronAPI | null

export {}
