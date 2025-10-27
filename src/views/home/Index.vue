/**
 * 好友管理页面
 *
 * @author MJ
 * @version 1.0
 * Create Time 2025/01/23
 */
<template>
  <div class="contact-manager">
    <!-- 顶部导航栏 -->
    <div class="navbar">
      <div class="navbar-content">
        <div class="navbar-left">
          <div class="app-logo">
            🔐
          </div>
          <h1 class="app-title">
            哈基密语
          </h1>
        </div>
        <div class="navbar-right">
          <div class="status-indicator" :class="{ 'status-unlocked': isUnlocked }">
            <span class="status-dot" />
            <span class="status-label">{{ isUnlocked ? '已解锁' : '已锁定' }}</span>
          </div>
          <n-button text class="nav-text-button" @click="handlePasswordAction">
            {{ getPasswordButtonText() }}
          </n-button>
          <n-button text class="nav-text-button" @click="clearCache">
            重置
          </n-button>
        </div>
      </div>
    </div>

    <!-- 主内容区 -->
    <div class="main-content">
      <!-- 侧边栏/头部 -->
      <div class="sidebar-header">
        <div class="header-title">
          <h2>联系人</h2>
          <span class="contact-count">{{ Array.isArray(contactService.getContactList()) ? contactService.getContactList().length : 0 }}</span>
        </div>
        <n-button
          circle
          type="primary"
          :disabled="!isUnlocked"
          class="add-contact-btn"
          @click="startAddContact"
        >
          <template #icon>
            <span style="font-size: 20px; font-weight: 300;">+</span>
          </template>
        </n-button>
      </div>

      <!-- 联系人列表区域 -->
      <div class="contacts-wrapper">
        <!-- 搜索和过滤区域 -->
        <div v-if="isUnlocked && Array.isArray(contactService.getContactList()) && contactService.getContactList().length > 0" class="search-filter-section">
          <n-input
            v-model:value="searchKeyword"
            placeholder="搜索联系人"
            clearable
            class="search-input"
          >
            <template #prefix>
              <n-icon>
                <search-outlined />
              </n-icon>
            </template>
          </n-input>

          <div class="tag-filter-wrapper">
            <n-tag
              :type="selectedTag === '' ? 'primary' : 'default'"
              :bordered="false"
              class="filter-tag"
              @click="selectedTag = ''"
            >
              全部
            </n-tag>
            <n-tag
              :type="selectedTag === '⭐星标' ? 'warning' : 'default'"
              :bordered="false"
              class="filter-tag"
              @click="selectedTag = '⭐星标'"
            >
              ⭐星标
            </n-tag>
          </div>
        </div>

        <!-- 空状态 -->
        <div v-if="!isUnlocked || (Array.isArray(contactService.getContactList()) && contactService.getContactList().length === 0)" class="empty-state">
          <div class="empty-illustration">
            <div class="empty-circle">
              <span class="empty-icon">👤</span>
            </div>
          </div>
          <h3 class="empty-title">
            {{ isUnlocked ? '暂无联系人' : '请先解锁' }}
          </h3>
          <p class="empty-description">
            {{ isUnlocked ? '添加联系人开始端到端加密对话' : '解锁后查看您的联系人列表' }}
          </p>
          <n-button
            v-if="isUnlocked"
            type="primary"
            size="large"
            class="empty-action-btn"
            @click="startAddContact"
          >
            添加第一个联系人
          </n-button>
        </div>

        <!-- 联系人列表 -->
        <div v-else-if="Array.isArray(contactService.getContactList())" class="contacts-list">
          <div
            v-for="contact in filteredContactList"
            :key="contact"
            class="contact-item"
          >
            <div class="contact-avatar-wrapper">
              <div class="contact-avatar">
                <span>{{ contact.charAt(0).toUpperCase() }}</span>
              </div>
              <div class="online-badge" />
            </div>
            <div class="contact-details">
              <div class="contact-name">
                {{ contact }}
                <span v-if="isStarred(contact)" class="star-badge">⭐</span>
              </div>
              <div class="contact-meta">
                <span>{{ getContactNote(contact) }}</span>
              </div>
            </div>
            <div class="contact-actions">
              <n-button text class="action-btn action-btn-star" @click.stop="toggleStar(contact)">
                <template #icon>
                  <n-icon>
                    <star-filled v-if="isStarred(contact)" />
                    <star-outlined v-else />
                  </n-icon>
                </template>
              </n-button>
              <n-button text class="action-btn" @click="editContact(contact)">
                编辑
              </n-button>
              <n-button text class="action-btn action-btn-danger" @click="deleteContact(contact)">
                删除
              </n-button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 密码对话框 -->
    <n-modal v-model:show="showPasswordDialog" :title="passwordDialogMode === 'set' ? '密码设置' : '解锁应用'">
      <n-card
        style="width: 380px; max-width: 90vw;"
        :title="passwordDialogMode === 'set' ? '密码设置' : '解锁应用'"
        :bordered="false"
        size="large"
      >
        <n-form @submit.prevent="handlePasswordSubmit">
          <n-form-item v-if="passwordDialogMode === 'set'" label="新密码">
            <n-input v-model:value="newPassword" type="password" placeholder="请输入密码" />
          </n-form-item>
          <n-form-item v-if="passwordDialogMode === 'set'" label="确认密码">
            <n-input v-model:value="confirmPassword" type="password" placeholder="请再次输入密码" />
          </n-form-item>
          <n-form-item v-if="passwordDialogMode === 'enter'" label="密码">
            <n-input v-model:value="enteredPassword" type="password" placeholder="请输入密码" />
          </n-form-item>
          <n-space justify="end">
            <n-button @click="showPasswordDialog = false">
              取消
            </n-button>
            <n-button type="primary" @click="handlePasswordSubmit">
              确定
            </n-button>
          </n-space>
        </n-form>
      </n-card>
    </n-modal>

    <n-modal v-model:show="showAddContact" :title="getDialogTitle()">
      <n-card style="width: 420px; max-width: 90vw;" :title="getDialogTitle()" :bordered="false" size="large">
        <!-- 成功页面：显示返回密钥并填写联系人名称 -->
        <div v-if="responseKey" class="success-page">
          <div class="success-header">
            <div class="success-icon">
              ✓
            </div>
            <div class="success-title">
              接受邀请成功
            </div>
          </div>

          <div class="success-content">
            <div class="step-description">
              <strong>步骤 1:</strong> 将下方密钥发送给对方
            </div>
            <n-input
              v-model:value="responseKey"
              type="textarea"
              readonly
              :rows="7"
              placeholder="返回密钥"
              class="response-key-textarea"
              style="font-size: 12px;"
            />
            <n-button
              type="primary"
              size="medium"
              block
              style="margin-top: 10px;"
              class="copy-button"
              @click="copyResponseKey"
            >
              📋 复制密钥
            </n-button>

            <n-divider style="margin: 16px 0;">
              最后一步
            </n-divider>

            <div class="step-description">
              <strong>步骤 2:</strong> 为此联系人设置备注名称
            </div>
            <n-form-item :show-feedback="false">
              <n-input
                v-model:value="newContactName"
                placeholder="请输入联系人名称"
                size="medium"
                :maxlength="20"
                show-count
                @keyup.enter="finishAcceptInvitation"
              />
            </n-form-item>
            <n-button
              type="primary"
              size="medium"
              block
              :disabled="!isContactNameValid"
              @click="finishAcceptInvitation"
            >
              完成添加
            </n-button>

            <div v-if="validationMessageComputed" class="validation-message-compact">
              {{ validationMessageComputed }}
            </div>

            <div class="info-box" style="margin-top: 12px;">
              <span class="info-icon">ℹ️</span>
              <span class="info-text">对方需要在"发送邀请"的步骤2中粘贴此密钥</span>
            </div>
          </div>
        </div>

        <!-- 正常添加/编辑页面 -->
        <n-form v-else>
          <n-form-item v-if="editingContact" label="联系人名称">
            <n-input v-model:value="newContactName" placeholder="请输入联系人名称" :maxlength="20" show-count />
          </n-form-item>

          <n-form-item v-if="editingContact" label="备注">
            <n-input v-model:value="editNote" placeholder="请输入备注信息" type="textarea" :rows="2" />
          </n-form-item>

          <div v-if="!editingContact" class="key-exchange-section">
            <n-divider>密钥交换</n-divider>

            <n-tabs v-model:value="exchangeMode" type="segment">
              <n-tab-pane name="send" tab="发送邀请">
                <n-space vertical :size="8">
                  <!-- 步骤1：邀请码（自动生成） -->
                  <div class="exchange-step-compact">
                    <div class="step-header">
                      <span class="step-number">1</span>
                      <span class="step-text">您的邀请码</span>
                      <n-spin v-if="generating" :size="16" style="margin-left: auto;" />
                    </div>
                    <n-input
                      v-model:value="invitationCode"
                      type="textarea"
                      readonly
                      :rows="6"
                      placeholder="正在生成邀请码..."
                      style="margin-top: 8px; font-size: 12px;"
                      :disabled="generating"
                    />
                    <n-button type="primary" secondary size="small" block style="margin-top: 6px;" :disabled="!invitationCode || generating" @click="copyInvitation">
                      📋 复制邀请码
                    </n-button>
                  </div>

                  <!-- 步骤2：输入对方返回的密钥 -->
                  <div class="exchange-step-compact">
                    <div class="step-header">
                      <span class="step-number">2</span>
                      <span class="step-text">粘贴对方返回的密钥</span>
                    </div>
                    <n-input
                      v-model:value="receivedInvitation"
                      type="textarea"
                      :rows="6"
                      placeholder="粘贴对方返回的密钥..."
                      style="margin-top: 8px; font-size: 12px;"
                      clearable
                      :input-props="{ spellcheck: false }"
                    />
                    <div v-if="verifyMessage" :class="verifyMessage.includes('成功') ? 'verify-success-compact' : 'verify-error-compact'">
                      {{ verifyMessage }}
                    </div>
                  </div>

                  <!-- 步骤3：填写联系人名称 -->
                  <div v-if="verifyMessage.includes('成功')" class="exchange-step-compact">
                    <div class="step-header">
                      <span class="step-number">3</span>
                      <span class="step-text">设置联系人名称</span>
                    </div>
                    <n-input
                      v-model:value="newContactName"
                      placeholder="联系人名称"
                      size="medium"
                      :maxlength="20"
                      show-count
                      style="margin-top: 8px;"
                      @keyup.enter="addContactFromSend"
                    />
                    <div v-if="validationMessageComputed" class="validation-message-compact">
                      {{ validationMessageComputed }}
                    </div>
                  </div>
                </n-space>
              </n-tab-pane>

              <n-tab-pane name="receive" tab="接受邀请">
                <n-space vertical :size="12">
                  <div class="tab-description-compact">
                    粘贴对方的邀请码，验证后将生成返回密钥
                  </div>
                  <n-input
                    v-model:value="receivedInvitation"
                    type="textarea"
                    :rows="7"
                    placeholder="粘贴邀请码..."
                    style="font-size: 12px;"
                  />
                  <n-button
                    type="primary"
                    :disabled="!receivedInvitation"
                    :loading="generating"
                    size="medium"
                    block
                    @click="acceptInvitation"
                  >
                    接受邀请
                  </n-button>
                </n-space>
              </n-tab-pane>
            </n-tabs>
          </div>

          <n-space v-if="!editingContact && exchangeMode === 'send'" justify="end" style="margin-top: 12px;">
            <n-button size="medium" @click="cancelEdit">
              取消
            </n-button>
            <n-button
              type="primary"
              :disabled="!canAddContact"
              size="medium"
              @click="addContactFromSend"
            >
              添加联系人
            </n-button>
          </n-space>
          <n-space v-else-if="editingContact" justify="end" style="margin-top: 12px;">
            <n-button size="medium" @click="cancelEdit">
              取消
            </n-button>
            <n-button type="primary" size="medium" @click="updateContact">
              保存
            </n-button>
          </n-space>
        </n-form>
      </n-card>
    </n-modal>

    <!-- 重置确认对话框 -->
    <n-modal v-model:show="showResetConfirm">
      <n-card
        style="width: 380px; max-width: 90vw;"
        title="确认重置"
        :bordered="false"
        size="large"
      >
        <div class="reset-confirm-content">
          <div class="warning-icon">
            ⚠️
          </div>
          <p class="warning-text">
            此操作将清除所有联系人和密码数据，且无法恢复。确定要继续吗？
          </p>
        </div>
        <template #footer>
          <n-space justify="end">
            <n-button @click="showResetConfirm = false">
              取消
            </n-button>
            <n-button type="error" @click="confirmReset">
              确认重置
            </n-button>
          </n-space>
        </template>
      </n-card>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { SearchOutlined, StarFilled, StarOutlined } from '@vicons/antd'
