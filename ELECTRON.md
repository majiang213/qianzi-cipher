# 哈基密语桌面版使用指南

## 概述

哈基密语桌面版是基于 Electron 的端到端加密聊天工具，将原有的 Web 应用扩展为功能完整的桌面应用。提供全局快捷键、系统托盘集成、离线使用等桌面特有功能。

## 功能特性

### 🔐 端到端加密
- 使用 ChaCha20-Poly1305 算法进行文本加密
- 支持 Ed25519 数字签名和 X25519 密钥交换
- 自动文本压缩优化传输效率

### 🖥️ 桌面特性
- **全局快捷键**：`Ctrl+Shift+H` 快速显示/隐藏窗口
- **系统托盘**：最小化到托盘，支持右键菜单
- **离线使用**：完全客户端加密，无需网络连接
- **跨平台**：支持 Windows、macOS、Linux

### ⚡ 快速操作
- **剪贴板加密**：快速加密剪贴板内容
- **自动解密**：智能识别并解密哈基密语
- **联系人管理**：支持多联系人密钥管理

## 安装与启动

### 开发环境运行

1. **安装依赖**
   ```bash
   pnpm install
   ```

2. **启动开发模式**
   ```bash
   pnpm run electron:dev
   ```
   此命令会同时启动 Vite 开发服务器和 Electron 应用

3. **单独启动 Electron**
   ```bash
   pnpm run electron
   ```

### 生产构建

1. **构建应用**
   ```bash
   pnpm run electron:build
   ```

2. **打包分发**
   ```bash
   pnpm run dist
   ```
   将在 `dist/` 目录生成对应平台的安装包

## 使用说明

### 首次使用

1. **设置密码**
   - 启动应用后首先设置主密码
   - 主密码用于保护本地存储的联系人密钥

2. **添加联系人**
   - 点击"联系人管理"
   - 添加新联系人并设置共享密钥
   - 密钥将用于加密/解密通信内容

### 加密操作

1. **文本加密**
   - 在左侧输入框输入原文
   - 选择对应联系人
   - 右侧自动显示加密后的哈基密语

2. **全局快捷键加密**
   - 按 `Ctrl+Shift+H` 显示应用
   - 或使用系统托盘菜单快速操作

### 解密操作

1. **文本解密**
   - 在左侧输入框粘贴哈基密语
   - 应用自动识别并尝试解密
   - 会自动匹配对应的联系人密钥

2. **智能联系人匹配**
   - 如果当前联系人密钥无法解密
   - 系统会遍历所有联系人密钥
   - 找到匹配密钥后自动切换联系人

### 系统托盘功能

- **左键点击**：显示/隐藏主窗口
- **右键菜单**：
  - 显示窗口
  - 快速加密剪贴板
  - 退出应用

## 桌面特有功能

### IPC 通信架构

桌面版使用 Electron 的 IPC 机制实现安全的进程间通信：

- **主进程** (`electron/main.js`)：管理窗口、系统托盘、全局快捷键
- **渲染进程** (`src/`)：Vue 应用界面
- **预加载脚本** (`electron/preload.js`)：安全的 API 桥梁

### 全局快捷键

- `Ctrl+Shift+H` (Windows/Linux) 或 `Cmd+Shift+H` (macOS)
- 可在任意应用中使用，快速调出哈基密语窗口
- 支持后台运行时的快速访问

### 系统集成

- **开机自启**：可选择开机时自动启动应用
- **系统通知**：操作完成后显示系统通知
- **文件关联**：计划支持 .hajimi 文件格式

## 技术架构

### 前端框架
- **Vue 3** + **TypeScript**：现代化响应式界面
- **Naive UI**：美观的组件库
- **Service Classes**：纯 TypeScript 状态管理
- **SQLite**：本地数据库存储（better-sqlite3）
- **Vite**：快速构建工具

### Electron 集成
- **上下文隔离**：确保安全性
- **Node.js 集成**：禁用以提高安全性
- **预加载脚本**：提供安全的 API 访问

### 加密服务
- **SecureChatService**：核心加密服务
- **HaJimiEncodeUtil**：中文字符编码
- **TextCompressService**：文本压缩优化

## 配置文件

### package.json 配置
```json
{
  "main": "electron/main.js",
  "homepage": "./",
  "scripts": {
    "electron": "electron electron/main.js",
    "electron:dev": "concurrently \"pnpm run dev\" \"wait-on http://localhost:5173 && electron electron/main.js\"",
    "electron:build": "pnpm run build && electron-builder"
  }
}
```

### Vite 配置适配
- 检测 Electron 环境：`process.env.ELECTRON === 'true'`
- 调整基础路径：`base: isElectron ? './' : '/hajimi/'`
- 优化构建目标：`target: isElectron ? 'chrome108' : 'es2015'`

## 安全特性

### 上下文隔离
- 启用 `contextIsolation: true`
- 禁用 `nodeIntegration: false`
- 通过预加载脚本暴露必要 API

### 本地数据保护
- 所有密钥使用主密码加密存储
- 不会向外部服务器发送任何数据
- 完全离线的端到端加密

### 进程间通信安全
- 使用 `contextBridge` 安全暴露 API
- 严格的 IPC 通道验证
- 防止恶意代码注入

## 故障排除

### 常见问题

1. **应用无法启动**
   - 检查是否已安装 Node.js 16+
   - 确认 pnpm 依赖已正确安装
   - 查看控制台错误信息

2. **快捷键不生效**
   - 确认快捷键未被其他应用占用
   - 检查系统权限设置
   - 重启应用尝试重新注册

3. **加密/解密失败**
   - 确认已设置主密码并解锁
   - 检查联系人密钥是否正确
   - 验证输入文本格式

### 调试模式

开发环境下按 `F12` 打开开发者工具，查看详细日志信息。

## 更新日志

### v2.2.0 (当前版本)
- ✅ 完整的 Electron 桌面应用支持
- ✅ 全局快捷键和系统托盘集成
- ✅ IPC 通信架构实现
- ✅ 完善的 TypeScript 类型定义
- ✅ 跨平台构建支持

## 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 创建 Pull Request

## 许可证

本项目遵循原项目许可证。
