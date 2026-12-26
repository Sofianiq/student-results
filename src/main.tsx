import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './index.css'

// الإصدار الجديد يعمل فور تنزيله، ثم تُحدَّث الصفحة تلقائياً. لا تُحدَّث والطالب يكتب (طلب إعادة نظر، أو رمزاً جديداً) فيضيع ما كتبه
registerSW({ immediate: true })
const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined
let controlled = !!sw?.controller
sw?.addEventListener('controllerchange', () => {
  // أول تثبيت: الصفحة الحالية هي الإصدار نفسه
  if (!controlled) return void (controlled = true)
  const apply = () => {
    const busy = document.querySelector('[role=dialog]') || document.activeElement?.matches('input, textarea, select')
    if (busy) setTimeout(apply, 3000)
    else window.location.reload()
  }
  apply()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
