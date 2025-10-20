import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import routes from '@/router/routes.ts'

// 根据环境选择 base 路径和路由模式
// Electron 环境使用 Hash 模式（因为使用 file:// 协议），Web 环境使用 History 模式
const base = __IS_ELECTRON__ ? '/' : '/hajimi/'

const router = createRouter({
  history: __IS_ELECTRON__ ? createWebHashHistory(base) : createWebHistory(base),
  routes,
})

export default router