import {
  NButton,
  NCard,
  NDivider,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage,
} from 'naive-ui'
import { computed, onMounted, ref, watch } from 'vue'
import { contactService } from '@/services/contactService'
import { SecureChatService } from '@/services/secureChatService'
import { TextCompressService } from '@/services/textCompressService'
import { debounce } from '@/utils/debounce'
import { HaJimiEncodeUtil } from '@/utils/haJimiEncodeUtil'

const message = useMessage()

// 初始化状态
const hasContactsInDb = ref(false) // 数据库是否有联系人
const isUnlocked = ref(false) // 是否已解锁

// 对话框状态
const showPasswordDialog = ref(false)
const showAddContact = ref(false)
const showResetConfirm = ref(false)
const passwordDialogMode = ref<'set' | 'enter'>('set')

// 表单数据
const newPassword = ref('')
const confirmPassword = ref('')
const enteredPassword = ref('')
const newContactName = ref('')
const editingContact = ref('')
const editNote = ref('')

// 搜索和过滤状态
const searchKeyword = ref('')
const selectedTag = ref('')
const contactsRefreshKey = ref(0) // 联系人列表刷新触发器

// 密钥交换相关
const exchangeMode = ref('send')
const invitationCode = ref('')
const receivedInvitation = ref('')
const generating = ref(false)
const verifyMessage = ref('')
const secureChatService = new SecureChatService()
let temporarySharedKey: Uint8Array | null = null
const responseKey = ref('') // 接受邀请后生成的返回密钥

