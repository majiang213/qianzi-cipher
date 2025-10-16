# translate-ha-jimi - Technical Specification

**Author:** MJ
**Date:** 2025-10-16
**Project Level:** 0 (Single atomic change)
**Project Type:** desktop (Electron Desktop Application)
**Development Context:** brownfield

---

## 变更概述

**功能：** 将联系人存储从 localStorage 迁移到 SQLite 数据库

**实施原因：**
- 避免 localStorage 容量限制（5-10MB）
- 为大量联系人场景做准备，提升性能
- 支持复杂查询和索引
- 充分利用 Electron 桌面应用能力

**目标：**
- 使用 better-sqlite3 实现联系人数据库存储
- 实现加密安全性（PBKDF2 + AES-256-GCM）
- 设计清晰的 API 接口，便于前端调用
- **首次实现，无历史包袱**

---

## Source Tree Structure

### 新增文件

```
src/
├── services/
│   └── db/
│       ├── index.ts                # 统一导出
│       ├── sqlite.ts               # SQLite 存储实现（Renderer 层）
│       ├── crypto.ts               # 加密/解密服务
│       └── types.ts                # 类型定义

electron/
├── ipc/
│   └── database.ts                 # 数据库 IPC 处理器
└── database/
    └── contacts.ts                 # 联系人数据库服务（Main 进程）

types/
└── electron.d.ts                   # IPC 接口类型定义
```

**文件命名规范说明：**
- **功能模块文件：** 小写简洁名（如 `sqlite.ts`, `migration.ts`, `crypto.ts`）
- **IPC 处理器：** `database.ts`（单数，表示数据库处理器）
- **数据库服务：** `contacts.ts`（复数，表示联系人集合）
- **类型定义：** `types.ts` 或 `xxx.d.ts`

### 修改文件

```
src/services/contactService.ts          # 联系人服务（从 Pinia store 重构为 Service 类）
electron/main.cjs                       # 注册数据库 IPC 处理器
package.json                            # 添加 better-sqlite3 依赖
```

### 数据库文件位置

**userData 说明：** Electron 应用数据目录（`app.getPath('userData')`）

- **macOS：** `~/Library/Application Support/translate-ha-jimi`

```
{userData}/
├── contacts.db                          # SQLite 数据库文件（主文件）
├── contacts.db-shm                      # 共享内存文件（WAL 模式）
└── contacts.db-wal                      # 预写日志文件（WAL 模式）
```

**文件说明：**
- `contacts.db` - 主数据库文件，存储所有联系人表和索引
- `contacts.db-shm` - 共享内存文件（WAL 模式自动生成）
- `contacts.db-wal` - 预写日志文件（WAL 模式自动生成）

**WAL 模式优势：**
- ✅ 更好的并发性能（读写不互斥）
- ✅ 更快的事务提交
- ✅ 崩溃恢复能力强
- ✅ 由 better-sqlite3 自动管理，无需手动操作

---

## Technical Approach

### 整体架构

```
┌─────────────────────────────────────────────────────────┐
│                    Renderer Process                      │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │  contactService (Service Class)                  │  │
│  │  - 纯 TypeScript 类，无响应式包装                 │  │
│  └──────────────┬───────────────────────────────────┘  │
│                 │                                        │
│  ┌──────────────▼───────────────────────────────────┐  │
│  │  sqliteStorage.ts                                │  │
│  │  - IPC 通信封装                                   │  │
│  │  - 加密/解密逻辑                                  │  │
│  └──────────────┬───────────────────────────────────┘  │
│                 │ IPC (contextBridge)                   │
└─────────────────┼────────────────────────────────────────┘
                  │
┌─────────────────▼────────────────────────────────────────┐
│                    Main Process                          │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │  database IPC Handler                            │  │
│  │  - contacts:query, contacts:insert, etc.        │  │
│  └──────────────┬───────────────────────────────────┘  │
│                 │                                        │
│  ┌──────────────▼───────────────────────────────────┐  │
│  │  contactsDb.ts (better-sqlite3)                  │  │
│  │  - 数据库连接管理                                 │  │
│  │  - CRUD 操作                                      │  │
│  │  - 事务管理                                       │  │
│  └──────────────┬───────────────────────────────────┘  │
│                 │                                        │
│  ┌──────────────▼───────────────────────────────────┐  │
│  │  contacts.db (SQLite 文件)                       │  │
│  └──────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
```

