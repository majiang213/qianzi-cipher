import path from 'node:path'
import process from 'node:process'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// 检测是否为Electron环境
const isElectron = process.env.ELECTRON === 'true'

// https://vite.dev/config/
export default defineConfig({
  // Electron环境使用相对路径，Web环境使用绝对路径
  base: isElectron ? './' : '/hajimi/',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // 构建输出目录
    outDir: 'dist',
    assetsDir: 'assets',
    // 代码分割配置
    rollupOptions: {
      output: {
        manualChunks: {
          // 将Vue相关库打包到vendor chunk
          vendor: ['vue', 'vue-router', 'pinia'],
          // 将UI库单独打包
          ui: ['naive-ui'],
          // 将加密相关库单独打包
          crypto: ['@stablelib/chacha', 'libsodium-wrappers'],
        },
      },
    },
    // 针对Electron优化
    target: isElectron ? 'chrome108' : 'es2015',
    // 压缩配置
    minify: process.env.NODE_ENV === 'production' ? 'esbuild' : false,
    // 源码映射
    sourcemap: process.env.NODE_ENV === 'development',
  },
  server: {
    // 开发服务器配置
    port: 5173,
    host: true,
    strictPort: true,
    // CORS设置 (Electron需要)
    cors: true,
    // 监听文件变化 (排除electron目录)
    watch: {
      ignored: ['**/electron/**', '**/dist-electron/**'],
    },
  },
  // 环境变量定义
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version || '1.0.0'),
    __IS_ELECTRON__: JSON.stringify(isElectron),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  // 优化依赖预构建
  optimizeDeps: {
    include: [
      'vue',
      'vue-router',
      'pinia',
      'naive-ui',
    ],
    exclude: [
      // 在Electron环境中排除Node.js模块
      ...(isElectron ? ['electron'] : []),
    ],
  },
})