// dhPublicKey | dhSignature | ed25519PublicKey
type PublicIdentityHex = [string, string, string]

/**
 * 验证并解析邀请码
 * @param invitationCode 邀请码字符串
 * @returns 验证结果
 */
function validateAndParseInvitation(invitationCode: string): {
  isValid: boolean
  publicIdentity?: PublicIdentityHex
  errorMessage?: string
} {
  try {
    // 检查格式
    if (!invitationCode.startsWith('哈基密钥')) {
      return { isValid: false, errorMessage: '密钥格式不正确，应以"哈基密钥"开头' }
    }

    // 解码邀请码：去装饰 -> 解码 -> 解压 -> JSON解析
    const stripped = HaJimiEncodeUtil.stripHaJimi(invitationCode)
    const decoded = HaJimiEncodeUtil.decode(stripped)
    const decompressed = TextCompressService.decompress(decoded)
    const identityHex: PublicIdentityHex = JSON.parse(decompressed as string)

    // 验证签名
    const verified = SecureChatService.verifyDHSignature(
      SecureChatService.hexToUint8Array(identityHex[0]),
      SecureChatService.hexToUint8Array(identityHex[1]),
      SecureChatService.hexToUint8Array(identityHex[2]),
    )

    if (!verified) {
      return { isValid: false, errorMessage: '签名验证失败，邀请码无效' }
    }

    return { isValid: true, publicIdentity: identityHex }
  }
  catch {
    return { isValid: false, errorMessage: '密钥格式错误' }
  }
}

