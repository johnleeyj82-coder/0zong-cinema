import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { checkUpdate, openUpdater } from './update.js'

/** 앱을 열 때와 다시 앞으로 올 때마다 새 릴리스를 확인해서, 있으면 맨 위에 배너를 띄워요 */
export default function UpdateBanner() {
  const [next, setNext] = useState(null)
  const [closed, setClosed] = useState('')

  useEffect(() => {
    let alive = true, last = 0
    const run = async () => {
      if (Date.now() - last < 60 * 1000) return // 너무 자주 묻지 않게 (GitHub 호출 제한)
      last = Date.now()
      const u = await checkUpdate()
      if (alive && u) setNext(u)
    }
    const onVis = () => { if (document.visibilityState === 'visible') run() }
    run()
    document.addEventListener('visibilitychange', onVis)
    document.addEventListener('resume', run) // Capacitor가 앱이 다시 앞으로 오면 보내는 이벤트
    return () => { alive = false; document.removeEventListener('visibilitychange', onVis); document.removeEventListener('resume', run) }
  }, [])

  const show = next && closed !== next.version
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="upd" initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
          <button className="upd-go" onClick={() => openUpdater(next.url)}>
            <b>새 버전이 나왔어요</b><span>v{next.version} · 눌러서 업데이트</span>
          </button>
          <button className="upd-x" aria-label="닫기" onClick={() => setClosed(next.version)}>✕</button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
