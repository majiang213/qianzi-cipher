const { ipcMain } = require('electron')
const { contactDb } = require('../database/contacts.cjs')

/**
 * 注册所有数据库相关的 IPC 处理器
 */
function registerDatabaseHandlers() {
  // 查询操作
  ipcMain.handle('contactDb:getByNickname', async (_event, nickname) => {
    try {
      return contactDb.getByNickname(nickname)
    }
    catch (error) {
      console.error('Error in contactDb:getByNickname:', error)
      throw error
    }
  })

  ipcMain.handle('contactDb:getById', async (_event, id) => {
    try {
      return contactDb.getById(id)
    }
    catch (error) {
      console.error('Error in contactDb:getById:', error)
      throw error
    }
  })

  ipcMain.handle('contactDb:getAll', async (_event, includeDeleted = false) => {
    try {
      return contactDb.getAll(includeDeleted)
    }
    catch (error) {
      console.error('Error in contactDb:getAll:', error)
      throw error
    }
  })

  // 写入操作
  ipcMain.handle('contactDb:insert', async (_event, contact) => {
    try {
      return contactDb.insert(contact)
    }
    catch (error) {
      console.error('Error in contactDb:insert:', error)
      throw error
    }
  })

  ipcMain.handle('contactDb:update', async (_event, nickname, updates) => {
    try {
      contactDb.update(nickname, updates)
    }
    catch (error) {
      console.error('Error in contactDb:update:', error)
      throw error
    }
  })

  ipcMain.handle('contactDb:delete', async (_event, nickname, soft = false) => {
    try {
      contactDb.delete(nickname, soft)
    }
    catch (error) {
      console.error('Error in contactDb:delete:', error)
      throw error
    }
  })

  ipcMain.handle('contactDb:rename', async (_event, oldNickname, newNickname) => {
    try {
      contactDb.rename(oldNickname, newNickname)
    }
    catch (error) {
      console.error('Error in contactDb:rename:', error)
      throw error
    }
  })

  // 批量操作
  ipcMain.handle('contactDb:insertBatch', async (_event, contacts) => {
    try {
      return contactDb.insertBatch(contacts)
    }
    catch (error) {
      console.error('Error in contactDb:insertBatch:', error)
      throw error
    }
  })

  // 元数据操作
  ipcMain.handle('contactDb:getMetadata', async (_event, key) => {
    try {
      return contactDb.getMetadata(key)
    }
    catch (error) {
      console.error('Error in contactDb:getMetadata:', error)
      throw error
    }
  })

  ipcMain.handle('contactDb:setMetadata', async (_event, key, value) => {
    try {
      contactDb.setMetadata(key, value)
    }
    catch (error) {
      console.error('Error in contactDb:setMetadata:', error)
      throw error
    }
  })

  ipcMain.handle('contactDb:getAllMetadata', async () => {
    try {
      return contactDb.getAllMetadata()
    }
    catch (error) {
      console.error('Error in contactDb:getAllMetadata:', error)
      throw error
    }
  })

  // 获取数据库路径
  ipcMain.handle('contactDb:getDbPath', async () => {
    try {
      return contactDb.dbPath
    }
    catch (error) {
      console.error('Error in contactDb:getDbPath:', error)
      throw error
    }
  })

  console.log('✓ 数据库 IPC handlers 已注册')
  console.log('数据库路径:', contactDb.dbPath)
}

module.exports = { registerDatabaseHandlers }
