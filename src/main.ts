import { createApp } from 'vue'
import router from '@/router'
import { contactService } from '@/services/contactService'
import { electronService } from '@/services/electronService'
import App from './App.vue'
import './style.css'

const app = createApp(App)
  .use(router)

// 暴露 contactService 到全局，供 Electron 主进程检查解锁状态
window.contactService = contactService

// 初始化 Electron 服务
if (electronService.isElectron()) {
  console.log('Electron 环境检测成功，服务已初始化')
}

app.mount('#app')
