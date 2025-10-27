/**
 * 加密解密独立窗口
 *
 * @author MJ
 * @version 1.0
 * Create Time 2025/01/26
 */
<template>
  <div class="crypto-window">
    <div class="window-header" />

    <div class="window-content">
      <!-- 文本输入区 -->
      <div class="input-section">
        <label class="section-label">{{ mode === 'encrypt' ? '要加密的文本' : '要解密的密文' }}:</label>
        <n-input
          v-model:value="inputText"
          type="textarea"
          :rows="4"
          :placeholder="mode === 'encrypt' ? '请输入要加密的文本' : '请粘贴哈基密语密文'"
          :disabled="processing"
        />
      </div>

      <!-- 联系人选择 -->
      <div class="contact-section">
        <label class="section-label">选择联系人:</label>
        <div class="contact-grid">
          <div
            v-for="contact in contactList"
            :key="contact.name"
            class="contact-card"
            :class="{ selected: selectedContact === contact.name }"
            @click="selectContact(contact.name)"
          >
            <div class="contact-avatar">
              {{ contact.name.charAt(0).toUpperCase() }}
            </div>
            <div class="contact-name">
              {{ contact.name }}
            </div>
          </div>
        </div>
      </div>

      <!-- 解密结果区（仅解密模式显示） -->
      <div v-if="mode === 'decrypt' && result" class="result-section">
        <div class="result-header">
          <label class="section-label">解密结果:</label>
          <n-button type="primary" size="small" @click="copyAndClose">
            复制并关闭
          </n-button>
        </div>
        <n-input
          v-model:value="result"
          type="textarea"
          :rows="6"
          readonly
        />
      </div>

    </div>

  </div>
</template>

<script setup lang="ts">
import { NButton, NInput, useMessage } from 'naive-ui'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SecureChatService } from '@/services/secureChatService'
import { TextCompressService } from '@/services/textCompressService'
import { HaJimiEncodeUtil } from '@/utils/haJimiEncodeUtil'

// 时间常量
const AUTO_CLOSE_DELAY_MS = 50 // 加密完成后自动关闭延迟（毫秒）

const message = useMessage()

// 响应式数据
const mode = ref<'encrypt' | 'decrypt'>('encrypt')
const inputText = ref('')
const selectedContact = ref('')
const result = ref('')
const processing = ref(false)

// 联系人列表（从主进程传递）
interface ContactData {
  name: string
  key: string // hex格式的密钥
}
const contactList = ref<ContactData[]>([])

// 计算属性
const canProcess = computed(() => {
  return inputText.value.trim() && selectedContact.value
})

// 选择联系人
function selectContact(name: string) {
  selectedContact.value = name
  result.value = ''

  // 选择联系人后自动进行加解密
  if (inputText.value && selectedContact.value) {
    nextTick(() => {
      handleProcess()
    })
  }
}

// 处理加密/解密
async function handleProcess() {
  if (!canProcess.value) {
    return
  }

  processing.value = true

  try {
    const contact = contactList.value.find(c => c.name === selectedContact.value)
    if (!contact) {
      throw new Error('联系人不存在')
    }

    const key = SecureChatService.hexToUint8Array(contact.key)

    if (mode.value === 'encrypt') {
      result.value = await performEncrypt(key, inputText.value)

      // 加密模式：自动复制并关闭
      await navigator.clipboard.writeText(result.value)

      if (window.electronAPI) {
        window.electronAPI.sendCryptoResult({
          success: true,
          result: result.value,
          mode: mode.value,
          contact: selectedContact.value,
        })
      }

      // 延迟后自动关闭窗口
      setTimeout(() => {
        handleClose()
      }, AUTO_CLOSE_DELAY_MS)
    }
    else {
      // 解密模式：只显示结果，不自动复制和关闭
      result.value = await performDecrypt(key, inputText.value)
    }
  }
  catch (error) {
    console.error('处理失败:', error)
    const errorMsg = error instanceof Error ? error.message : '处理失败'
    message.error(errorMsg)
  }
  finally {
    processing.value = false
  }
}

