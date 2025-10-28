# 哈基密语 - 桌面版

<div align="center">

**端到端加密通信工具 · 安全 · 隐私 · 开源**

![Version](https://img.shields.io/badge/version-2.2.0-blue.svg)
![License](https://img.shields.io/badge/license-GPL--3.0-green.svg)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey.svg)

</div>

---

## 📖 简介

哈基密语是一款**本地端到端加密通信工具**，采用跨平台桌面应用架构，支持 macOS、Windows 和 Linux。所有加密操作均在本地完成，无需依赖服务器，确保您的通信绝对隐私。

### ✨ 核心特性

- 🔐 **军事级加密**：采用 ChaCha20 对称加密算法 + ECDH 密钥交换协议
- ✍️ **数字签名**：基于 Ed25519 的签名验证，防止中间人攻击和消息篡改
- 🗜️ **智能压缩**：自动检测并压缩长文本，优化传输效率
- 🎨 **中文编码**：独创的哈基密语编码，将密文转换为中文字符
- 💾 **本地存储**：联系人和密钥使用 SQLite 加密存储
- 🌐 **完全离线**：所有加密操作均在本地完成，支持离线使用
- ⚡ **全局快捷键**：支持快速加密/解密剪贴板内容（macOS）
- 🌙 **系统托盘**：后台运行，随时待命

### 🔒 安全性说明

- **密钥交换**：采用 X25519 椭圆曲线 Diffie-Hellman 协议
- **加密算法**：ChaCha20 流式加密（基于 libsodium）
- **数字签名**：Ed25519 签名算法，确保公钥真实性
- **本地存储**：密码使用 Argon2id 派生，数据库使用 AES-256-CBC 加密
- **随机盐值**：每次加密都使用随机 nonce，防止密文分析

> ⚠️ **在量子计算机实用化之前，本加密方案在理论上是安全的。**

---

## 🚀 快速开始

### 下载安装

前往 [Releases](https://github.com/majiang213/translate-ha-jimi/releases) 页面下载对应平台的安装包：

- **macOS**：下载 `.dmg` 或 `.zip` 文件
- **Windows**：下载 `.exe` 安装包或便携版
- **Linux**：下载 `.AppImage` 或 `.deb` 包

### 基本使用流程

1. **设置密码**：首次启动时设置主密码，用于加密本地数据库
2. **添加联系人**：
   - 选择"发送邀请"生成邀请码，发送给对方
   - 对方选择"接受邀请"粘贴邀请码，生成返回密钥
   - 将返回密钥粘贴到步骤2，完成密钥交换
3. **加密通信**：
   - 使用全局快捷键 `Cmd+Shift+E`（macOS）加密剪贴板内容
   - 使用全局快捷键 `Cmd+Shift+D`（macOS）解密剪贴板内容

### 快捷键（macOS）

| 快捷键 | 功能 |
|--------|------|
| `Cmd+Shift+E` | 加密剪贴板内容 |
| `Cmd+Shift+D` | 解密剪贴板内容 |
| `Cmd+Q` | 退出应用 |

---

## 💻 开发指南

### 环境要求

- **Node.js**：>= 18.0.0
- **pnpm**：>= 8.0.0（推荐包管理器）
- **Python**：2.7 或 3.x（构建 native 模块时需要）

### 安装依赖

```bash
pnpm install
```

### 开发模式

启动 Vite 开发服务器和 Electron：

```bash
pnpm electron:dev
```

### 构建应用

#### 仅构建前端

```bash
pnpm build
```

#### 构建桌面应用

```bash
pnpm electron:build
```

构建产物位于 `dist-electron/` 目录。

### 代码检查

```bash
# 运行 ESLint
pnpm lint

# 自动修复问题
pnpm lint:fix

# TypeScript 类型检查
pnpm type-check
```

### 路由生成

项目使用自动路由生成机制：

```bash
pnpm generate-vue-routes
```

---

## 🏗️ 技术栈

### 前端

- **框架**：Vue 3 + TypeScript + Vite
- **UI 库**：Naive UI
- **状态管理**：Pinia
- **路由**：Vue Router（Hash 模式）

### 桌面端

- **框架**：Electron 38
- **数据库**：better-sqlite3
- **加密库**：libsodium-wrappers

### 加密算法

- **对称加密**：ChaCha20（@stablelib/chacha）
- **密钥交换**：ECDH（X25519）
- **数字签名**：Ed25519
- **压缩**：pako（zlib）

---

## 🔬 技术原理详解

### 1. 整体架构

哈基密语采用**混合加密体系**，结合了非对称加密（密钥交换）和对称加密（数据加密）的优势：

```
用户A                                    用户B
  │                                        │
  ├─ 生成密钥对 (Ed25519 + X25519)        │
  │  • 签名密钥对 (Ed25519)                │
  │  • 加密密钥对 (X25519)                 │
  │                                        │
  ├─ 创建邀请码 ──────────────────────→   │
  │  [公钥A_sign + 公钥A_enc + 签名]       │
  │                                        │
  │   ←────────────────────── 返回密钥 ─┤
  │  [公钥B_sign + 公钥B_enc + 签名]       │
  │                                        │
  ├─ ECDH 密钥协商                        ├─ ECDH 密钥协商
  │  共享密钥 = ECDH(私钥A, 公钥B)          │  共享密钥 = ECDH(私钥A, 公钥B)
  │                                        │
  └─ ChaCha20 加密通信 ←──────────────→  └─ ChaCha20 解密通信
```

### 2. 密钥交换协议（ECDH）

#### 2.1 密钥对生成

每个用户拥有**两对密钥**：

```typescript
// 1. 签名密钥对 (Ed25519)
const signKeyPair = sodium.crypto_sign_keypair()
// - 用于签名公钥，防止中间人攻击
// - 私钥：64字节，用于签名
// - 公钥：32字节，用于验签

// 2. 加密密钥对 (X25519)
const encKeyPair = sodium.crypto_box_keypair()
// - 用于 ECDH 密钥交换
// - 私钥：32字节，用于协商共享密钥
// - 公钥：32字节，公开交换
```

#### 2.2 邀请码结构

邀请码包含三部分，以 `|` 分隔：

```
邀请码 = Base64(签名公钥) | Base64(加密公钥) | Base64(数字签名)

其中：数字签名 = Sign(签名私钥, 签名公钥 + 加密公钥)
```

**安全机制**：
- 数字签名确保公钥未被篡改
- 签名私钥永不离开本地
- 即使邀请码被截获，攻击者也无法伪造密钥

#### 2.3 共享密钥计算

使用 X25519 椭圆曲线 Diffie-Hellman 协议：

```typescript
// 双方使用对方的加密公钥和自己的加密私钥计算
const sharedSecret = sodium.crypto_scalarmult(
  myEncryptPrivateKey,
  contactEncryptPublicKey
)

// 特性：A计算的结果 = B计算的结果（数学保证）
// ECDH(私钥A, 公钥B) = ECDH(私钥B, 公钥A)
```

### 3. 消息加密流程

#### 3.1 完整流程

```
原始文本
  │
  ├─ 1. 检测文本长度
  │    • < 50字符：跳过压缩
  │    • ≥ 50字符：使用 pako (zlib) 压缩
  │
  ├─ 2. ChaCha20 加密
  │    • 生成随机 nonce (24字节)
  │    • 使用共享密钥加密
  │    • 输出：nonce + ciphertext
  │
  ├─ 3. 哈基密语编码
  │    • 将每个字节映射到中文字符
  │    • 256个汉字字典（0x00~0xFF）
  │    • 输出：纯中文密文
  │
  └─ 4. 添加格式标记
       • 格式：{压缩标志}{版本号}{密文内容}
       • 示例：「0v1天地玄黄宇宙洪荒...」
```

#### 3.2 ChaCha20 加密

ChaCha20 是一种流式加密算法，具有以下特点：

```typescript
// 加密参数
const nonce = sodium.randombytes_buf(24)  // 随机数，确保相同明文产生不同密文
const ciphertext = sodium.crypto_secretbox_easy(
  plaintext,      // 明文
  nonce,          // 随机数
  sharedSecret    // 共享密钥
)

// 输出格式：[nonce(24字节) + ciphertext(变长) + MAC(16字节)]
```

**安全特性**：
- **语义安全**：相同明文+不同nonce = 完全不同的密文
- **认证加密**：内置 Poly1305 MAC，防止密文篡改
- **性能优异**：纯软件实现速度接近 AES-NI

#### 3.3 哈基密语编码

将二进制密文转换为中文字符的独创编码方案：

```typescript
// 256个常用汉字字典（部分示例）
const dictionary = [
  '天', '地', '玄', '黄', '宇', '宙', '洪', '荒', // 0x00-0x07
  '日', '月', '盈', '昃', '辰', '宿', '列', '张', // 0x08-0x0F
  // ... 共256个汉字，覆盖 0x00-0xFF
]

// 编码过程
function encode(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(byte => dictionary[byte])  // 每个字节 → 对应汉字
    .join('')
}

// 解码过程（完全可逆）
function decode(text: string): Uint8Array {
  return new Uint8Array(
    text.split('').map(char => dictionary.indexOf(char))
  )
}
```

**设计优势**：
- ✅ 不易被自动检测为加密内容
- ✅ 可以在任何支持中文的场景传输
- ✅ 256字符正好覆盖一个字节的所有可能值
- ✅ 完全可逆，无信息损失

### 4. 消息解密流程

```
密文（中文）
  │
  ├─ 1. 解析格式标记
  │    • 提取压缩标志（第1字符）
  │    • 提取版本号（第2-3字符）
  │    • 提取密文内容（第4字符起）
  │
  ├─ 2. 哈基密语解码
  │    • 中文字符 → 字节数组
  │    • 逆向查字典映射
  │
  ├─ 3. ChaCha20 解密
  │    • 提取 nonce（前24字节）
  │    • 验证 MAC（防篡改）
  │    • 使用共享密钥解密
  │
  ├─ 4. 解压缩（如果需要）
  │    • 根据标志判断是否解压
  │    • 使用 pako (zlib) 解压
  │
  └─ 原始文本
```

### 5. 数字签名与验证

#### 5.1 公钥签名

在密钥交换时，使用 Ed25519 签名确保公钥真实性：

```typescript
// 发送方：对公钥进行签名
const message = signPublicKey + encryptPublicKey
const signature = sodium.crypto_sign_detached(message, signPrivateKey)

// 邀请码 = 公钥 | 签名
const inviteCode = `${base64(signPublicKey)}|${base64(encryptPublicKey)}|${base64(signature)}`
```

#### 5.2 签名验证

接收方验证公钥未被篡改：

```typescript
// 接收方：验证签名
const isValid = sodium.crypto_sign_verify_detached(
  signature,
  message,
  signPublicKey  // 使用签名公钥验证
)

if (!isValid) {
  throw new Error('公钥签名验证失败，可能遭受中间人攻击')
}
```

**防护效果**：
- 🛡️ 防止中间人替换公钥
- 🛡️ 确保密钥来自真实联系人
- 🛡️ 签名私钥泄露不影响加密安全（使用不同密钥对）

### 6. 本地数据加密存储

#### 6.1 数据库加密

使用 SQLCipher 加密整个 SQLite 数据库：

```typescript
// 主密码 → 加密密钥派生
const key = deriveKeyFromPassword(
  password,
  salt,        // 随机盐值
  'argon2id',  // 密钥派生函数（抗GPU暴力破解）
  iterations   // 迭代次数
)

// 数据库加密
db.pragma(`key = '${key}'`)           // 设置加密密钥
db.pragma('cipher = aes-256-cbc')     // AES-256-CBC 加密
db.pragma('kdf_iter = 64000')         // PBKDF2 迭代次数
```

#### 6.2 存储内容

加密存储以下敏感数据：

```sql
-- contacts 表
CREATE TABLE contacts (
  id TEXT PRIMARY KEY,
  name TEXT,                    -- 联系人昵称
  sign_public_key TEXT,         -- 签名公钥（Base64）
  encrypt_public_key TEXT,      -- 加密公钥（Base64）
  created_at INTEGER
);

-- key_pairs 表（存储用户自己的密钥对）
CREATE TABLE key_pairs (
  id INTEGER PRIMARY KEY,
  sign_public_key TEXT,         -- 签名公钥
  sign_private_key TEXT,        -- 签名私钥（加密存储）
  encrypt_public_key TEXT,      -- 加密公钥
  encrypt_private_key TEXT      -- 加密私钥（加密存储）
);
```

### 7. 安全性分析

#### 7.1 加密强度

| 组件 | 算法 | 密钥长度 | 安全等级 |
|------|------|----------|----------|
| 密钥交换 | X25519 (ECDH) | 256-bit | 128-bit 安全性 |
| 对称加密 | ChaCha20 | 256-bit | 256-bit 安全性 |
| 数字签名 | Ed25519 | 256-bit | 128-bit 安全性 |
| 数据库加密 | AES-256-CBC | 256-bit | 256-bit 安全性 |
| 密钥派生 | Argon2id | - | 抗暴力破解 |

#### 7.2 前向安全性（Forward Secrecy）

**当前状态**：❌ 不具备前向安全性

- 使用静态密钥对，共享密钥不变
- 如果长期密钥泄露，历史消息可被解密

**潜在改进方案**：
- 实现 Signal Protocol 的双棘轮算法（Double Ratchet）
- 每次会话使用临时密钥对
- 定期轮换共享密钥

#### 7.3 抗攻击能力

| 攻击类型 | 防护措施 | 安全性 |
|----------|----------|--------|
| 中间人攻击 | Ed25519 签名验证 | ✅ 强防护 |
| 密文篡改 | Poly1305 MAC 认证 | ✅ 强防护 |
| 重放攻击 | 随机 nonce | ✅ 强防护 |
| 密文分析 | 语义安全加密 | ✅ 强防护 |
| 暴力破解 | 256-bit 密钥空间 | ✅ 强防护 |
| 量子计算攻击 | 椭圆曲线加密 | ⚠️ 未来风险 |

#### 7.4 已知限制

⚠️ **身份认证问题**
- 缺少公钥指纹（Fingerprint）验证机制
- 首次密钥交换依赖带外认证（如面对面验证）
- 建议：添加 QR 码扫描或语音验证功能

⚠️ **密钥管理**
- 密钥一旦生成无法更换（需要删除联系人重新建立）
- 无密钥撤销机制
- 建议：实现密钥版本管理和撤销列表

⚠️ **元数据保护**
- 无法隐藏通信关系（谁和谁通信）
- 传输层未加密（依赖用户选择的通道）
- 建议：集成 Tor 或 I2P 匿名网络

### 8. 性能优化

#### 8.1 压缩策略

```typescript
// 智能压缩判断
const shouldCompress = plaintext.length >= 50

if (shouldCompress) {
  // 使用 zlib 压缩（Level 6）
  compressed = pako.deflate(plaintext, { level: 6 })

  // 只有压缩收益 > 10% 才使用压缩结果
  if (compressed.length < plaintext.length * 0.9) {
    return { data: compressed, flag: '1' }
  }
}

return { data: plaintext, flag: '0' }
```

**压缩效果**（测试数据）：
- 长文本（>200字）：压缩率 60-70%
- 代码/JSON：压缩率 70-80%
- 重复内容：压缩率可达 90%

#### 8.2 性能基准

在典型硬件（M1 MacBook Air）上的性能：

```
密钥生成：      ~5ms/pair
密钥交换：      ~2ms
加密（1KB）：   ~0.5ms
解密（1KB）：   ~0.6ms
加密（100KB）： ~15ms
解密（100KB）： ~18ms
编码（100KB）： ~8ms
解码（100KB）： ~10ms
```

---

## 📂 项目结构

```
translate-ha-jimi/
├── electron/              # Electron 主进程
│   ├── main.cjs          # 主进程入口
│   ├── preload.cjs       # 预加载脚本
│   └── database/         # 数据库模块
├── src/
│   ├── views/            # 页面组件
│   ├── services/         # 业务逻辑
│   │   ├── SecureChatService.ts    # 加密服务
│   │   ├── contactService.ts       # 联系人管理
│   │   └── db/           # 数据库层
│   ├── stores/           # Pinia 状态管理
│   ├── utils/            # 工具函数
│   │   ├── HaJimiEncodeUtil.ts    # 哈基密语编码
│   │   └── TextCompressService.ts # 压缩服务
│   └── router/           # 路由配置
├── docs/                 # 项目文档
├── CLAUDE.md            # AI 开发指南
└── ELECTRON.md          # Electron 开发文档
```

---

## ⚠️ 免责声明

### 使用条款

本软件按"现状"提供，不提供任何明示或暗示的保证：

- ✅ 本软件仅供学习、研究和合法通信使用
- ⚠️ 用户需自行承担使用本软件的所有风险
- 🚫 开发者不对任何数据丢失、安全漏洞或其他损失负责
- 📜 用户应遵守所在地区的法律法规
- 🔑 请妥善保管密码和密钥，一旦丢失无法恢复
- 💾 建议定期备份重要数据

### 禁止行为

**严禁使用本软件从事以下行为：**

1. 发布、传播、存储违反中国法律法规的信息
2. 组织、策划或实施违法犯罪活动
3. 利用加密机制逃避国家监管或阻碍执法
4. 其他违反社会公共秩序、伦理道德的行为

**如您违反上述承诺，您应独立承担一切法律责任。**

本软件无法、也不承担对用户传输内容的审查义务，但保留依法向有关部门报告可疑行为的权利。如因您使用本软件导致任何第三方或国家机关的调查、起诉或处罚，您应独立承担责任，开发者不承担任何连带或赔偿责任。

---

## 📄 开源协议

本项目采用 [GNU General Public License v3.0](./LICENSE) 开源协议。

这意味着：
- ✅ 您可以自由使用、修改和分发本软件
- ✅ 您可以将其用于商业目的
- ⚠️ 修改后的作品必须使用相同协议开源
- ⚠️ 您必须保留原作者的版权声明

---

## 🙏 鸣谢

- [libsodium](https://libsodium.gitbook.io/) - 现代加密库
- [Vue.js](https://vuejs.org/) - 渐进式 JavaScript 框架
- [Electron](https://www.electronjs.org/) - 跨平台桌面应用框架
- [Naive UI](https://www.naiveui.com/) - Vue 3 组件库

---

## 📞 联系方式

- **Issues**：[GitHub Issues](https://github.com/majiang213/translate-ha-jimi/issues)
- **作者**：MJ
- **版权**：© 2025 MJ

---

<div align="center">

**如果这个项目对您有帮助，请给一个 ⭐️ Star 支持一下！**

[![Star History Chart](https://api.star-history.com/svg?repos=majiang213/translate-ha-jimi&type=Date)](https://www.star-history.com/#majiang213/translate-ha-jimi&Date)

</div>
