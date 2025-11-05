# 千字密语

<div align="center">

**端到端加密工具 · 千字文编码 · 本地加密**

![Version](https://img.shields.io/badge/version-2.2.0-blue.svg)
![License](https://img.shields.io/badge/license-GPL--3.0-green.svg)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey.svg)

</div>

## 简介

在微信/QQ 上安全发送比特币助记词、API Key 等敏感信息的加密工具。

**核心特性**：

- ChaCha20-Poly1305 端到端加密
- ECDH (X25519) 密钥交换 + Ed25519 数字签名
- 千字文编码（密文看起来像古文，降低被检测概率）
- 本地加密，不依赖服务器
- macOS 快捷键：`Cmd+Shift+E` 加密、`Cmd+Shift+D` 解密

**使用场景**：临时、低频的敏感信息交换。不是要替代 Signal，而是填补"在现有通讯工具上安全传输"这个细分场景。

## 快速开始

**添加联系人**：
1. 选择"发送邀请"生成邀请码（一串中文）
2. 对方选择"接受邀请"粘贴邀请码，生成返回密钥
3. 粘贴返回密钥，完成密钥交换

**加密通信**：
- 复制明文 → `Cmd+Shift+E` → 密文自动进入剪贴板 → 在微信发送
- 收到密文 → 复制 → `Cmd+Shift+D` → 明文自动进入剪贴板

## 技术实现

**加密流程**：

```
原文 → 压缩（可选）→ ChaCha20 加密 → 千字文编码 → 密文
```

- 随机 nonce（防重放攻击）
- Poly1305 MAC（防篡改）
- 256 个千字文字符映射（0x00-0xFF）

**已实现**：

- ✅ 端到端加密（ChaCha20）
- ✅ 密钥交换认证（Ed25519 签名）
- ✅ 防重放攻击（随机 nonce）
- ✅ 防篡改（Poly1305 MAC）

**已知限制**：

- ❌ 无前向安全（私钥泄露，历史消息能被解密）
- ❌ 密钥交换需要带外验证（首次交换建议面对面或视频）
- ❌ 数据库未加密（联系人列表可见）
- ❌ 无元数据保护（微信知道你在和谁聊）

## 开发

**环境要求**：Node.js >= 18、pnpm >= 8

```bash
pnpm install          # 安装依赖
pnpm electron:dev     # 开发模式
pnpm electron:build   # 构建应用
```

**技术栈**：Vue 3 + TypeScript + Vite + Electron 38 + libsodium

## 免责声明

本软件仅供学习、研究和合法通信使用。用户需自行承担使用风险。

**严禁用于**：违法信息传播、组织违法活动、逃避监管、阻碍执法等。违反者独立承担法律责任。

请遵守所在地区法律法规。妥善保管密钥，丢失后无法恢复。

## 开源协议

本项目采用 [GPL-3.0](./LICENSE) 开源协议。可自由使用、修改和分发，修改后的作品必须使用相同协议开源。

## 参考

- 原项目：[translate-ha-jimi](https://github.com/wifi504/translate-ha-jimi)（哈基密语）
- 加密库：[libsodium](https://libsodium.gitbook.io/)

---

**作者**：MJ | **仓库**：[majiang213/translate-ha-jimi](https://github.com/majiang213/translate-ha-jimi) | **Issues**：[提交反馈](https://github.com/majiang213/translate-ha-jimi/issues)
