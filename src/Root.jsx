import { useState, useCallback, useRef, useEffect } from 'react'
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion'
import RateSheet from './rate/RateSheet.jsx'
import Planner from './marathon/Planner.jsx'
import TheatersTab from './marathon/TheatersTab.jsx'
import TimeTab from './marathon/TimeTab.jsx'
import Tickets from './marathon/Tickets.jsx'
import Settings from './marathon/Settings.jsx'
import RecordsHub from './RecordsHub.jsx'
import UpdateBanner from './UpdateBanner.jsx'
import { useMarathon } from './marathon/store.js'
import { ensureLists } from './marathon/lists.js'
import { MapPin, Clock, Star, Ticket, GearSix, FilmSlate } from '@phosphor-icons/react'
import './marathon/marathon.css'

/** 아래 탭: 가운데 마라톤이 중심 */
const TABS = [
  { key: 'theaters', label: '영화관', Icon: MapPin },
  { key: 'time', label: '시간', Icon: Clock },
  { key: 'plan', label: '마라톤', center: true },
  { key: 'log', label: '기록', Icon: Star },
  { key: 'tickets', label: '티켓', Icon: Ticket },
]

export default function Root() {
  const [tab, setTab] = useState('plan')
  const [gear, setGear] = useState(false)
  const [rating, setRating] = useState(null)   // 채점할 회차
  const [toast, setToast] = useState('')
  const toastT = useRef(null)
  const reduce = useReducedMotion()
  const markRated = useMarathon(s => s.markRated)
  const cartN = useMarathon(s => s.cart.length)
  const pane = useRef(null)

  const say = useCallback(t => { setToast(t); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 1700) }, [])
  const go = k => { setTab(k); pane.current?.scrollTo({ top: 0 }) }
  const openRate = s => setRating(s)
  const onSaved = entry => {
    if (rating) markRated(rating.id, { recordId: entry.id, total: entry.totalScore, star: entry.watchaStar ?? entry.totalScore / 20 })
  }
  // CGV·메가박스 지점 목록은 앱을 열 때 미리 받아 둬요
  useEffect(() => { ensureLists() }, [])

  return (
    <MotionConfig reducedMotion="user">
      <div className={`root-shell tab-${tab}`}>
        <div className="stars" aria-hidden />
        <header className="top">
          <span className="brand">CINEDAY</span>
          <button className="gear" aria-label="설정" onClick={() => setGear(true)}><GearSix size={22} /></button>
        </header>
        <UpdateBanner />
        <main className="root-pane" ref={pane}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={tab} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>
              {tab === 'plan' && <Planner onRate={openRate} goTheaters={() => go('theaters')} say={say} />}
              {tab === 'theaters' && <TheatersTab say={say} />}
              {tab === 'time' && <TimeTab />}
              {tab === 'log' && <RecordsHub onRate={openRate} />}
              {tab === 'tickets' && <Tickets onRate={openRate} goPlan={() => go('plan')} say={say} />}
            </motion.div>
          </AnimatePresence>
        </main>

        <nav className="dock" aria-label="화면">
          {TABS.map(t => t.center ? (
            <button key={t.key} className={`dock-center ${tab === t.key ? 'on' : ''}`} onClick={() => go(t.key)} aria-current={tab === t.key ? 'page' : undefined}>
              <span className="hole" aria-hidden><FilmSlate size={24} weight="fill" /></span>
              <span className="lb">{t.label}</span>
            </button>
          ) : (
            <button key={t.key} className={`dock-it ${tab === t.key ? 'on' : ''}`} onClick={() => go(t.key)} aria-current={tab === t.key ? 'page' : undefined}>
              <t.Icon size={22} weight={tab === t.key ? 'fill' : 'regular'} aria-hidden />
              <span className="lb">{t.label}</span>
              {t.key === 'tickets' && cartN > 0 && <span className="badge">{cartN}</span>}
            </button>
          ))}
        </nav>

        <AnimatePresence>
          {gear && (
            <motion.div className="mm-sheet-bg" onClick={() => setGear(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.aside className="mm-sheet gear-sheet" onClick={e => e.stopPropagation()} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: reduce ? 0 : 0.42, ease: [0.16, 1, 0.3, 1] }}>
                <div className="mm-sh-h"><h2>설정</h2><button className="mm-btn ghost sm" onClick={() => setGear(false)}>닫기</button></div>
                <div className="mm-sh-b"><Settings /></div>
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {rating && (
            <RateSheet
              query={rating.title}
              initial={{ watchedDate: rating.date, watchedPlace: rating.theater }}
              onClose={() => setRating(null)}
              onSaved={onSaved}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>{toast && <motion.div className="mm-toast" role="status" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>{toast}</motion.div>}</AnimatePresence>
      </div>
    </MotionConfig>
  )
}