### 核心设计决策

**1. 加密层级**
- **应用层加密**：每个联系人的密钥字段单独加密（AES-256-GCM）
- **不使用 SQLCipher**：避免额外依赖和复杂性
- **密码派生**：保持现有 PBKDF2 (100,000 iterations) + SHA-256

**2. IPC 通信模式**
- **同步 IPC**：使用 `invoke/handle` 模式确保数据一致性
- **批量操作**：支持批量插入和查询以提高性能
- **错误传播**：完整的错误信息从 main 进程传递到 renderer

**3. 实施策略**
- **首次实现**：直接采用 SQLite 作为存储方案
- **无历史包袱**：无需考虑数据迁移和向后兼容性
- **简洁架构**：专注核心功能，避免不必要的复杂性

---

## Implementation Stack

### 核心依赖

| 依赖 | 版本 | 用途 |
|------|------|------|
| **better-sqlite3** | ^11.7.0 | SQLite 数据库（同步 API，高性能） |
| **@types/better-sqlite3** | ^7.6.12 | TypeScript 类型定义 |

### 现有技术栈（保持不变）

| 技术 | 版本 | 说明 |
|------|------|------|
| Electron | 当前版本 | 桌面应用框架 |
| Vue 3 | 当前版本 | 前端框架 |
| TypeScript | 当前版本 | 类型系统 |
| Web Crypto API | 浏览器原生 | 加密功能 |

### 构建配置

需要在 `electron-builder` 配置中添加 native 依赖处理：

```json
{
  "build": {
    "extraFiles": [
      {
        "from": "node_modules/better-sqlite3/build/Release",
        "to": ".",
        "filter": ["*.node"]
      }
    ]
  }
}
```

---

## Technical Details

### 1. 数据库表结构

**命名规范：**
- **表名：** snake_case（SQLite 惯例）
- **字段名：** snake_case
- **类名/接口名：** PascalCase（TypeScript 规范）
- **文件名：** camelCase.ts

```sql
-- 联系人表
CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,  -- 自增主键
    nickname TEXT NOT NULL UNIQUE,         -- 昵称（唯一约束）
    encrypted_key TEXT NOT NULL,           -- Base64 编码的加密密钥（AES-GCM）
    key_iv TEXT NOT NULL,                  -- Base64 编码的密钥加密 IV
    key_salt TEXT NOT NULL,                -- Base64 编码的密钥派生 salt
    note TEXT DEFAULT '',                  -- 备注
    created_at INTEGER NOT NULL,           -- 创建时间戳（毫秒）
    last_used_at INTEGER NOT NULL,         -- 最后使用时间戳（毫秒）
    usage_count INTEGER DEFAULT 0,         -- 使用次数
    tags TEXT DEFAULT '[]',                -- 标签（JSON 数组字符串）
    is_deleted INTEGER DEFAULT 0,          -- 软删除标记（0=正常，1=已删除）
    updated_at INTEGER NOT NULL,           -- 最后更新时间戳（毫秒）
    version INTEGER DEFAULT 1              -- 数据版本号
);

-- 索引
CREATE UNIQUE INDEX IF NOT EXISTS idx_nickname ON contacts(nickname) WHERE is_deleted = 0;
CREATE INDEX IF NOT EXISTS idx_last_used ON contacts(last_used_at DESC) WHERE is_deleted = 0;
CREATE INDEX IF NOT EXISTS idx_created ON contacts(created_at DESC);

-- 元数据表
CREATE TABLE IF NOT EXISTS app_metadata (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meta_key TEXT NOT NULL UNIQUE,         -- 元数据键
    meta_value TEXT NOT NULL,              -- 元数据值
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

-- 插入初始元数据
INSERT OR IGNORE INTO app_metadata (meta_key, meta_value, created_at, updated_at)
VALUES
  ('schema_version', '1', strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000),
  ('migration_status', 'pending', strftime('%s', 'now') * 1000, strftime('%s', 'now') * 1000);
```

