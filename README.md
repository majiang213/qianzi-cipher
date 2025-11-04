# 千字密语 - 桌面版

<div align="center">

**端到端加密通信工具 · 本地加密 · 开源**

![Version](https://img.shields.io/badge/version-2.2.0-blue.svg)
![License](https://img.shields.io/badge/license-GPL--3.0-green.svg)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey.svg)

</div>

---

## 📖 简介

千字密语是一款**本地端到端加密工具**，将加密文本转换为中文字符。所有加密操作均在本地完成，不依赖服务器。

### ✨ 核心特性

- 🔐 **端到端加密**：ChaCha20 对称加密 + ECDH 密钥交换
- ✍️ **数字签名**：Ed25519 签名验证，防止中间人攻击
- 🎨 **中文编码**：将密文映射为 256 个中文字符
- 🗜️ **智能压缩**：长文本自动压缩
- 💾 **本地存储**：联系人信息保存在本地 SQLite 数据库
- ⚡ **快捷键**：支持快速加密/解密剪贴板（macOS）

### 🔒 加密技术

- **密钥交换**：X25519 (ECDH)
- **对称加密**：ChaCha20 (libsodium)
- **数字签名**：Ed25519
- **压缩算法**：zlib (pako)

---

## 🚀 快速开始

### 使用流程

1. **添加联系人**：
   - 选择"发送邀请"生成邀请码
   - 对方选择"接受邀请"粘贴邀请码，生成返回密钥
   - 粘贴返回密钥，完成密钥交换

2. **加密通信**：
   - macOS: `Cmd+Shift+E` 加密剪贴板
   - macOS: `Cmd+Shift+D` 解密剪贴板

---

## 💻 开发指南

### 环境要求

- Node.js >= 18.0.0
- pnpm >= 8.0.0

### 安装与运行

```bash
# 安装依赖
pnpm install

# 开发模式
pnpm electron:dev

# 构建应用
pnpm electron:build
```

### 其他命令

```bash
pnpm lint              # 代码检查
pnpm lint:fix          # 自动修复
pnpm type-check        # 类型检查
pnpm generate-vue-routes  # 生成路由
```

---

## 🏗️ 技术栈

- **前端**：Vue 3 + TypeScript + Vite
- **UI**：Naive UI
- **桌面**：Electron 38
- **数据库**：better-sqlite3
- **加密**：libsodium-wrappers + @stablelib/chacha

---

## 🔬 工作原理

### 密钥交换

1. 用户生成两对密钥：
   - Ed25519 签名密钥对（用于身份验证）
   - X25519 加密密钥对（用于密钥交换）

2. 通过邀请码交换公钥，格式：
   ```
   Base64(签名公钥) | Base64(加密公钥) | Base64(签名)
   ```

3. 使用 ECDH 计算共享密钥

### 加密流程

```
原文 → 压缩（可选）→ ChaCha20 加密 → 中文编码 → 密文
```

- 每次加密使用随机 nonce
- 内置 Poly1305 MAC 防篡改
- 256 个中文字符映射（0x00-0xFF）

### 安全特性

✅ **已实现**：
- 端到端加密（ChaCha20）
- 密钥交换认证（Ed25519 签名）
- 防重放攻击（随机 nonce）
- 防篡改（Poly1305 MAC）

⚠️ **限制**：
- 不支持前向安全（Forward Secrecy）
- 密钥交换需要带外验证（建议面对面或可信通道）
- 数据库未加密（密钥已加密存储，但数据库文件本身未加密）

---

## 📂 项目结构

```
translate-ha-jimi/
├── electron/           # Electron 主进程
│   ├── main.cjs
│   └── database/       # SQLite 数据库
├── src/
│   ├── views/          # 页面组件
│   ├── services/       # 业务逻辑
│   │   └── SecureChatService.ts  # 加密服务
│   ├── utils/
│   │   ├── QianziCodec.ts   # 千字文编解码器
│   │   └── TextCompressService.ts # 压缩
│   └── router/         # 路由
└── docs/               # 文档
```

---

## ⚠️ 免责声明

**使用条款**：

- ✅ 本软件仅供学习、研究和合法通信使用
- ⚠️ 用户需自行承担使用风险
- 🚫 开发者不对数据丢失、安全漏洞或其他损失负责
- 📜 请遵守所在地区法律法规
- 🔑 请妥善保管密码和密钥，丢失后无法恢复

**严禁用于**：

1. 违反法律法规的信息传播
2. 组织、策划违法犯罪活动
3. 逃避监管或阻碍执法
4. 其他违反公序良俗的行为

**违反上述规定，用户需独立承担法律责任。**

---

## 📄 开源协议

本项目采用 [GPL-3.0](./LICENSE) 开源协议。

- ✅ 可自由使用、修改和分发
- ✅ 可用于商业目的
- ⚠️ 修改后的作品必须使用相同协议开源
- ⚠️ 必须保留原作者版权声明

---

## 🙏 鸣谢

- [libsodium](https://libsodium.gitbook.io/) - 加密库
- [Vue.js](https://vuejs.org/) - 前端框架
- [Electron](https://www.electronjs.org/) - 桌面框架
- [Naive UI](https://www.naiveui.com/) - UI 组件库

---

## 📞 联系方式

- **Issues**：[GitHub Issues](https://github.com/majiang213/translate-ha-jimi/issues)
- **作者**：MJ
- **版权**：© 2025 MJ

---

<div align="center">

**如果这个项目对您有帮助，欢迎 Star ⭐️**

[![Star History Chart](https://api.star-history.com/svg?repos=majiang213/translate-ha-jimi&type=Date)](https://www.star-history.com/#majiang213/translate-ha-jimi&Date)

</div>
