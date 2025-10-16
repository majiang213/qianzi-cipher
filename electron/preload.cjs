/**
 * Electron 预加载脚本 - 哈基密语桌面版
 *
 * 提供渲染进程与主进程之间的安全通信桥梁
 *
 * @author MJ
 * @version 1.0
 * Create Time 2025/01/23
 */

/* eslint-disable node/prefer-global/process */
const { contextBridge, ipcRenderer } = require('electron')

// 验证上下文隔离
if (!process.contextIsolated) {
  throw new Error('contextIsolation 必须启用以确保安全性')
}

/**
 * 暴露给渲染进程的安全API
 */
contextBridge.exposeInMainWorld('electronAPI', {
  // ============ 应用信息 ============
  /**
   * 获取应用信息
   */
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),

  /**
   * 检查是否在Electron环境中
   */
  isElectron: () => true,

  /**
   * 获取平台信息
   */
  getPlatform: () => process.platform,

  // ============ 加密解密 ============
  /**
   * 加密文本
   * @param {string} text 要加密的文本
   * @returns {Promise<string>} 加密后的文本
   */
  encryptText: text => ipcRenderer.invoke('encrypt-text', text),

  /**
   * 解密文本
   * @param {string} text 要解密的文本
   * @returns {Promise<string>} 解密后的文本
   */
  decryptText: text => ipcRenderer.invoke('decrypt-text', text),

  // ============ 快速加密解密窗口 ============
  /**
   * 获取联系人列表
   * @returns {Promise<Array>} 联系人列表
   */
  getContactList: () => ipcRenderer.invoke('get-contact-list'),

  /**
   * 关闭快速加密解密对话框
   */
  closeDialog: () => ipcRenderer.send('close-quick-dialog'),

  /**
   * 发送加密解密结果
   * @param {object} result 处理结果
   */
  sendCryptoResult: (result) => {
    ipcRenderer.send('crypto-result', result)
  },

  /**
   * 监听对话框设置事件
   * @param {Function} callback 回调函数
   */
  onDialogSetup: (callback) => {
    ipcRenderer.on('setup-dialog', (_, data) => {
      callback(data)
    })
  },

  /**
   * 调整加密窗口大小
   * @param {number} height 新的高度
   */
  resizeCryptoWindow: (height) => {
    ipcRenderer.send('resize-crypto-window', height)
  },

  // ============ 通知系统 ============
  /**
   * 显示系统通知
   * @param {string} message 通知消息
   */
  showNotification: message => ipcRenderer.invoke('show-notification', message),

  // ============ 事件监听 ============
  /**
   * 监听加密处理请求
   * @param {Function} callback 回调函数
   */
  onProcessEncrypt: (callback) => {
    ipcRenderer.on('process-encrypt', (_, text) => {
      callback(text)
    })
  },

  /**
   * 监听解密处理请求
   * @param {Function} callback 回调函数
   */
  onProcessDecrypt: (callback) => {
    ipcRenderer.on('process-decrypt', (_, text) => {
      callback(text)
    })
  },

  /**
   * 监听通知显示请求
   * @param {Function} callback 回调函数
   */
  onShowNotification: (callback) => {
    ipcRenderer.on('show-notification', (_, message) => {
      callback(message)
    })
  },

  // ============ 发送处理结果 ============
  /**
   * 发送加密结果
   * @param {string} result 加密结果
   */
  sendEncryptResult: (result) => {
    ipcRenderer.send('encrypt-result', result)
  },

  /**
   * 发送解密结果
   * @param {string} result 解密结果
   */
  sendDecryptResult: (result) => {
    ipcRenderer.send('decrypt-result', result)
  },

  // ============ 事件清理 ============
  /**
   * 移除所有监听器
   * @param {string} channel 频道名称
   */
  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel)
  },

  /**
   * 移除特定监听器
   * @param {string} channel 频道名称
   * @param {Function} listener 监听器函数
   */
  removeListener: (channel, listener) => {
    ipcRenderer.removeListener(channel, listener)
  },
})

/**
 * 暴露联系人数据库 API (window.electron.contactDb)
 */
contextBridge.exposeInMainWorld('electron', {
  contactDb: {
    // 查询操作
    getByNickname: (nickname) => ipcRenderer.invoke('contactDb:getByNickname', nickname),
    getById: (id) => ipcRenderer.invoke('contactDb:getById', id),
    getAll: (includeDeleted) => ipcRenderer.invoke('contactDb:getAll', includeDeleted),

    // 写入操作
    insert: (contact) => ipcRenderer.invoke('contactDb:insert', contact),
    update: (nickname, updates) => ipcRenderer.invoke('contactDb:update', nickname, updates),
    delete: (nickname, soft) => ipcRenderer.invoke('contactDb:delete', nickname, soft),
    rename: (oldNickname, newNickname) => ipcRenderer.invoke('contactDb:rename', oldNickname, newNickname),

    // 批量操作
    insertBatch: (contacts) => ipcRenderer.invoke('contactDb:insertBatch', contacts),

    // 元数据操作
    getMetadata: (key) => ipcRenderer.invoke('contactDb:getMetadata', key),
    setMetadata: (key, value) => ipcRenderer.invoke('contactDb:setMetadata', key, value),
    getAllMetadata: () => ipcRenderer.invoke('contactDb:getAllMetadata'),
  },
})

/**
 * 暴露Node.js环境信息 (只读)
 */
contextBridge.exposeInMainWorld('nodeAPI', {
  // 环境变量 (只读)
  env: {
    NODE_ENV: process.env.NODE_ENV,
    ELECTRON_ENV: 'main',
  },

  // 版本信息 (只读)
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },

  // 平台信息 (只读)
  platform: {
    arch: process.arch,
    platform: process.platform,
  },
})

/**
 * 控制台日志增强 (仅开发环境)
 */
if (process.env.NODE_ENV === 'development') {
  contextBridge.exposeInMainWorld('devAPI', {
    /**
     * 发送日志到主进程
     * @param {string} level 日志级别
     * @param {...any} args 日志参数
     */
    log: (level, ...args) => {
      console[level]('[Renderer]', ...args)
    },

    /**
     * 获取性能指标
     */
    getPerformance: () => ({
      memory: process.memoryUsage(),
      uptime: process.uptime(),
    }),
  })
}

/**
 * 预加载脚本初始化完成
 */
console.log('预加载脚本已加载，Electron API 已就绪')

// 性能监控 (开发环境)
if (process.env.NODE_ENV === 'development') {
  console.log('Electron 版本:', process.versions.electron)
  console.log('Node.js 版本:', process.versions.node)
  console.log('Chromium 版本:', process.versions.chrome)
}

/**
 * 错误处理
 */
process.on('uncaughtException', (error) => {
  console.error('预加载脚本未捕获异常:', error)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('预加载脚本未处理的Promise拒绝:', reason, promise)
})

/**
 * 页面离开前清理
 */
window.addEventListener('beforeunload', () => {
  // 清理所有IPC监听器
  ipcRenderer.removeAllListeners('process-encrypt')
  ipcRenderer.removeAllListeners('process-decrypt')
  ipcRenderer.removeAllListeners('show-notification')

  console.log('预加载脚本清理完成')
})