// 获取联系人备注
function getContactNote(contact: string): string {
  const info = contactService.getContactInfo(contact)
  if (info === 'access_denied' || info === 'null_user') {
    return ''
  }
  return info.note
}

// 判断是否为星标联系人
function isStarred(contact: string): boolean {
  const info = contactService.getContactInfo(contact)
  if (info === 'access_denied' || info === 'null_user') {
    return false
  }
  return info.tags.includes('⭐星标')
}

// 切换星标状态
async function toggleStar(contact: string) {
  const info = contactService.getContactInfo(contact)
  if (info === 'access_denied' || info === 'null_user') {
    return
  }

  const tags = [...info.tags]
  const starIndex = tags.indexOf('⭐星标')

  if (starIndex > -1) {
    tags.splice(starIndex, 1)
    message.info('已取消星标')
  }
  else {
    tags.push('⭐星标')
    message.success('已加星标')
  }

  await contactService.updateTags(contact, tags)
  contactsRefreshKey.value++ // 触发列表刷新
}

// 过滤后的联系人列表（搜索 + 过滤 + 排序，星标优先）
const filteredContactList = computed(() => {
  void contactsRefreshKey.value // 强制依赖追踪
  if (!Array.isArray(contactService.getContactList())) {
    return []
  }

  let list = [...contactService.getContactList()]

  // 搜索过滤
  if (searchKeyword.value.trim()) {
    const keyword = searchKeyword.value.trim().toLowerCase()
    list = list.filter((contact) => {
      const note = getContactNote(contact).toLowerCase()
      return contact.toLowerCase().includes(keyword) || note.includes(keyword)
    })
  }

  // 标签过滤
  if (selectedTag.value) {
    list = list.filter((contact) => {
      const info = contactService.getContactInfo(contact)
      if (info === 'access_denied' || info === 'null_user') {
        return false
      }
      return info.tags.includes(selectedTag.value)
    })
  }

  // 排序：星标优先，然后按名称
  list.sort((a, b) => {
    const aStarred = isStarred(a)
    const bStarred = isStarred(b)

    if (aStarred && !bStarred)
      return -1
    if (!aStarred && bStarred)
      return 1

    return a.localeCompare(b)
  })

  return list
})

