import type { EncryptedContactData } from './types'

/**
 * 将 ArrayBuffer 或 Uint8Array 转换为 Base64 字符串
 */
function arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * 将 Base64 字符串转换为 Uint8Array
 */
function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * 加密联系人密钥
 * @param key 联系人的原始密钥（Uint8Array）
 * @param password 用户密码
 * @returns 加密后的数据（encryptedKey, IV, salt）
 */
export async function encryptContactKey(
  key: Uint8Array<ArrayBuffer>,
  password: string,
): Promise<EncryptedContactData> {
  // 1. 生成随机 salt 和 IV
  const salt = crypto.getRandomValues(new Uint8Array(16)) as Uint8Array<ArrayBuffer>
  const iv = crypto.getRandomValues(new Uint8Array(12)) as Uint8Array<ArrayBuffer>

  // 2. 导入密码为密钥材料
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )

  // 3. 使用 PBKDF2 派生加密密钥
  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    passwordKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  )

  // 4. 使用 AES-GCM 加密联系人密钥
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    derivedKey,
    key,
  )

  return {
    encryptedKey: arrayBufferToBase64(encrypted),
    keyIv: arrayBufferToBase64(iv),
    keySalt: arrayBufferToBase64(salt),
  }
}

/**
 * 解密联系人密钥
 * @param encryptedData 加密后的数据
 * @param password 用户密码
 * @returns 解密后的原始密钥
 */
export async function decryptContactKey(
  encryptedData: EncryptedContactData,
  password: string,
): Promise<Uint8Array> {
  // 1. 解码 Base64 数据
  const encryptedKey = base64ToUint8Array(encryptedData.encryptedKey) as Uint8Array<ArrayBuffer>
  const iv = base64ToUint8Array(encryptedData.keyIv) as Uint8Array<ArrayBuffer>
  const salt = base64ToUint8Array(encryptedData.keySalt) as Uint8Array<ArrayBuffer>

  // 2. 导入密码为密钥材料
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )

  // 3. 使用相同的 salt 派生解密密钥
  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    passwordKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  )

  // 4. 使用 AES-GCM 解密
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    derivedKey,
    encryptedKey,
  )

  return new Uint8Array(decrypted)
}