**设计说明：**
- ✅ 使用 `id` 作为主键，避免昵称重命名时的复杂性
- ✅ `nickname` 有 UNIQUE 约束，确保不重复
- ✅ 添加 `key_salt` 字段存储 PBKDF2 salt（每个联系人独立 salt）
- ✅ 支持软删除（`is_deleted`），方便数据恢复
- ✅ 添加 `updated_at` 字段，追踪修改时间
- ✅ 部分索引（`WHERE is_deleted = 0`）提高查询效率

### 2. 加密实现

**密钥加密流程：**

```typescript
// 加密联系人密钥（在 Renderer 进程）
async function encryptContactKey(
  key: Uint8Array,
  password: string
): Promise<{ encryptedKey: string; iv: string; salt: string }> {
  // 1. 生成 salt 和 IV
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))

  // 2. 派生密钥（PBKDF2）
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  )

  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    passwordKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  )

  // 3. 加密密钥
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    derivedKey,
    key
  )

  return {
    encryptedKey: base64Encode(encrypted),
    iv: base64Encode(iv),
    salt: base64Encode(salt)
  }
}
```

### 3. IPC 接口定义

**接口命名规范：**
- **接口名：** PascalCase（如 `ContactDbRecord`）
- **类名：** PascalCase（如 `ContactDbService`）
- **方法名：** camelCase（如 `getByNickname`）

```typescript
// types/electron.d.ts

/**
 * 数据库中的联系人记录（包含加密字段）
 */
export interface ContactDbRecord {
  id: number                    // 主键
  nickname: string              // 昵称（唯一）
  encryptedKey: string          // Base64 编码的加密密钥
  keyIv: string                 // Base64 编码的 IV
  keySalt: string               // Base64 编码的 salt
  note: string                  // 备注
  createdAt: number             // 创建时间（毫秒时间戳）
  lastUsedAt: number            // 最后使用时间
  usageCount: number            // 使用次数
  tags: string[]                // 标签数组
  isDeleted: boolean            // 是否已删除
  updatedAt: number             // 最后更新时间
  version: number               // 数据版本
}

/**
 * 插入联系人时的数据结构
 */
export interface ContactInsertData {
  nickname: string
  encryptedKey: string
  keyIv: string
  keySalt: string
  note?: string
  tags?: string[]
}

/**
 * 更新联系人时的数据结构
 */
export interface ContactUpdateData {
  note?: string
  tags?: string[]
  lastUsedAt?: number
  usageCount?: number
}

/**
 * 应用元数据记录
 */
export interface AppMetadata {
  id: number
  metaKey: string
  metaValue: string
  createdAt: number
  updatedAt: number
}

/**
 * Electron API 定义
 */
export interface ElectronAPI {
  contactDb: {
    // 查询操作
    getByNickname: (nickname: string) => Promise<ContactDbRecord | null>
    getById: (id: number) => Promise<ContactDbRecord | null>
    getAll: (includeDeleted?: boolean) => Promise<ContactDbRecord[]>

    // 写入操作
    insert: (contact: ContactInsertData) => Promise<number>  // 返回新记录的 id
    update: (nickname: string, updates: ContactUpdateData) => Promise<void>
    delete: (nickname: string, soft?: boolean) => Promise<void>  // soft=true 软删除
    rename: (oldNickname: string, newNickname: string) => Promise<void>

    // 批量操作
    insertBatch: (contacts: ContactInsertData[]) => Promise<number[]>

    // 元数据操作
    getMetadata: (key: string) => Promise<string | null>
    setMetadata: (key: string, value: string) => Promise<void>
    getAllMetadata: () => Promise<AppMetadata[]>
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
  }
}
```

### 4. Main 进程数据库管理

**类命名：** `ContactDatabase`

