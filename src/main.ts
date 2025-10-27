import { createPinia } from 'pinia'
import { createApp } from 'vue'
import router from '@/router'
import { electronService } from '@/services/electronService'
import { useContactStore } from '@/stores/contactStore'
import App from './App.vue'
import './style.css'

const app = createApp(App)
  .use(createPinia())
  .use(router)

// 暴露useContactStore到全局，供Electron主进程检查解锁状态
window.useContactStore = useContactStore

// 初始化 Electron 服务
if (electronService.isElectron()) {
  console.log('Electron 环境检测成功，服务已初始化')
}

app.mount('#app')