// 校验联系人名称
function validateContactName(name: string): string {
  const trimmed = name.trim()

  if (!trimmed) {
    return '请输入联系人名称'
  }

  if (trimmed.length < 2) {
    return '名称至少需要2个字符'
  }

  if (trimmed.length > 20) {
    return '名称不能超过20个字符'
  }

  // 检查是否包含特殊字符
  if (/[<>/\\|:*?"']/.test(trimmed)) {
    return '名称不能包含特殊字符'
  }

  // 检查是否已存在
  const contactList = contactService.getContactList()
  if (Array.isArray(contactList) && contactList.includes(trimmed)) {
    return '联系人名称已存在'
  }

  return ''
}

// 实时校验联系人名称
const isContactNameValid = computed(() => {
  const error = validateContactName(newContactName.value)
  return !error
})

// 联系人名称校验消息
const validationMessageComputed = computed(() => {
  return validateContactName(newContactName.value)
})

// 计算是否可以添加联系人（发送邀请模式）
const canAddContact = computed(() => {
  return !!(isContactNameValid.value && verifyMessage.value.includes('成功') && temporarySharedKey)
})

// 获取对话框标题
function getDialogTitle() {
  if (responseKey.value) {
    return '✓ 添加成功'
  }
  if (editingContact.value) {
    return '编辑联系人'
  }
  return '添加联系人'
}

// 防抖版本的邀请码验证函数
const debouncedValidateInvitation = debounce((invitationCode: string) => {
  if (!invitationCode.trim()) {
    verifyMessage.value = ''
    temporarySharedKey = null
    return
  }

  const identityRawStr = invitationCode.trim()

  // 使用公共验证函数
  const validationResult = validateAndParseInvitation(identityRawStr)

  if (!validationResult.isValid) {
    verifyMessage.value = validationResult.errorMessage || '验证失败'
    temporarySharedKey = null
    return
  }

  // 计算共享密钥
  temporarySharedKey = secureChatService.computeSharedKey(
    SecureChatService.hexToUint8Array(validationResult.publicIdentity![0]),
  )

  verifyMessage.value = '✓ 验证成功！已生成共享密钥'
}, 500)

// 监听对方密钥输入，自动验证（防抖处理）
watch(receivedInvitation, (newVal) => {
  // 立即清除或显示"验证中..."状态
  if (!newVal.trim()) {
    verifyMessage.value = ''
    temporarySharedKey = null
    return
  }

  // 显示验证中提示
  verifyMessage.value = '🔍 验证中...'
  temporarySharedKey = null

  // 调用防抖函数（停止输入500ms后才真正验证）
  debouncedValidateInvitation(newVal)
})

// 智能密码处理方法
function getPasswordButtonText() {
  // 如果已解锁，显示"锁定"
  if (isUnlocked.value) {
    return '锁定'
  }
  // 如果数据库没有联系人，显示"设置密码"
  if (!hasContactsInDb.value) {
    return '设置密码'
  }
  // 有联系人但未解锁，显示"解锁"
  return '解锁'
}

function handlePasswordAction() {
  // 如果已解锁，执行锁定操作（清空内存数据）
  if (isUnlocked.value) {
    lockApp()
    return
  }

  // 如果数据库没有联系人，显示"设置密码"对话框
  if (!hasContactsInDb.value) {
    passwordDialogMode.value = 'set'
  }
  else {
    // 有联系人但未解锁，显示"解锁"对话框
    passwordDialogMode.value = 'enter'
  }
  showPasswordDialog.value = true
}

// 锁定应用（只清空内存数据，不删除数据库）
function lockApp() {
  contactService.lock()
  isUnlocked.value = false
  message.info('已锁定，需要重新解锁才能访问联系人')
}

// 方法
async function handlePasswordSubmit() {
  if (passwordDialogMode.value === 'set') {
    // 设置密码模式
    if (!newPassword.value) {
      message.warning('请输入密码')
      return
    }
    if (!confirmPassword.value) {
      message.warning('请确认密码')
      return
    }

    try {
      const result = await contactService.setPassword(newPassword.value, confirmPassword.value)

      if (result === 'success') {
        isUnlocked.value = true // 设置密码成功后已解锁
        showPasswordDialog.value = false
        newPassword.value = ''
        confirmPassword.value = ''
        message.success('密码设置成功，请添加第一个联系人')

        // 立即打开添加联系人对话框
        await startAddContact()
      }
      else if (result === 'fail') {
        message.error('两次密码不一致')
      }
      else if (result === 'access_denied') {
        message.error('需要先解锁才能修改密码')
      }
    }
    catch {
      message.error('密码设置失败')
    }
  }
  else {
    // 解锁模式
    if (!enteredPassword.value) {
      message.warning('请输入密码')
      return
    }

    try {
      const result = await contactService.auth(enteredPassword.value)

      if (result === 'success') {
        isUnlocked.value = true // 解锁成功
        showPasswordDialog.value = false
        enteredPassword.value = ''
        message.success('解锁成功')
      }
      else {
        // 检查是否因为没有联系人而失败
        const contacts = await window.electron.contactDb.getAll(false)
        if (contacts.length === 0) {
          message.error('数据库为空，请先添加联系人')
          showPasswordDialog.value = false
          enteredPassword.value = ''
          // 引导添加联系人
          await startAddContact()
        }
        else {
          message.error('密码错误')
        }
      }
    }
    catch {
      message.error('密码验证失败')
    }
  }
}

async function editContact(contact: string) {
  editingContact.value = contact
  newContactName.value = contact

  // 加载联系人的备注
  const info = contactService.getContactInfo(contact)
  if (info !== 'access_denied' && info !== 'null_user') {
    editNote.value = info.note
  }
  else {
    editNote.value = ''
  }

  showAddContact.value = true
}

async function updateContact() {
  if (!newContactName.value.trim()) {
    message.warning('请输入联系人名称')
    return
  }

  try {
    const oldName = editingContact.value
    const newName = newContactName.value.trim()

    // 如果名称改变了，先重命名
    if (oldName !== newName) {
      const renameResult = await contactService.rename(oldName, newName)
      if (renameResult !== 'success') {
        if (renameResult === 'access_denied') {
          message.error('需要先解锁')
        }
        else if (renameResult === 'null_user') {
          message.error('联系人不存在')
        }
        else if (renameResult === 'duplicate_user') {
          message.error('联系人名称已存在')
        }
        return
      }
    }

    // 使用最新的名称（可能已经重命名）
    const targetName = newName

    // 更新备注
    const noteResult = await contactService.updateNote(targetName, editNote.value.trim())
    if (noteResult !== 'success') {
      message.error('备注更新失败')
      return
    }

    showAddContact.value = false
    editingContact.value = ''
    newContactName.value = ''
    editNote.value = ''
    message.success('联系人修改成功')
  }
  catch {
    message.error('联系人修改失败')
  }
}

async function deleteContact(contact: string) {
  try {
    const result = await contactService.remove(contact)

    if (result === 'success') {
      message.success('联系人删除成功')
    }
    else if (result === 'access_denied') {
      message.error('需要先解锁')
    }
    else if (result === 'null_user') {
      message.error('联系人不存在')
    }
  }
  catch {
    message.error('联系人删除失败')
  }
}

function clearCache() {
  showResetConfirm.value = true
}

async function confirmReset() {
  await contactService.clear()
  hasContactsInDb.value = false // 更新数据库状态
  isUnlocked.value = false // 清除解锁状态
  showResetConfirm.value = false
  message.success('重置成功，所有数据已清除')
}

function cancelEdit() {
  showAddContact.value = false
  editingContact.value = ''
  newContactName.value = ''
  editNote.value = ''
  invitationCode.value = ''
  receivedInvitation.value = ''
  verifyMessage.value = ''
  temporarySharedKey = null
  responseKey.value = ''
}

async function startAddContact() {
  editingContact.value = ''
  newContactName.value = ''
  editNote.value = ''
  exchangeMode.value = 'send'
  invitationCode.value = ''
  receivedInvitation.value = ''
  verifyMessage.value = ''
  temporarySharedKey = null
  responseKey.value = ''
  showAddContact.value = true

  // 自动生成邀请码
  await generateInvitation()
}

// 从发送邀请模式添加联系人
async function addContactFromSend() {
  const validationError = validateContactName(newContactName.value)
  if (validationError) {
    message.warning(validationError)
    return
  }

  if (!temporarySharedKey) {
    message.error('请先输入对方返回的密钥')
    return
  }

  try {
    const result = await contactService.setSecretKey(newContactName.value.trim(), temporarySharedKey)

    if (result === 'success') {
      message.success(`成功添加联系人: ${newContactName.value}`)
      hasContactsInDb.value = true // 更新数据库状态
      cancelEdit()
    }
    else if (result === 'access_denied') {
      message.error('需要先解锁')
    }
    else if (result === 'duplicate_user') {
      message.error('联系人已存在')
    }
  }
  catch {
    message.error('添加联系人失败')
  }
}

// 密钥交换相关函数
async function generateInvitation() {
  generating.value = true

  try {
    // 初始化加密服务并生成密钥对
    await secureChatService.init()

    // 导出公钥信息
    const identity = secureChatService.exportPublicIdentity()
    const identityHex: PublicIdentityHex = [
      SecureChatService.uint8ArrayToHex(identity.dhPublicKey),
      SecureChatService.uint8ArrayToHex(identity.dhSignature),
      SecureChatService.uint8ArrayToHex(identity.ed25519PublicKey),
    ]

    // 生成邀请码：JSON -> 压缩 -> 编码 -> 装饰
    const identityStr = JSON.stringify(identityHex)
    const compressed = TextCompressService.compress(identityStr)
    const encoded = HaJimiEncodeUtil.encode(compressed)
    invitationCode.value = HaJimiEncodeUtil.decorateHaJimiKey(encoded)

    generating.value = false
    message.success('邀请码生成成功')
  }
  catch {
    generating.value = false
    message.error('邀请码生成失败')
  }
}

async function copyInvitation() {
  try {
    await navigator.clipboard.writeText(invitationCode.value)
    message.success('✓ 已复制到剪贴板', { duration: 2000 })
  }
  catch {
    message.error('复制失败，请手动复制')
  }
}

async function copyResponseKey() {
  try {
    await navigator.clipboard.writeText(responseKey.value)
    message.success('✓ 已复制到剪贴板', { duration: 2000 })
  }
  catch {
    message.error('复制失败，请手动复制')
  }
}

async function acceptInvitation() {
  if (!receivedInvitation.value.trim()) {
    message.warning('请输入邀请码')
    return
  }

  generating.value = true

  try {
    const identityRawStr = receivedInvitation.value.trim()

    // 使用公共验证函数
    const validationResult = validateAndParseInvitation(identityRawStr)

    if (!validationResult.isValid) {
      message.error(validationResult.errorMessage || '验证失败')
      generating.value = false
      return
    }

    const identityHex = validationResult.publicIdentity!

    // 初始化自己的密钥对（如果还没初始化）
    await secureChatService.init()

    // 计算共享密钥
    temporarySharedKey = secureChatService.computeSharedKey(
      SecureChatService.hexToUint8Array(identityHex[0]),
    )

    // 生成返回密钥：导出自己的公钥信息
    const myIdentity = secureChatService.exportPublicIdentity()
    const myIdentityHex: PublicIdentityHex = [
      SecureChatService.uint8ArrayToHex(myIdentity.dhPublicKey),
      SecureChatService.uint8ArrayToHex(myIdentity.dhSignature),
      SecureChatService.uint8ArrayToHex(myIdentity.ed25519PublicKey),
    ]

    // 生成返回密钥码：JSON -> 压缩 -> 编码 -> 装饰
    const myIdentityStr = JSON.stringify(myIdentityHex)
    const compressed = TextCompressService.compress(myIdentityStr)
    const encoded = HaJimiEncodeUtil.encode(compressed)
    responseKey.value = HaJimiEncodeUtil.decorateHaJimiKey(encoded)

    message.success('邀请码验证成功，请填写联系人名称')
  }
  catch {
    message.error('密钥交换失败，请检查邀请码是否正确')
  }
  finally {
    generating.value = false
  }
}

// 完成接受邀请：保存联系人
async function finishAcceptInvitation() {
  const validationError = validateContactName(newContactName.value)
  if (validationError) {
    message.warning(validationError)
    return
  }

  if (!temporarySharedKey) {
    message.error('共享密钥丢失，请重新操作')
    return
  }

  try {
    const result = await contactService.setSecretKey(newContactName.value.trim(), temporarySharedKey)

    if (result === 'success') {
      message.success(`成功添加联系人: ${newContactName.value}`)
      hasContactsInDb.value = true // 更新数据库状态
      cancelEdit()
    }
    else if (result === 'access_denied') {
      message.error('需要先解锁')
    }
    else if (result === 'duplicate_user') {
      message.error('联系人已存在')
    }
  }
  catch {
    message.error('保存联系人失败')
  }
}

// 初始化
onMounted(async () => {
  console.log('[Index.vue] 主页面组件已挂载，当前路由:', window.location.href, 'hash:', window.location.hash)
  document.title = '哈基密语 - 好友管理'

  // 初始化联系人服务（检查数据库状态）
  try {
    await contactService.init()
    // 检查数据库是否有联系人
    const contacts = await window.electron.contactDb.getAll(false)
    hasContactsInDb.value = contacts.length > 0
  }
  catch (error) {
    console.error('联系人服务初始化失败:', error)
    hasContactsInDb.value = false
  }

  // 预初始化加密服务
  try {
    await secureChatService.init()
  }
  catch (error) {
    console.error('加密服务初始化失败:', error)
  }
})
</script>

<style src="@/assets/style/home.css" scoped>
</style>