```typescript
// electron/database/contacts.ts
import Database from 'better-sqlite3'
import { app } from 'electron'
import path from 'node:path'
import type { ContactDbRecord, ContactInsertData, ContactUpdateData } from '../../types/electron'

/**
 * 联系人数据库
 * 负责管理 SQLite 数据库的连接和 CRUD 操作
 */
export class ContactDatabase {
  private db: Database.Database
  private readonly dbPath: string

  constructor() {
    this.dbPath = path.join(app.getPath('userData'), 'contacts.db')
    this.db = new Database(this.dbPath)
    this.initializeDatabase()
  }

  /**
   * 初始化数据库（创建表、索引、配置）
   */
  private initializeDatabase(): void {
    // 启用 WAL 模式以提升并发性能
    this.db.pragma('journal_mode = WAL')
    // 设置同步模式为 NORMAL（平衡性能和安全性）
    this.db.pragma('synchronous = NORMAL')
    // 设置缓存大小（负数表示 KB）
    this.db.pragma('cache_size = -64000') // 64MB

    // 创建表和索引（执行上面的 SQL）
    this.createTables()
  }

  private createTables(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nickname TEXT NOT NULL UNIQUE,
        encrypted_key TEXT NOT NULL,
        key_iv TEXT NOT NULL,
        key_salt TEXT NOT NULL,
        note TEXT DEFAULT '',
        created_at INTEGER NOT NULL,
        last_used_at INTEGER NOT NULL,
        usage_count INTEGER DEFAULT 0,
        tags TEXT DEFAULT '[]',
        is_deleted INTEGER DEFAULT 0,
        updated_at INTEGER NOT NULL,
        version INTEGER DEFAULT 1
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_nickname
        ON contacts(nickname) WHERE is_deleted = 0;

      CREATE INDEX IF NOT EXISTS idx_last_used
        ON contacts(last_used_at DESC) WHERE is_deleted = 0;

      CREATE INDEX IF NOT EXISTS idx_created
        ON contacts(created_at DESC);

      CREATE TABLE IF NOT EXISTS app_metadata (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        meta_key TEXT NOT NULL UNIQUE,
        meta_value TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      INSERT OR IGNORE INTO app_metadata (meta_key, meta_value, created_at, updated_at)
      VALUES
        ('schema_version', '1', ${Date.now()}, ${Date.now()}),
        ('migration_status', 'pending', ${Date.now()}, ${Date.now()});
    `)
  }

  /**
   * 根据昵称获取联系人
   */
  getByNickname(nickname: string): ContactDbRecord | null {
    const stmt = this.db.prepare(`
      SELECT * FROM contacts
      WHERE nickname = ? AND is_deleted = 0
    `)
    const row = stmt.get(nickname) as any

    return row ? this.mapRowToRecord(row) : null
  }

  /**
   * 根据 ID 获取联系人
   */
  getById(id: number): ContactDbRecord | null {
    const stmt = this.db.prepare('SELECT * FROM contacts WHERE id = ?')
    const row = stmt.get(id) as any

    return row ? this.mapRowToRecord(row) : null
  }

  /**
   * 获取所有联系人
   */
  getAll(includeDeleted = false): ContactDbRecord[] {
    const sql = includeDeleted
      ? 'SELECT * FROM contacts ORDER BY last_used_at DESC'
      : 'SELECT * FROM contacts WHERE is_deleted = 0 ORDER BY last_used_at DESC'

    const stmt = this.db.prepare(sql)
    const rows = stmt.all() as any[]

    return rows.map(row => this.mapRowToRecord(row))
  }

  /**
   * 插入新联系人
   * @returns 新记录的 id
   */
  insert(contact: ContactInsertData): number {
    const now = Date.now()
    const stmt = this.db.prepare(`
      INSERT INTO contacts (
        nickname, encrypted_key, key_iv, key_salt, note,
        created_at, last_used_at, usage_count, tags, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `)

    const result = stmt.run(
      contact.nickname,
      contact.encryptedKey,
      contact.keyIv,
      contact.keySalt,
      contact.note || '',
      now,
      now,
      JSON.stringify(contact.tags || []),
      now
    )

    return result.lastInsertRowid as number
  }

  /**
   * 更新联系人
   */
  update(nickname: string, updates: ContactUpdateData): void {
    const fields: string[] = []
    const values: any[] = []

    if (updates.note !== undefined) {
      fields.push('note = ?')
      values.push(updates.note)
    }
    if (updates.tags !== undefined) {
      fields.push('tags = ?')
      values.push(JSON.stringify(updates.tags))
    }
    if (updates.lastUsedAt !== undefined) {
      fields.push('last_used_at = ?')
      values.push(updates.lastUsedAt)
    }
    if (updates.usageCount !== undefined) {
      fields.push('usage_count = ?')
      values.push(updates.usageCount)
    }

    if (fields.length === 0) return

    fields.push('updated_at = ?')
    values.push(Date.now())
    values.push(nickname)

    const sql = `UPDATE contacts SET ${fields.join(', ')} WHERE nickname = ? AND is_deleted = 0`
    const stmt = this.db.prepare(sql)
    stmt.run(...values)
  }

  /**
   * 删除联系人
   * @param soft 是否软删除（默认硬删除）
   */
  delete(nickname: string, soft = false): void {
    if (soft) {
      const stmt = this.db.prepare(`
        UPDATE contacts
        SET is_deleted = 1, updated_at = ?
        WHERE nickname = ?
      `)
      stmt.run(Date.now(), nickname)
    } else {
      const stmt = this.db.prepare('DELETE FROM contacts WHERE nickname = ?')
      stmt.run(nickname)
    }
  }

  /**
   * 重命名联系人
   */
  rename(oldNickname: string, newNickname: string): void {
    const stmt = this.db.prepare(`
      UPDATE contacts
      SET nickname = ?, updated_at = ?
      WHERE nickname = ? AND is_deleted = 0
    `)
    stmt.run(newNickname, Date.now(), oldNickname)
  }

  /**
   * 批量插入联系人（事务）
   */
  insertBatch(contacts: ContactInsertData[]): number[] {
    const insertIds: number[] = []

    const transaction = this.db.transaction((contactList: ContactInsertData[]) => {
      for (const contact of contactList) {
        const id = this.insert(contact)
        insertIds.push(id)
      }
    })

    transaction(contacts)
    return insertIds
  }

  /**
   * 获取元数据
   */
  getMetadata(key: string): string | null {
    const stmt = this.db.prepare('SELECT meta_value FROM app_metadata WHERE meta_key = ?')
    const row = stmt.get(key) as any
    return row ? row.meta_value : null
  }

  /**
   * 设置元数据
   */
  setMetadata(key: string, value: string): void {
    const now = Date.now()
    const stmt = this.db.prepare(`
      INSERT INTO app_metadata (meta_key, meta_value, created_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(meta_key) DO UPDATE SET
        meta_value = excluded.meta_value,
        updated_at = excluded.updated_at
    `)
    stmt.run(key, value, now, now)
  }

  /**
   * 关闭数据库连接
   */
  close(): void {
    this.db.close()
  }

  /**
   * 映射数据库行到记录对象
   */
  private mapRowToRecord(row: any): ContactDbRecord {
    return {
      id: row.id,
      nickname: row.nickname,
      encryptedKey: row.encrypted_key,
      keyIv: row.key_iv,
      keySalt: row.key_salt,
      note: row.note,
      createdAt: row.created_at,
      lastUsedAt: row.last_used_at,
      usageCount: row.usage_count,
      tags: JSON.parse(row.tags),
      isDeleted: row.is_deleted === 1,
      updatedAt: row.updated_at,
      version: row.version
    }
  }
}

