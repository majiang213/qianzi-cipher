const path = require('node:path')
const fs = require('node:fs')
const Database = require('better-sqlite3')
const { app } = require('electron')

/**
 * 联系人数据库
 * 负责管理 SQLite 数据库的连接和 CRUD 操作
 */
class ContactDatabase {
  constructor() {
    // 在开发模式下，Electron 默认使用 "Electron" 作为目录名
    // 在生产模式下（打包后），会自动使用 package.json 的 name 字段
    let userDataPath = app.getPath('userData')

    // 仅在开发模式下需要手动指定目录名
    if (!app.isPackaged && app.getName() === 'Electron') {
      const parentDir = path.dirname(userDataPath)
      userDataPath = path.join(parentDir, 'translate-ha-jimi')

      // 确保目录存在
      if (!fs.existsSync(userDataPath)) {
        fs.mkdirSync(userDataPath, { recursive: true })
      }
    }

    this.dbPath = path.join(userDataPath, 'contacts.db')
    this.db = new Database(this.dbPath)
    this.initializeDatabase()
  }

  /**
   * 初始化数据库（创建表、索引、配置）
   */
  initializeDatabase() {
    // 启用 WAL 模式以提升并发性能
    this.db.pragma('journal_mode = WAL')
    // 设置同步模式为 NORMAL（平衡性能和安全性）
    this.db.pragma('synchronous = NORMAL')
    // 设置缓存大小（负数表示 KB）
    this.db.pragma('cache_size = -64000') // 64MB

    // 创建表和索引
    this.createTables()
  }

  createTables() {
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
        ('schema_version', '1', ${Date.now()}, ${Date.now()});
    `)
  }

  /**
   * 根据昵称获取联系人
   */
  getByNickname(nickname) {
    const stmt = this.db.prepare(`
      SELECT * FROM contacts
      WHERE nickname = ? AND is_deleted = 0
    `)
    const row = stmt.get(nickname)

    return row ? this.mapRowToRecord(row) : null
  }

  /**
   * 根据 ID 获取联系人
   */
  getById(id) {
    const stmt = this.db.prepare('SELECT * FROM contacts WHERE id = ?')
    const row = stmt.get(id)

    return row ? this.mapRowToRecord(row) : null
  }

  /**
   * 获取所有联系人
   */
  getAll(includeDeleted = false) {
    const sql = includeDeleted
      ? 'SELECT * FROM contacts ORDER BY last_used_at DESC'
      : 'SELECT * FROM contacts WHERE is_deleted = 0 ORDER BY last_used_at DESC'

    const stmt = this.db.prepare(sql)
    const rows = stmt.all()

    return rows.map(row => this.mapRowToRecord(row))
  }

  /**
   * 插入新联系人
   * @returns 新记录的 id
   */
  insert(contact) {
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
      now,
    )

    return result.lastInsertRowid
  }

  /**
   * 更新联系人
   */
  update(nickname, updates) {
    const fields = []
    const values = []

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

    if (fields.length === 0)
      return

    fields.push('updated_at = ?')
    values.push(Date.now())
    values.push(nickname)

    const sql = `UPDATE contacts SET ${fields.join(', ')} WHERE nickname = ? AND is_deleted = 0`
    const stmt = this.db.prepare(sql)
    stmt.run(...values)
  }

  /**
   * 删除联系人
   * @param {string} nickname - 联系人昵称
   * @param {boolean} soft - 是否软删除（默认硬删除）
   */
  delete(nickname, soft = false) {
    if (soft) {
      const stmt = this.db.prepare(`
        UPDATE contacts
        SET is_deleted = 1, updated_at = ?
        WHERE nickname = ?
      `)
      stmt.run(Date.now(), nickname)
    }
    else {
      const stmt = this.db.prepare('DELETE FROM contacts WHERE nickname = ?')
      stmt.run(nickname)
    }
  }

  /**
   * 重命名联系人
   */
  rename(oldNickname, newNickname) {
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
  insertBatch(contacts) {
    const insertIds = []

    const transaction = this.db.transaction((contactList) => {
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
  getMetadata(key) {
    const stmt = this.db.prepare('SELECT meta_value FROM app_metadata WHERE meta_key = ?')
    const row = stmt.get(key)
    return row ? row.meta_value : null
  }

  /**
   * 设置元数据
   */
  setMetadata(key, value) {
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
   * 获取所有元数据
   */
  getAllMetadata() {
    const stmt = this.db.prepare('SELECT * FROM app_metadata')
    return stmt.all()
  }

  /**
   * 关闭数据库连接
   */
  close() {
    this.db.close()
  }

  /**
   * 映射数据库行到记录对象
   */
  mapRowToRecord(row) {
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
      version: row.version,
    }
  }
}

// 单例实例
const contactDb = new ContactDatabase()

module.exports = { contactDb, ContactDatabase }
