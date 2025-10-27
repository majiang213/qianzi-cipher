import type { RouteRecordRaw } from 'vue-router'
/**
 * Vue Router 路由配置自动生成(v1.0)
 * @author MJ
 */
export default [
  {
    path: '/',
    component: () => import('@/views/home/Index.vue'),
  },
  {
    path: '/crypto-window',
    component: () => import('@/views/crypto/CryptoWindow.vue'),
  },
] as RouteRecordRaw[]