// 单例实例
export const contactDb = new ContactDatabase()
```

### 5. contactService 实现

```typescript
// src/services/contactService.ts
import { sqliteStorage } from '@/services/db'

/**
 * 联系人管理服务类（从 Pinia Store 重构）
 */
class ContactService {
  private unlocked: boolean = false
  private password: string = ''
  private contactMap: Map<string, ContactInfo> = new Map()

  async auth(pass: string): Promise<ResultStatus> {
    try {
      // 1. 从 SQLite 加载所有联系人
      const map = await sqliteStorage.loadAllContacts(pass)

      if (map.size === 0) {
        return 'fail'
      }

      this.contactMap = map
      this.password = pass
      this.unlocked = true
      return 'success'
    } catch {
      return 'fail'
    }
  }

  async setSecretKey(nickname: string, key: Uint8Array, note: string = ''): Promise<ResultStatus> {
    if (!this.unlocked) return 'access_denied'
    if (this.contactMap.has(nickname)) return 'duplicate_user'

    try {
      await sqliteStorage.insertContact(nickname, key, this.password, note, [])

      const now = Date.now()
      this.contactMap.set(nickname, {
        key,
        note,
        createdAt: now,
        lastUsedAt: now,
        usageCount: 0,
        tags: [],
      })

      return 'success'
    } catch {
      return 'fail'
    }
  }

