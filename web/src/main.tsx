import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { AppProvider } from './lib/store'
import { registerSW } from 'virtual:pwa-register'
import { PREVIEW } from './lib/config'

// 新しい版を公開したら、開いている画面も自動で最新に切り替える

// 他のサイトの中に埋め込まれて表示された場合は動かさない（クリックを横取りする攻撃の防止）
// （プレビュー版はデモ専用で本物のログインを持たないため、確認用の枠の中でも表示する）
if (window.top !== window.self && !PREVIEW) {
  document.documentElement.innerHTML = '<p style="font-family:sans-serif;padding:24px">安全のため、このページは他のサイトの中では表示できません。</p>'
  throw new Error('framed')
}
// 更新直後に古い画面部品を読み込めなかった場合は、一度だけ自動で再読み込みする
window.addEventListener('vite:preloadError', () => {
  try { if (sessionStorage.getItem('mcmt_reloaded')) return; sessionStorage.setItem('mcmt_reloaded', '1') } catch { return }
  location.reload()
})
window.addEventListener('load', () => setTimeout(() => { try { sessionStorage.removeItem('mcmt_reloaded') } catch { /* 保存が使えない環境 */ } }, 10000))

registerSW({ immediate: true, onRegisteredSW(_url, r) { if (r) setInterval(() => r.update(), 30 * 60e3) } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider><App /></AppProvider>
  </StrictMode>,
)
