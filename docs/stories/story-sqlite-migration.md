# Story: 联系人存储 SQLite 迁移

Status: Draft

## Story

As a **开发者**,
I want **使用 SQLite 数据库存储联系人而不是 localStorage**,
so that **支持更大的存储容量，提升性能，并为未来功能扩展打下基础**.

## Acceptance Criteria

1. **数据库创建和初始化**
   - [ ] SQLite 数据库在 `{userData}/contacts.db` 正确创建
   - [ ] contacts 表包含所有必需字段（id, nickname, encrypted_key, key_iv, key_salt 等）
   - [ ] 索引正确创建（nickname 唯一索引，last_used 和 created 索引）
   - [ ] WAL 模式已启用

2. **加密安全性保持不变**
   - [ ] 每个联系人的密钥使用 PBKDF2 (100,000 iterations) + AES-256-GCM 加密
   - [ ] 每个联系人有独立的 salt（存储在 key_salt 字段）
   - [ ] 加密/解密功能与现有 localStorage 方案兼容

3. **IPC 通信正确工作**
   - [ ] Renderer 进程通过 window.electron.contactDb API 访问数据库
   - [ ] 所有 CRUD 操作（查询、插入、更新、删除）正确执行
   - [ ] 错误信息从 Main 进程正确传播到 Renderer 进程

4. **前端 API 保持兼容**
   - [x] contactService 的所有公开方法签名不变（已从 Pinia Store 重构为 Service Class）
   - [x] 现有功能（auth, setSecretKey, getSecretKey, deleteContact 等）正常工作
   - [x] 已移除 Pinia 依赖，使用纯 TypeScript Service

5. **性能要求**
   - [ ] 插入 1000 个联系人在 5 秒内完成
   - [ ] 查询所有联系人（1000+）在 500ms 内完成
   - [ ] 单个联系人查询在 50ms 内完成

6. **测试覆盖率**
   - [ ] 核心存储逻辑单元测试覆盖率 ≥ 95%
   - [ ] E2E 测试覆盖新用户场景

7. **打包和部署**
   - [ ] better-sqlite3 native 模块正确打包
   - [ ] macOS 平台构建成功并可运行
   - [ ] 数据库文件在正确的 userData 目录创建

## Tasks / Subtasks

### Phase 1: 基础架构 (2-3 小时) - AC: #1, #2, #3

- [ ] 安装依赖
  - [ ] 添加 better-sqlite3@^11.7.0
  - [ ] 添加 @types/better-sqlite3@^7.6.12
  - [ ] 更新 package.json

- [ ] 创建数据库服务 (Main 进程)
  - [ ] 实现 `electron/database/contacts.ts` - ContactDatabase 类
  - [ ] 创建 contacts 表和索引
  - [ ] 创建 app_metadata 表
  - [ ] 启用 WAL 模式和性能优化配置
  - [ ] 实现 CRUD 方法（getByNickname, getById, getAll, insert, update, delete, rename）
  - [ ] 实现批量操作（insertBatch）
  - [ ] 实现元数据操作（getMetadata, setMetadata）

- [ ] 创建 IPC 处理器
  - [ ] 实现 `electron/ipc/database.ts`
  - [ ] 注册所有数据库操作的 IPC handlers
  - [ ] 在 `electron/main.cjs` 中导入并注册处理器

- [ ] 更新 Preload 和类型定义
  - [ ] 在 preload 脚本中暴露 window.electron.contactDb API
  - [ ] 创建/更新 `types/electron.d.ts` 定义所有接口
  - [ ] 定义 ContactDbRecord, ContactInsertData, ContactUpdateData, ElectronAPI 接口

### Phase 2: 存储服务层 (4-6 小时) - AC: #2, #4

- [ ] 实现加密服务
  - [ ] 创建 `src/services/db/crypto.ts`
  - [ ] 实现 encryptContactKey 函数（PBKDF2 + AES-GCM）
  - [ ] 实现 decryptContactKey 函数
  - [ ] 生成随机 salt 和 IV

- [ ] 实现 SQLite 存储适配器
  - [ ] 创建 `src/services/db/sqlite.ts`
  - [ ] 实现加密后的 IPC 调用封装
  - [ ] 实现所有 CRUD 方法
  - [ ] 处理加密/解密逻辑

- [ ] 创建类型定义和统一导出
  - [ ] 创建 `src/services/db/types.ts`
  - [ ] 创建 `src/services/db/index.ts` 统一导出

### Phase 3: Service 层重构 (2-3 小时) - AC: #4

- [x] 重构为 contactService
  - [x] 创建 `src/services/contactService.ts` 作为纯 TypeScript 类
  - [x] 移除所有 Pinia 依赖（ref, computed, defineStore）
  - [x] 修改 auth() 方法 - 使用 SQLite 加载
  - [x] 修改 setSecretKey() - 改为调用 sqliteStorage.insert
  - [x] 修改 deleteContact() - 改为调用 sqliteStorage.delete
  - [x] 修改 updateContact() - 改为调用 sqliteStorage.update
  - [x] 移除 save() 方法（不再需要）
  - [x] 更新所有引用文件（main.ts, Index.vue, electronService.ts, main.cjs）
  - [x] 删除旧的 contactStore.ts 和 /src/stores/ 目录
  - [x] 移除 Pinia 依赖包