  getContactList(): string[] | 'access_denied' {
    if (!this.unlocked) return 'access_denied'
    return Array.from(this.contactMap.keys()).sort()
  }

  get hasAuth(): boolean {
    return this.unlocked
  }

  // 其他方法...
}

// 导出单例
export const contactService = new ContactService()
```

---

## Development Setup

### 1. 安装依赖

```bash
pnpm add better-sqlite3@^11.7.0
pnpm add -D @types/better-sqlite3@^7.6.12
```

### 2. 配置 electron-builder

更新 `package.json` 或 `electron-builder.json`：

```json
{
  "build": {
    "asarUnpack": [
      "node_modules/better-sqlite3/**/*"
    ],
    "extraFiles": [
      {
        "from": "node_modules/better-sqlite3/build/Release",
        "to": ".",
        "filter": ["*.node"]
      }
    ]
  }
}
```

### 3. TypeScript 配置

确保 `tsconfig.json` 包含：

```json
{
  "compilerOptions": {
    "types": ["better-sqlite3"]
  }
}
```

### 4. 开发环境测试

```bash
# 构建并运行
pnpm dev

# 测试迁移功能
# 1. 使用旧版本创建 localStorage 数据
# 2. 启动新版本，验证自动迁移
# 3. 检查 userData/contacts.db 是否创建
```

---

## Implementation Guide

### 实施步骤（按顺序）

**Phase 1: 基础架构（第 1-2 天）**

1. ✅ 安装 better-sqlite3 依赖
2. ✅ 创建数据库表结构 (`electron/database/contactsDb.ts`)
3. ✅ 实现 Main 进程数据库封装类
4. ✅ 注册 IPC handlers (`electron/ipc/database.ts`)
5. ✅ 更新 preload 脚本暴露 API
6. ✅ 更新 TypeScript 类型定义

**Phase 2: 存储服务层（第 2-3 天）**

7. ✅ 实现 `sqlite.ts`（加密/解密 + IPC 调用）
8. ✅ 实现 `crypto.ts`（加密/解密服务）
9. ✅ 编写单元测试

**Phase 3: Service 层重构（第 3-4 天）**

11. ✅ 创建 `contactService.ts`（从 Pinia Store 重构为纯 TypeScript 类）
12. ✅ 移除所有响应式包装（ref, computed）
13. ✅ 修改所有 CRUD 方法（改为调用 sqliteStorage）
14. ✅ 更新所有引用文件（main.ts, Index.vue, electronService.ts, main.cjs）
15. ✅ 删除旧的 contactStore.ts 和 /src/stores/ 目录
16. ✅ 移除 Pinia 依赖包

**Phase 4: 测试与优化（第 4-5 天）**

17. ✅ 端到端测试（新用户场景）
18. ✅ 端到端测试（迁移场景）
19. ✅ 性能测试（1000+ 联系人）
20. ✅ 错误处理和边界情况
21. ✅ 打包测试（Electron 构建）

**Phase 5: 文档与发布（第 5-6 天）**

22. ✅ 更新技术文档（tech-spec.md）
23. ✅ 更新用户文档（迁移说明）
24. ✅ 编写变更日志（CHANGELOG.md）
25. ✅ 版本号升级（建议 major version）

---

## Testing Approach

### 1. 单元测试

**测试工具：** Vitest

```typescript
// tests/unit/sqlite.test.ts
describe('sqlite storage', () => {
  it('should encrypt and store contact key', async () => {
    const key = crypto.getRandomValues(new Uint8Array(32))
    const password = 'test-password'

    await sqliteStorage.insertContact({
      nickname: 'test-user',
      key,
      note: 'test note',
      tags: ['friend']
    }, password)

    const loaded = await sqliteStorage.getContact('test-user', password)
    expect(loaded.key).toEqual(key)
  })

  it('should fail with wrong password', async () => {
    await expect(
      sqliteStorage.getContact('test-user', 'wrong-password')
    ).rejects.toThrow()
  })
})
```

### 2. 集成测试

```typescript
// tests/integration/migration.test.ts
describe('Migration from localStorage', () => {
  it('should migrate all contacts successfully', async () => {
    // 1. 准备 localStorage 数据
    localStorage.setItem('encrypted_contacts_v2', mockOldData)

    // 2. 执行迁移
    const result = await migrateFromLocalStorage('password')

    // 3. 验证结果
    expect(result.success).toBe(true)
    expect(result.migratedCount).toBe(5)

    // 4. 验证 SQLite 数据
    const contacts = await window.electron.contacts.getAll()
    expect(contacts.length).toBe(5)
  })
})
```

### 3. E2E 测试

**测试工具：** Playwright Electron

```typescript
// tests/e2e/contact-storage.spec.ts
test('full contact lifecycle with SQLite', async ({ electronApp }) => {
  // 1. 设置密码
  await page.fill('#password', 'test123')
  await page.click('#unlock')

  // 2. 添加联系人
  await page.click('#add-contact')
  await page.fill('#nickname', 'Alice')
  // ...

  // 3. 重启应用
  await electronApp.close()
  electronApp = await electron.launch()

  // 4. 验证数据持久化
  await page.fill('#password', 'test123')
  await page.click('#unlock')
  const contacts = await page.locator('.contact-item')
  await expect(contacts).toHaveCount(1)
})
```

### 4. 性能测试

```typescript
// tests/performance/large-dataset.test.ts
test('should handle 1000 contacts efficiently', async () => {
  const startTime = Date.now()

  // 插入 1000 个联系人
  for (let i = 0; i < 1000; i++) {
    await sqliteStorage.insertContact({
      nickname: `user-${i}`,
      // ...
    }, 'password')
  }

  const insertTime = Date.now() - startTime
  expect(insertTime).toBeLessThan(5000) // 5 秒内完成

  // 查询所有联系人
  const queryStart = Date.now()
  const all = await sqliteStorage.getAllContacts()
  const queryTime = Date.now() - queryStart

  expect(queryTime).toBeLessThan(500) // 500ms 内完成
  expect(all.length).toBe(1000)
})
```

### 5. 测试覆盖率目标

- **核心存储逻辑：** 95%+
- **迁移服务：** 90%+
- **IPC 处理器：** 85%+
- **整体覆盖率：** 80%+

---

## Deployment Strategy

### 1. 发布前检查清单

- [ ] 所有测试通过（单元、E2E）
- [ ] 性能测试达标
- [ ] macOS 平台打包测试通过
- [ ] 验证 better-sqlite3 native 模块正确打包
- [ ] 测试全新安装场景
- [ ] 基本功能验证（创建、查询、删除联系人）

---

## 风险评估与缓解

### 主要风险

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| better-sqlite3 打包失败 | 高 | 充分测试 macOS 打包，验证 native 模块 |
| 性能不如预期 | 中 | 性能测试门槛，优化数据库索引和查询 |
| 加密/解密错误 | 高 | 完整的单元测试覆盖，验证加密逻辑 |
| IPC 通信开销 | 低 | 批量操作减少往返次数 |
| SQLite 文件损坏 | 中 | WAL 模式提供崩溃恢复能力 |

---

_This tech spec is for Level 0 project (BMad Method v6). Estimated implementation time: 2-3 days._

**项目状态：** 首次发布前的开发，无需考虑数据迁移和向后兼容性，专注实现核心功能。