// 执行加密
async function performEncrypt(key: Uint8Array, text: string): Promise<string> {
  try {
    // 尝试压缩加密和普通加密，选择更短的
    const compressedInput = TextCompressService.compress(text)
    const compressedEncrypt = SecureChatService.encryptByKeyAEAD(compressedInput, key)
    const compressedNonce = HaJimiEncodeUtil.encode(compressedEncrypt.nonce)
    const compressedCiphertext = HaJimiEncodeUtil.encode(compressedEncrypt.ciphertext)
    const compressedResult = HaJimiEncodeUtil.decorateHaJimiTextCompress(compressedNonce + compressedCiphertext)

    const normalEncrypt = SecureChatService.encryptByKeyAEAD(text, key)
    const normalNonce = HaJimiEncodeUtil.encode(normalEncrypt.nonce)
    const normalCiphertext = HaJimiEncodeUtil.encode(normalEncrypt.ciphertext)
    const normalResult = HaJimiEncodeUtil.decorateHaJimiText(normalNonce + normalCiphertext)

    return normalResult.length > compressedResult.length ? compressedResult : normalResult
  }
  catch (error) {
    throw new Error(`加密失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

// 执行解密
async function performDecrypt(key: Uint8Array, text: string): Promise<string> {
  try {
    // 处理哈基密语文本
    const processedText = text.replace(/\s/g, '')
    const isCompressed = processedText.startsWith('哈基密密语')

    const decrypt = HaJimiEncodeUtil.stripHaJimi(processedText)
    const nonce = decrypt.substring(0, 12)
    const ciphertext = decrypt.substring(12)

    let plaintext: string
    if (isCompressed) {
      plaintext = TextCompressService.decompress(SecureChatService.decryptByKeyAEAD(
        HaJimiEncodeUtil.decode(ciphertext),
        HaJimiEncodeUtil.decode(nonce),
        key,
        true,
      ) as Uint8Array) as string
    }
    else {
      plaintext = SecureChatService.decryptByKeyAEAD(
        HaJimiEncodeUtil.decode(ciphertext),
        HaJimiEncodeUtil.decode(nonce),
        key,
      ) as string
    }

    if (!plaintext) {
      throw new Error('解密失败，可能是密钥错误')
    }

    return plaintext
  }
  catch (error) {
    throw new Error(`解密失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

// 复制并关闭（解密模式）
async function copyAndClose() {
  if (result.value) {
    await navigator.clipboard.writeText(result.value)

    if (window.electronAPI) {
      window.electronAPI.sendCryptoResult({
        success: true,
        result: result.value,
        mode: mode.value,
        contact: selectedContact.value,
      })
    }

    handleClose()
  }
}

// 关闭窗口
function handleClose() {
  if (window.electronAPI) {
    window.electronAPI.sendCryptoResult({
      success: false,
      message: '用户取消操作',
    })
  }
}

// ESC 键关闭窗口
function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    handleClose()
  }
}

// 初始化
onMounted(() => {
  console.log('[CryptoWindow] 组件已挂载，当前路由:', window.location.href, 'hash:', window.location.hash)

  // 添加键盘事件监听
  window.addEventListener('keydown', handleKeyDown)

  if (window.electronAPI) {
    console.log('[CryptoWindow] electronAPI 存在')
    // 监听Electron对话框设置
    window.electronAPI.onDialogSetup((data: any) => {
      console.log('[CryptoWindow] 收到 setup-dialog 事件:', data)
      mode.value = data.mode
      inputText.value = data.text || ''
      contactList.value = data.contacts || []

      // 处理错误状态
      if (data.error) {
        message.error(data.errorMessage || '加载失败')
        return null
      }
    })
  }
  else {
    console.error('[CryptoWindow] electronAPI 不存在！')
  }
})

// 组件卸载前移除事件监听
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown)
})

// 监听解密结果，动态调整窗口高度
watch(result, (newResult) => {
  if (mode.value === 'decrypt' && newResult && window.electronAPI) {
    nextTick(() => {
      // 解密模式有结果时，增加窗口高度以容纳结果区域
      // 基础高度 + 结果区域高度 (约250px)
      const newHeight = 680
      if (window.electronAPI) {
        window.electronAPI.resizeCryptoWindow(newHeight)
      }
    })
  }
})

// 监听模式变化，重置窗口大小
watch(mode, () => {
  if (window.electronAPI) {
    const baseHeight = 540
    window.electronAPI.resizeCryptoWindow(baseHeight)
  }
})
</script>

<style scoped>
.crypto-window {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #f5f5f7;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Helvetica Neue', sans-serif;
  overflow: hidden;
}

/* ========== 窗口头部 ========== */
.window-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  border-bottom: 0.5px solid rgba(0, 0, 0, 0.05);
  -webkit-app-region: drag;
  z-index: 100;
}

/* ========== 主内容区 ========== */
.window-content {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-label {
  display: block;
  margin-bottom: 10px;
  font-weight: 600;
  font-size: 13px;
  color: #1d1d1f;
  letter-spacing: -0.1px;
}

.input-section,
.contact-section,
.result-section {
  background: white;
  padding: 16px;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  border: 0.5px solid rgba(0, 0, 0, 0.04);
}

.result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

/* ========== 联系人网格 ========== */
.contact-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(85px, 1fr));
  gap: 10px;
}

.contact-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 8px;
  border: 1.5px solid rgba(0, 122, 255, 0.1);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  background: rgba(255, 255, 255, 0.8);
}

.contact-card:hover {
  border-color: rgba(0, 122, 255, 0.3);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.12);
  background: white;
}

.contact-card.selected {
  border-color: #007aff;
  background: rgba(0, 122, 255, 0.08);
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.15);
}

.contact-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: linear-gradient(135deg, #007aff 0%, #0051d5 100%);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.2);
}

.contact-card.selected .contact-avatar {
  box-shadow: 0 3px 12px rgba(0, 122, 255, 0.35);
}

.contact-name {
  font-size: 12px;
  font-weight: 500;
  text-align: center;
  word-break: break-all;
  max-width: 100%;
  color: #1d1d1f;
  letter-spacing: -0.1px;
}

/* ========== 滚动条样式 ========== */
.window-content::-webkit-scrollbar {
  width: 8px;
}

.window-content::-webkit-scrollbar-track {
  background: transparent;
}

.window-content::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.15);
  border-radius: 4px;
}

.window-content::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.25);
}
</style>