### Phase 4: 测试 (3-4 小时) - AC: #5, #6

- [ ] 单元测试
  - [ ] ContactDatabase 类测试（CRUD 操作）
  - [ ] 加密/解密功能测试
  - [ ] 错误处理测试

- [ ] 性能测试
  - [ ] 1000+ 联系人插入性能测试
  - [ ] 批量查询性能测试

- [ ] E2E 测试
  - [ ] 新用户场景：首次创建联系人
  - [ ] 应用重启后数据持久化验证

### Phase 5: 打包和部署 (1-2 小时) - AC: #7

- [ ] 配置构建
  - [ ] 更新 electron-builder 配置（asarUnpack, extraFiles）
  - [ ] 更新 tsconfig.json（types: ["better-sqlite3"]）

- [ ] 构建测试
  - [ ] macOS 平台打包测试
  - [ ] 验证 better-sqlite3.node 正确打包
  - [ ] 测试打包后应用的数据库功能

- [ ] 文档
  - [ ] 更新开发文档（如需要）

## Dev Notes

### Technical Summary

**核心变更：** 实现基于 SQLite 的联系人存储，替换原有的 localStorage 方案，保持加密安全性和 API 兼容性。

**项目状态：** 首次发布前的开发，无需考虑数据迁移和向后兼容性。

**技术栈：**
- **better-sqlite3 v11.7.0** - 同步 SQLite API，高性能
- **Web Crypto API** - PBKDF2 密钥派生 + AES-256-GCM 加密
- **Electron IPC** - invoke/handle 模式用于 Renderer-Main 通信
- **WAL 模式** - 提升并发性能和崩溃恢复能力

**关键设计决策：**
1. **应用层加密** - 不使用 SQLCipher，在应用层加密每个联系人的密钥
2. **独立 salt** - 每个联系人使用独立的 PBKDF2 salt（存储在 key_salt 字段）
3. **软删除支持** - is_deleted 字段支持数据恢复
4. **简洁实现** - 首次实现，无历史包袱，直接采用最佳实践

**数据库 Schema：**

```sql
CREATE TABLE contacts (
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
```

### Project Structure Notes

- **Files modified:**
  - `src/services/contactService.ts` - 从 Pinia Store 重构为 Service Class ✅
  - `src/main.ts` - 移除 Pinia，暴露 contactService ✅
  - `src/views/home/Index.vue` - 更新所有 contactService 调用 ✅
  - `src/services/electronService.ts` - 更新为使用 contactService ✅
  - `electron/main.cjs` - 更新 window.contactService 引用 ✅
  - `src/types/electron.d.ts` - 更新类型定义 ✅
  - `package.json` - 移除 Pinia 依赖 ✅

- **New files to create:**
  - `src/services/db/index.ts` - 统一导出
  - `src/services/db/sqlite.ts` - SQLite 存储实现
  - `src/services/db/crypto.ts` - 加密/解密服务
  - `src/services/db/types.ts` - 类型定义
  - `electron/database/contacts.ts` - ContactDatabase 类
  - `electron/ipc/database.ts` - IPC 处理器
  - `types/electron.d.ts` - Electron API 类型定义

- **Expected test locations:**
  - `tests/unit/sqlite.test.ts`
  - `tests/unit/crypto.test.ts`
  - `tests/e2e/contact-storage.spec.ts`
  - `tests/performance/large-dataset.test.ts`

- **Estimated effort:** 3 story points (2-3 天)

### References

- **Tech Spec:** `/Users/majiang/Documents/freespace/js/translate-ha-jimi/docs/tech-spec.md` - 完整技术规范和实施指南
- **Architecture:** Electron IPC 架构，Renderer-Main 进程通信模式，SQLite WAL 模式

**数据库文件位置：**
- macOS: `~/Library/Application Support/translate-ha-jimi/contacts.db`

**命名规范：**
- 接口：无 "I" 前缀（ContactDbRecord, ElectronAPI）
- 类：PascalCase（ContactDatabase）
- 实例：camelCase（contactDb）
- 文件：小写简洁（sqlite.ts, local.ts, migration.ts）

## Dev Agent Record

### Context Reference

<!-- Path(s) to story context XML will be added here by context workflow -->

### Agent Model Used

<!-- Will be populated during dev-story execution -->

### Debug Log References

<!-- Will be populated during dev-story execution -->

### Completion Notes List

<!-- Will be populated during dev-story execution -->

### File List

<!-- Will be populated during dev-story execution -->

---

_Generated as part of Level 0 Tech Spec workflow (BMad Method v6)_
_Story Format: Compatible with story-context and dev-story workflows_
