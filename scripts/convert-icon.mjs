#!/usr/bin/env node
/**
 * 将 SVG 图标转换为 PNG 格式
 * 用于 Electron 应用打包
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const inputSvg = path.join(__dirname, '../electron/assets/icon.svg')
const outputPng = path.join(__dirname, '../electron/assets/icon.png')

async function convertIcon() {
  try {
    console.log('正在将 SVG 转换为 PNG...')
    console.log(`输入文件: ${inputSvg}`)
    console.log(`输出文件: ${outputPng}`)

    // 读取 SVG 文件
    const svgBuffer = fs.readFileSync(inputSvg)

    // 转换为 1024x1024 的 PNG
    await sharp(svgBuffer)
      .resize(1024, 1024)
      .png()
      .toFile(outputPng)

    console.log('✅ 图标转换成功！')
    console.log(`生成的图标: ${outputPng}`)

    // 获取文件大小
    const stats = fs.statSync(outputPng)
    console.log(`文件大小: ${(stats.size / 1024).toFixed(2)} KB`)
  }
  catch (error) {
    console.error('❌ 转换失败:', error.message)
    process.exit(1)
  }
}

convertIcon()
