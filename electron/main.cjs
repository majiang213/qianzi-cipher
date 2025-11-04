/**
 * Electron 主进程 - 千字密语桌面版
 *
 * @author MJ
 * @version 1.0
 * Create Time 2025/01/23
 */

const { execSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const process = require('node:process')
const { app, BrowserWindow, Menu, globalShortcut, ipcMain, clipboard, Tray, nativeImage, shell } = require('electron')
const { registerDatabaseHandlers } = require('./ipc/database.cjs')
const Buffer = require('node:buffer').Buffer

// 判断是否为开发环境
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

// 剪贴板轮询配置常量
const CLIPBOARD_POLL_MAX_WAIT_MS = 200 // 剪贴板变化检测最大等待时间（毫秒）
const CLIPBOARD_POLL_INTERVAL_MS = 10 // 剪贴板轮询间隔（毫秒）

class QianziDesktopApp {
  constructor() {
    this.mainWindow = null
    this.tray = null
    this.isQuitting = false
    this.isAppUnlocked = false
    this.cryptoWindow = null

    this.setupAppEvents()
    this.setupGlobalShortcuts()
    this.setupIPC()
  }

  /**
   * 设置应用事件监听
   */
  setupAppEvents() {
    // 应用准备就绪
    app.whenReady().then(() => {
      // macOS 菜单栏应用设置（仅生产环境）
      if (process.platform === 'darwin' && !isDev) {
        // 设置为辅助应用（accessory），这样默认不显示在 Dock，但窗口激活时会显示菜单栏
        app.setActivationPolicy('accessory')
      }

      this.createMainWindow()
      this.createTray()
      this.createMenuBar()
    })

    // 所有窗口关闭
    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit()
      }
    })

    // 应用激活 (macOS) - 点击 Dock 图标时触发
    app.on('activate', () => {
      console.log('[activate] Dock 图标被点击')
      if (BrowserWindow.getAllWindows().length === 0) {
        console.log('[activate] 没有窗口，创建新窗口')
        this.createMainWindow()
      }
      else {
        console.log('[activate] 窗口已存在，显示主窗口')
        this.showMainWindow()
      }
    })

    // 应用退出前
    app.on('before-quit', () => {
      this.isQuitting = true
      this.cleanup()
    })

    // 禁用安全警告 (开发环境)
    if (isDev) {
      process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
    }
  }

  /**
   * 创建主窗口
   */
  createMainWindow() {
    console.log('开始创建主窗口...')

    this.mainWindow = new BrowserWindow({
      width: 800,
      height: 800,
      useContentSize: true,
      resizable: true,
      show: false,
      title: '千字密语 - 端到端加密通信',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        enableRemoteModule: false,
        webSecurity: true,
        preload: path.join(__dirname, 'preload.cjs'),
      },
      // macOS 特有样式
      titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
      // Windows 特有设置
      autoHideMenuBar: process.platform === 'win32',
    })

    console.log('主窗口已创建，准备加载内容...')

    // 加载应用内容
    if (isDev) {
      // 开发环境: 加载vite开发服务器
      console.log('开发环境：正在加载 http://localhost:5173/')
      this.mainWindow.loadURL('http://localhost:5173/')

      // 开发工具
      this.mainWindow.webContents.openDevTools()

      // 热重载失败时重试
      this.mainWindow.webContents.on('did-fail-load', (_, errorCode, errorDescription) => {
        console.error('页面加载失败:', errorCode, errorDescription)
        setTimeout(() => {
          console.log('重试加载页面...')
          this.mainWindow.loadURL('http://localhost:5173/')
        }, 1000)
      })
    }
    else {
      // 生产环境: 加载构建后的文件
      const indexPath = path.join(__dirname, '../dist/index.html')
      if (fs.existsSync(indexPath)) {
        this.mainWindow.loadFile(indexPath)
      }
      else {
        console.error('构建文件不存在，请先运行 pnpm run build')
        app.quit()
      }
    }

    // 窗口准备显示
    this.mainWindow.once('ready-to-show', () => {
      console.log('窗口准备就绪，正在显示...')

      // 显示 Dock 图标和菜单栏（macOS，仅生产环境）
      if (process.platform === 'darwin' && !isDev) {
        app.setActivationPolicy('regular')
      }

      this.mainWindow.show()
      this.mainWindow.focus()
      this.mainWindow.setAlwaysOnTop(true)

      // 确保窗口居中并可见
      this.mainWindow.center()
      this.mainWindow.moveTop()

      // 过1秒后取消置顶
      setTimeout(() => {
        this.mainWindow.setAlwaysOnTop(false)
      }, 1000)

      console.log('窗口状态 - 可见:', this.mainWindow.isVisible(), '最小化:', this.mainWindow.isMinimized())
    })

    // 监听页面加载完成
    this.mainWindow.webContents.once('did-finish-load', () => {
      console.log('页面加载完成')

      // 等待一小段时间让页面完全渲染
      setTimeout(() => {
        this.adjustWindowSizeToContent()
      }, 500)
    })

    // 监听页面加载开始
    this.mainWindow.webContents.once('did-start-loading', () => {
      console.log('页面开始加载')
    })

    // 监听控制台消息
    this.mainWindow.webContents.on('console-message', (_, level, message, line, sourceId) => {
      console.log(`[渲染进程-${level}] ${message}`)
      if (level >= 2) { // 警告和错误级别
        console.log(`来源: ${sourceId}:${line}`)
      }
    })

    // 监听崩溃
    this.mainWindow.webContents.on('crashed', () => {
      console.error('渲染进程崩溃')
    })

    // 监听DOM准备就绪
    this.mainWindow.webContents.on('dom-ready', () => {
      console.log('DOM准备就绪')
    })

    // 窗口关闭事件
    this.mainWindow.on('close', (event) => {
      if (!this.isQuitting && process.platform === 'darwin') {
        event.preventDefault()
        this.mainWindow.hide()

        // 切换为辅助应用模式，隐藏 Dock 图标和菜单栏（仅生产环境）
        if (!isDev) {
          app.setActivationPolicy('accessory')
        }
      }
    })

    // 窗口关闭后
    this.mainWindow.on('closed', () => {
      this.mainWindow = null
    })

    // 窗口大小变化时通知页面
    this.mainWindow.on('resize', () => {
      const size = this.mainWindow.getSize()
      this.mainWindow.webContents.send('window-resized', {
        width: size[0],
        height: size[1],
      })
    })

    // 阻止新窗口打开
    this.mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url)
      return { action: 'deny' }
    })

    // 添加上下文菜单支持（右键菜单）
    this.mainWindow.webContents.on('context-menu', (e, params) => {
      const { selectionText, isEditable } = params

      // 如果是可编辑区域或有选中文本，显示上下文菜单
      if (isEditable || selectionText) {
        const contextMenu = Menu.buildFromTemplate([
          { role: 'undo', label: '撤销', enabled: isEditable },
          { role: 'redo', label: '重做', enabled: isEditable },
          { type: 'separator' },
          { role: 'cut', label: '剪切', enabled: isEditable && selectionText },
          { role: 'copy', label: '复制', enabled: selectionText },
          { role: 'paste', label: '粘贴', enabled: isEditable },
          { type: 'separator' },
          { role: 'selectAll', label: '全选' },
        ])

        contextMenu.popup()
      }
    })
  }

  /**
   * 创建系统托盘
   */
  createTray() {
    console.log('[createTray] 开始创建系统托盘')
    const trayIcon = this.getAppIcon()
    console.log('[createTray] 图标已获取:', trayIcon)

    this.tray = new Tray(trayIcon)
    console.log('[createTray] Tray 对象已创建')

    const contextMenu = Menu.buildFromTemplate([
      {
        label: '显示千字密语',
        click: () => this.showMainWindow(),
      },
      {
        label: '快速加密',
        accelerator: 'CommandOrControl+Shift+E',
        click: () => this.encryptClipboard(),
      },
      {
        label: '快速解密',
        accelerator: 'CommandOrControl+Shift+D',
        click: () => this.decryptClipboard(),
      },
      { type: 'separator' },
      {
        label: '关于',
        click: () => this.showAbout(),
      },
      {
        label: '退出',
        accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
        click: () => {
          this.isQuitting = true
          app.quit()
        },
      },
    ])

    this.tray.setContextMenu(contextMenu)
    this.tray.setToolTip('千字密语 - 端到端加密通信')

    // macOS 上显示标题（可选）
    if (process.platform === 'darwin') {
      this.tray.setTitle('哈')
      console.log('[createTray] 已设置托盘标题文字')
    }

    // 点击托盘图标
    this.tray.on('click', () => {
      console.log('[托盘] 图标被点击')
      this.showMainWindow()
    })

    console.log('[createTray] 托盘创建完成')
  }

  /**
   * 创建菜单栏
   */
  createMenuBar() {
    const template = [
      {
        label: '千字密语',
        submenu: [
          {
            label: '关于千字密语',
            click: () => this.showAbout(),
          },
          { type: 'separator' },
          {
            label: '关闭窗口',
            accelerator: 'CommandOrControl+W',
            click: () => {
              if (this.mainWindow && !this.mainWindow.isDestroyed()) {
                this.mainWindow.close()
              }
            },
          },
          {
            label: '隐藏',
            accelerator: 'CommandOrControl+H',
            click: () => {
              if (this.mainWindow && !this.mainWindow.isDestroyed()) {
                this.mainWindow.hide()

                // 切换为辅助应用模式（仅生产环境）
                if (process.platform === 'darwin' && !isDev) {
                  app.setActivationPolicy('accessory')
                }
              }
            },
          },
          {
            label: '退出',
            accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
            click: () => {
              this.isQuitting = true
              app.quit()
            },
          },
        ],
      },
      {
        label: '编辑',
        submenu: [
          { role: 'undo', label: '撤销' },
          { role: 'redo', label: '重做' },
          { type: 'separator' },
          { role: 'cut', label: '剪切' },
          { role: 'copy', label: '复制' },
          { role: 'paste', label: '粘贴' },
          { role: 'selectall', label: '全选' },
        ],
      },
      {
        label: '快捷操作',
        submenu: [
          {
            label: '快速加密',
            accelerator: 'CommandOrControl+Shift+E',
            click: () => this.encryptClipboard(),
          },
          {
            label: '快速解密',
            accelerator: 'CommandOrControl+Shift+D',
            click: () => this.decryptClipboard(),
          },
        ],
      },
    ]

    if (isDev) {
      template.push({
        label: '开发',
        submenu: [
          { role: 'reload', label: '重新加载' },
          { role: 'forceReload', label: '强制重新加载' },
          { role: 'toggleDevTools', label: '切换开发者工具' },
        ],
      })
    }

    const menu = Menu.buildFromTemplate(template)
    Menu.setApplicationMenu(menu)
  }

  /**
   * 设置全局快捷键
   */
  setupGlobalShortcuts() {
    app.whenReady().then(() => {
      // 全局快捷键：快速加密
      globalShortcut.register('CommandOrControl+Shift+E', () => {
        this.showCryptoDialog('encrypt')
      })

      // 全局快捷键：快速解密
      globalShortcut.register('CommandOrControl+Shift+D', () => {
        this.showCryptoDialog('decrypt')
      })

      // 全局快捷键：显示/隐藏主窗口
      globalShortcut.register('CommandOrControl+Shift+H', () => {
        this.toggleMainWindow()
      })

      console.log('全局快捷键已注册')
    })
  }

  /**
   * 设置IPC通信
   */
  setupIPC() {
    // 加密文本
    ipcMain.handle('encrypt-text', async (_, text) => {
      // 发送到渲染进程处理
      return new Promise((resolve, reject) => {
        this.mainWindow?.webContents.send('process-encrypt', text)

        const handler = (_, result) => {
          ipcMain.removeListener('encrypt-result', handler)
          resolve(result)
        }

        ipcMain.on('encrypt-result', handler)

        // 超时处理
        setTimeout(() => {
          ipcMain.removeListener('encrypt-result', handler)
          reject(new Error('加密超时'))
        }, 5000)
      })
    })

    // 解密文本
    ipcMain.handle('decrypt-text', async (_, text) => {
      return new Promise((resolve, reject) => {
        this.mainWindow?.webContents.send('process-decrypt', text)

        const handler = (_, result) => {
          ipcMain.removeListener('decrypt-result', handler)
          resolve(result)
        }

        ipcMain.on('decrypt-result', handler)

        // 超时处理
        setTimeout(() => {
          ipcMain.removeListener('decrypt-result', handler)
          reject(new Error('解密超时'))
        }, 5000)
      })
    })

    // 显示通知
    ipcMain.handle('show-notification', (_, message) => {
      this.showNotification(message)
    })

    // 获取应用信息
    ipcMain.handle('get-app-info', () => {
      return {
        name: app.getName(),
        version: app.getVersion(),
        platform: process.platform,
      }
    })

    // 获取联系人列表
    ipcMain.handle('get-contact-list', async () => {
      try {
        const contacts = await this.getContactList()
        return contacts
      }
      catch (error) {
        console.error('获取联系人列表失败:', error)
        return []
      }
    })

    // 注册数据库 IPC handlers
    registerDatabaseHandlers()
  }

  /**
   * 根据内容调整窗口大小
   */
  async adjustWindowSizeToContent() {
    if (!this.mainWindow)
      return

    try {
      // 获取页面实际内容高度
      const contentSize = await this.mainWindow.webContents.executeJavaScript(`
        (() => {
          const body = document.body
          const html = document.documentElement

          const height = Math.max(
            body.scrollHeight,
            body.offsetHeight,
            html.clientHeight,
            html.scrollHeight,
            html.offsetHeight
          )

          const width = Math.max(
            body.scrollWidth,
            body.offsetWidth,
            html.clientWidth,
            html.scrollWidth,
            html.offsetWidth
          )

          return { width, height }
        })()
      `)

      console.log('页面内容尺寸:', contentSize)

      this.mainWindow.setSize(contentSize.width, contentSize.height)
      this.mainWindow.center()
    }
    catch (error) {
      console.error('调整窗口大小失败:', error)
    }
  }

  /**
   * 显示主窗口
   */
  showMainWindow() {
    console.log('[showMainWindow] 被调用')
    console.log('[showMainWindow] mainWindow 存在:', !!this.mainWindow)
    console.log('[showMainWindow] mainWindow 已销毁:', this.mainWindow ? this.mainWindow.isDestroyed() : 'N/A')

    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      console.log('[showMainWindow] 窗口存在且未销毁')
      console.log('[showMainWindow] 窗口可见:', this.mainWindow.isVisible())
      console.log('[showMainWindow] 窗口最小化:', this.mainWindow.isMinimized())

      // 显示 Dock 图标和菜单栏（macOS，仅生产环境）
      if (process.platform === 'darwin' && !isDev) {
        app.setActivationPolicy('regular')
      }

      if (this.mainWindow.isMinimized()) {
        console.log('[showMainWindow] 恢复最小化窗口')
        this.mainWindow.restore()
      }
      console.log('[showMainWindow] 显示并聚焦窗口')
      this.mainWindow.show()
      this.mainWindow.focus()
    }
    else {
      console.log('[showMainWindow] 窗口不存在或已销毁，重新创建')
      this.mainWindow = null
      this.createMainWindow()
    }
  }

  /**
   * 切换主窗口显示/隐藏
   */
  toggleMainWindow() {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      if (this.mainWindow.isVisible()) {
        this.mainWindow.hide()

        // 切换为辅助应用模式（macOS，仅生产环境）
        if (process.platform === 'darwin' && !isDev) {
          app.setActivationPolicy('accessory')
        }
      }
      else {
        this.showMainWindow()
      }
    }
    else {
      this.mainWindow = null
      this.createMainWindow()
    }
  }

  /**
   * 快速加密文本
   */
  async encryptClipboard() {
    this.showCryptoDialog('encrypt')
  }

  /**
   * 快速解密文本
   */
  async decryptClipboard() {
    this.showCryptoDialog('decrypt')
  }

  /**
   * 获取跨应用选中的文本 (macOS AppleScript方案)
   */
  async getSelectedTextCrossApp() {
    if (process.platform !== 'darwin') {
      console.log('[getSelectedTextCrossApp] 跨应用文本选择目前仅支持 macOS')
      return null
    }

    try {
      // 保存当前剪贴板内容
      const originalClipboard = clipboard.readText()
      console.log('[getSelectedTextCrossApp] 原剪贴板:', originalClipboard ? `${originalClipboard.substring(0, 30)}...` : '(空)')

      // 生成唯一标记，确保能检测到剪贴板变化
      const marker = `__HAJIMI_MARKER_${Date.now()}__`
      clipboard.writeText(marker)

      // 使用 AppleScript 模拟 Cmd+C 复制选中文本
      const appleScript = `
        tell application "System Events"
          keystroke "c" using {command down}
        end tell
      `

      console.log('[getSelectedTextCrossApp] 执行 Cmd+C...')
      // 执行 AppleScript
      execSync(`osascript -e '${appleScript}'`, {
        timeout: 2000,
        encoding: 'utf8',
      })

      // 轮询检测剪贴板变化
      const maxWaitTime = CLIPBOARD_POLL_MAX_WAIT_MS
      const pollInterval = CLIPBOARD_POLL_INTERVAL_MS
      const startTime = Date.now()
      let selectedText = null

      while (Date.now() - startTime < maxWaitTime) {
        const currentClipboard = clipboard.readText()

        // 检测到剪贴板内容变化（不再是标记）
        if (currentClipboard !== marker) {
          selectedText = currentClipboard
          console.log(`[getSelectedTextCrossApp] ✓ 检测到剪贴板变化 (用时 ${Date.now() - startTime}ms)`)
          break
        }

        // 等待下一次轮询
        await new Promise(resolve => setTimeout(resolve, pollInterval))
      }

      // 如果没有检测到变化，说明没有选中文本或复制失败
      if (!selectedText || selectedText === marker) {
        console.log('[getSelectedTextCrossApp] 未检测到选中文本')
        clipboard.writeText(originalClipboard || '')
        return null
      }

      // 如果获取到的文本为空，恢复原内容并返回null
      if (!selectedText.trim()) {
        console.log('[getSelectedTextCrossApp] 获取到空文本')
        clipboard.writeText(originalClipboard || '')
        return null
      }

      // 恢复原始剪贴板内容
      clipboard.writeText(originalClipboard || '')

      const trimmedText = selectedText.trim()
      console.log('[getSelectedTextCrossApp] ✓ 成功获取并恢复:', trimmedText.substring(0, 50))
      return trimmedText
    }
    catch (error) {
      console.error('[getSelectedTextCrossApp] 失败:', error.message)

      // 检查是否是权限问题
      if (error.message.includes('not allowed') || error.message.includes('permission')) {
        console.log('[getSelectedTextCrossApp] 需要辅助功能权限')
        return 'PERMISSION_REQUIRED'
      }

      return null
    }
  }

  /**
   * 检查并请求辅助功能权限
   */
  async checkAccessibilityPermission() {
    if (process.platform !== 'darwin') {
      return true
    }

    try {
      // 测试是否有权限执行 AppleScript
      const testScript = `
        tell application "System Events"
          return "test"
        end tell
      `

      execSync(`osascript -e '${testScript}'`, {
        timeout: 1000,
        encoding: 'utf8',
      })

      console.log('辅助功能权限检查通过')
      return true
    }
    catch (error) {
      console.log('需要辅助功能权限:', error.message)
      return false
    }
  }

  /**
   * 显示权限请求对话框
   */
  async requestAccessibilityPermission() {
    const { dialog } = require('electron')

    const result = await dialog.showMessageBox(this.mainWindow, {
      type: 'info',
      title: '需要辅助功能权限',
      message: '跨应用文本选择需要辅助功能权限',
      detail: '请在系统偏好设置 > 安全性与隐私 > 隐私 > 辅助功能 中，允许千字密语访问。\n\n授权后请重新尝试。',
      buttons: ['打开系统偏好设置', '稍后设置', '使用手动复制模式'],
      defaultId: 0,
      cancelId: 1,
    })

    if (result.response === 0) {
      // 打开系统偏好设置
      execSync('open "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"')
    }

    return result.response
  }

  /**
   * 显示加密解密弹框 - 先检查解锁状态，已解锁才创建窗口
   */
  async showCryptoDialog(mode) {
    console.log(`[DEBUG] showCryptoDialog 被调用, mode=${mode}`)

    // 检查主窗口是否存在且未被销毁
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      console.log('[DEBUG] 主窗口不存在或已销毁')
      this.showNotification('主应用未启动')
      this.showMainWindow()
      return
    }

    // 先检查解锁状态
    let unlocked = false
    try {
      unlocked = await this.mainWindow.webContents.executeJavaScript(`
        (() => {
          try {
            if (window.contactService) {
              const store = window.contactService
              console.log('[渲染进程] store.hasAuth =', store.hasAuth)
              return store.hasAuth || false
            }
            console.log('[渲染进程] contactService 不存在')
            return false
          } catch (e) {
            console.log('[渲染进程] 检查解锁状态异常:', e.message)
            return false
          }
        })()
      `)
      console.log(`[DEBUG] 解锁状态检查结果: unlocked=${unlocked}`)
    }
    catch (error) {
      console.error('检查解锁状态失败:', error)
    }

    // 如果未解锁，不创建窗口，只显示通知
    if (!unlocked) {
      console.log('[DEBUG] 应用未解锁，显示通知并聚焦主窗口')
      this.showNotification('请先在主窗口中解锁应用')
      // 聚焦主窗口
      if (!this.mainWindow.isDestroyed()) {
        if (this.mainWindow.isMinimized()) {
          this.mainWindow.restore()
        }
        this.mainWindow.show()
        this.mainWindow.focus()
      }
      return
    }

    // 已解锁，立即创建独立窗口
    console.log('[DEBUG] 应用已解锁，创建独立加密窗口')
    this.createCryptoWindowImmediate(mode)
  }

  /**
   * 立即创建加密窗口，数据在窗口内异步加载
   */
  async createCryptoWindowImmediate(mode) {
    console.log('[DEBUG] createCryptoWindowImmediate 开始, mode=', mode)

    // **先获取选中文本，在创建窗口之前**
    let textToProcess = ''
    console.log('[DEBUG] 尝试获取选中文本...')
    const selectedText = await this.getSelectedTextCrossApp()

    if (selectedText && selectedText !== 'PERMISSION_REQUIRED') {
      textToProcess = selectedText
      console.log('[DEBUG] 成功获取选中文本:', textToProcess.substring(0, 50))
    }
    else if (selectedText === 'PERMISSION_REQUIRED') {
      this.showNotification('需要辅助功能权限才能自动获取选中文本')
      return
    }
    else {
      console.log('[DEBUG] 未获取到选中文本')
      // 如果没有选中文本，尝试从剪贴板读取
      const clipboardText = clipboard.readText()
      if (clipboardText && clipboardText.trim()) {
        textToProcess = clipboardText.trim()
        console.log('[DEBUG] 从剪贴板读取文本:', textToProcess.substring(0, 50))
      }
    }

    // 如果检测到千字密语文本且模式是加密，自动切换为解密
    if (textToProcess && textToProcess.startsWith('千字密语') && mode === 'encrypt') {
      mode = 'decrypt'
      console.log('[DEBUG] 检测到千字密语文本，自动切换为解密模式')
    }

    // 获取联系人列表
    const contacts = await this.getContactListWithKeys()
    if (!contacts || contacts.length === 0) {
      this.showNotification('暂无联系人，请先在主应用中添加联系人')
      return
    }

    // 如果已有窗口，先关闭
    if (this.cryptoWindow) {
      console.log('[DEBUG] 关闭旧的加密窗口')
      this.cryptoWindow.close()
      this.cryptoWindow = null
    }

    // 现在创建独立窗口
    console.log('[DEBUG] 创建新的 BrowserWindow')
    const cryptoWindow = new BrowserWindow({
      width: 420,
      height: 540,
      minWidth: 380,
      minHeight: 480,
      modal: false,
      resizable: true,
      alwaysOnTop: true,
      show: false,
      center: true,
      skipTaskbar: false,
      titleBarStyle: 'hidden',
      frame: false,
      transparent: false,
      title: mode === 'encrypt' ? '快速加密' : '快速解密',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true,
        preload: path.join(__dirname, 'preload.cjs'),
      },
    })

    this.cryptoWindow = cryptoWindow
    console.log('[DEBUG] BrowserWindow 创建完成')

    // 失去焦点时自动关闭窗口
    cryptoWindow.on('blur', () => {
      if (!cryptoWindow.isDestroyed()) {
        console.log('[DEBUG] 窗口失去焦点，自动关闭')
        cryptoWindow.close()
      }
    })

    // 加载窗口页面 (使用 Hash 模式)
    if (isDev) {
      const url = 'http://localhost:5173/#/crypto-window'
      console.log('[DEBUG] 加载窗口页面:', url)
      cryptoWindow.loadURL(url)
    }
    else {
      // 生产环境使用 Hash 模式，直接加载带 hash 的 URL
      const url = `file://${path.join(__dirname, '../dist/index.html')}#/crypto-window`
      console.log('[DEBUG] 加载窗口页面:', url)
      cryptoWindow.loadURL(url)
    }

    // 窗口准备显示时立即显示，然后发送已获取的数据
    cryptoWindow.once('ready-to-show', async () => {
      console.log('[DEBUG] 窗口 ready-to-show 事件触发')
      if (!cryptoWindow.isDestroyed()) {
        // 立即显示窗口
        console.log('[DEBUG] 显示窗口')
        cryptoWindow.show()
        cryptoWindow.focus()
        const bounds = cryptoWindow.getBounds()
        const isVisible = cryptoWindow.isVisible()
        const isFocused = cryptoWindow.isFocused()
        console.log('[DEBUG] 窗口已显示并获得焦点, isVisible=', isVisible, ', isFocused=', isFocused, ', bounds=', bounds)

        // 延迟30ms确保Vue组件已经mounted并注册了监听器
        await new Promise(resolve => setTimeout(resolve, 30))

        console.log('[DEBUG] 发送数据到窗口: mode=', mode, ', textLength=', textToProcess.length, ', contactsCount=', contacts.length)
        if (!cryptoWindow.isDestroyed()) {
          cryptoWindow.webContents.send('setup-dialog', {
            mode,
            text: textToProcess,
            contacts,
          })
        }
      }
    })

    // 监听窗口关闭
    cryptoWindow.on('closed', () => {
      if (this.cryptoWindow === cryptoWindow) {
        this.cryptoWindow = null
      }
    })

    // 监听处理结果
    const handleResult = (_, result) => {
      ipcMain.removeListener('crypto-result', handleResult)

      if (result && result.success && result.result) {
        clipboard.writeText(result.result)
        // 不需要通知，窗口会自动关闭，结果已复制到剪贴板
      }

      if (!cryptoWindow.isDestroyed()) {
        cryptoWindow.close()
      }
      if (this.cryptoWindow === cryptoWindow) {
        this.cryptoWindow = null
      }
    }
    ipcMain.on('crypto-result', handleResult)

    // 监听窗口大小调整请求
    ipcMain.on('resize-crypto-window', (_, height) => {
      if (cryptoWindow && !cryptoWindow.isDestroyed()) {
        const currentSize = cryptoWindow.getSize()
        cryptoWindow.setSize(currentSize[0], height)
      }
    })
  }

  /**
   * 获取联系人列表（包含密钥）
   */
  async getContactListWithKeys() {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      console.error('主窗口不存在或已销毁')
      return []
    }

    try {
      const result = await this.mainWindow.webContents.executeJavaScript(`
        (() => {
          if (window.contactService) {
            const store = window.contactService
            console.log('[主窗口] getContactListWithKeys: store.hasAuth =', store.hasAuth)
            const list = store.getContactList()
            console.log('[主窗口] getContactListWithKeys: list =', list)

            if (list === 'access_denied' || !Array.isArray(list)) {
              console.log('[主窗口] getContactListWithKeys: 返回空数组，原因=', list === 'access_denied' ? 'access_denied' : '不是数组')
              return []
            }

            // 获取每个联系人的密钥（hex格式）
            const contacts = list.map(name => {
              const key = store.getSecretKey(name)
              if (key instanceof Uint8Array) {
                // 将 Uint8Array 转换为 hex 字符串
                const hexKey = Array.from(key)
                  .map(b => b.toString(16).padStart(2, '0'))
                  .join('')
                return { name, key: hexKey }
              }
              return null
            }).filter(item => item !== null)
            console.log('[主窗口] getContactListWithKeys: 成功获取', contacts.length, '个联系人')
            return contacts
          }
          console.log('[主窗口] getContactListWithKeys: contactService 不存在')
          return []
        })()
      `)
      console.log('[DEBUG] getContactListWithKeys 返回:', result ? result.length : 0, '个联系人')
      return result || []
    }
    catch (error) {
      console.error('获取联系人列表失败:', error)
      return []
    }
  }

  /**
   * 设置应用解锁状态
   */
  setAppUnlocked(unlocked) {
    this.isAppUnlocked = unlocked
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('app-unlocked-state-changed', unlocked)
    }
  }

  /**
   * 处理文本加密/解密
   */
  async processText(text, action) {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      throw new Error('主窗口不存在或已销毁')
    }

    const result = await ipcMain.invoke(`${action}-text`, text)
    return result
  }

  /**
   * 显示通知
   */
  showNotification(message) {
    // 使用系统通知
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('show-notification', message)
    }
  }

  /**
   * 显示关于对话框
   */
  showAbout() {
    const { dialog } = require('electron')
    dialog.showMessageBox(this.mainWindow, {
      type: 'info',
      title: '关于千字密语',
      message: '千字密语桌面版',
      detail: `版本: ${app.getVersion()}

端到端加密通信工具
支持全局快捷键和系统托盘

━━━━━━━━━━━━━━━━━━━━━━━━━━
免责声明
━━━━━━━━━━━━━━━━━━━━━━━━━━

本软件按"现状"提供，不提供任何明示或暗示的保证。

• 用户需自行承担使用本软件的所有风险
• 开发者不对任何数据丢失、安全漏洞或其他损失负责
• 用户应遵守所在地区的法律法规
• 加密算法基于libsodium，但安全性取决于正确使用
• 请妥善保管密码和密钥，一旦丢失无法恢复
• 建议定期备份重要数据

使用本软件即表示您已阅读并同意上述条款。

© 2025 MJ`,
      buttons: ['确定'],
    })
  }

  /**
   * 获取应用图标
   */
  getAppIcon() {
    // 对于 macOS 托盘图标，创建一个简单的单色图标
    if (process.platform === 'darwin') {
      console.log('[getAppIcon] 创建 macOS 托盘图标')

      // 创建一个简单的黑色方块作为托盘图标（22x22像素，macOS 推荐尺寸）
      // 使用 Canvas 创建一个简单图标
      const size = 22
      const canvas = {
        width: size,
        height: size,
        data: Buffer.alloc(size * size * 4),
      }

      // 填充一个简单的黑色圆形
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = x - size / 2
          const dy = y - size / 2
          const distance = Math.sqrt(dx * dx + dy * dy)

          const index = (y * size + x) * 4
          if (distance < size / 2 - 2) {
            // 黑色圆形
            canvas.data[index] = 0 // R
            canvas.data[index + 1] = 0 // G
            canvas.data[index + 2] = 0 // B
            canvas.data[index + 3] = 255 // A
          }
          else {
            // 透明
            canvas.data[index] = 0
            canvas.data[index + 1] = 0
            canvas.data[index + 2] = 0
            canvas.data[index + 3] = 0
          }
        }
      }

      const icon = nativeImage.createFromBuffer(canvas.data, {
        width: size,
        height: size,
      })

      // macOS 托盘图标应该是模板图标，这样会自动适应明暗主题
      icon.setTemplateImage(true)
      console.log('[getAppIcon] 图标创建完成，是否为空:', icon.isEmpty())
      return icon
    }

    const iconPath = path.join(__dirname, 'assets', 'icon.png')

    // 检查图标文件是否存在
    if (fs.existsSync(iconPath)) {
      return iconPath
    }

    // 使用默认图标
    return nativeImage.createEmpty()
  }

  /**
   * 清理资源
   */
  cleanup() {
    // 注销全局快捷键
    globalShortcut.unregisterAll()

    // 销毁托盘
    if (this.tray) {
      this.tray.destroy()
      this.tray = null
    }

    console.log('应用资源清理完成')
  }
}

// 创建应用实例
const appInstance = new QianziDesktopApp()

// 导出应用实例供测试使用
module.exports = { appInstance }
