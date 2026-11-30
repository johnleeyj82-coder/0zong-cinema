import { useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useMarathon } from './store.js'
import { hm } from './providers.js'
import { endOf, isOver, dayOf, branch, TRAVEL } from './session.js'
import Th from './Th.jsx'
import { posterUrl } from '../tmdb.js'
import { ticketsCanvas, filmColor } from './tickets.js'
import { saveCanvas, cancelRateReminder } from './share.js'

const EASE = [0.16, 1, 0.3, 1]

/** 티켓 탭: 담은 회차를 날짜별로 보고, 티켓 이미지로 발권해요 */
export default function Tickets({ onRate, goPlan, say }) {
  const st = useMarathon()
  const reduce = useReducedMotion()
  const [tickets, setTickets] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const cart = [...st.cart].sort((a, b) => a.date.localeCompare(b.date) || a.st - b.st)
  const days = [...new Set(cart.map(s => s.date))]
  const poster = (key, size = 'w92') => { const p = st.films[key]?.poster; return p ? posterUrl(p, size) : null }
  const posterOf = s => poster(s.key, 'w342')

  const issue = async mode => {
    if (!cart.length) return
    setTickets({ images: null })
    const ratingOf = s => st.rated[s.id] || null
    const list = mode === 'all'
      ? [{ cv: await ticketsCanvas(cart, { posterOf, ratingOf }), name: 'cineday-marathon-tickets.png' }]
      : await Promise.all(cart.map(async (s, i) => ({ cv: await ticketsCanvas([s], { posterOf, ratingOf, single: { idx: i, total: cart.length } }), name: `ticket-${s.date}-${hm(s.st).replace(':', '')}.png` })))
    setTickets({ images: list.map(x => ({ ...x, url: x.cv.toDataURL('image/png') })) })
  }
  const totalMin = cart.reduce((a, s) => a + (endOf(s) - s.st), 0)

  return (
    <div className="tk">
      <header className="pg-head">
        <span className="pg-k">TICKETS</span>
        <h1>내 마라톤</h1>
        <p>{cart.length ? `${days.length}일 · ${cart.length}편 · 약 ${Math.round(totalMin / 60)}시간` : '담은 회차가 여기 모여요'}</p>
      </header>

      {!cart.length && (
        <button className="tk-empty" onClick={goPlan}>
          <span className="orbit" /><b>아직 비어 있어요</b><small>마라톤에서 포스터를 넘기며 회차를 담아 보세요</small>
        </button>
      )}

      {days.map(d => {
        const ds = cart.filter(s => s.date === d); const x = dayOf(d)
        return (
          <section key={d} className="tk-day">
            <h2>{x.day}일 <span>{x.w}요일</span></h2>
            {ds.map((s, i) => {
              const prev = ds[i - 1]; const gap = prev ? s.st - endOf(prev) : null; const same = prev && prev.theaterId === s.theaterId
              const rated = st.rated[s.id]
              return (
                <div key={s.id}>
                  {prev && <div className={`mm-gap ${gap < (same ? 5 : TRAVEL) ? 'bad' : ''}`}>{same ? '같은 극장' : `${branch(s)}까지 이동`} · {gap}분 여유</div>}
                  <motion.div layout className="pl-it" style={{ '--c': filmColor(s.key) }}>
                    {poster(s.key) ? <img src={poster(s.key)} alt="" /> : <span className="ph" />}
                    <div className="mid">
                      <b>{s.title}</b>
                      <span><em className="t">{hm(s.st)}</em> <Th chain={s.chain} name={branch(s)} /></span>
                      {rated && <em className="star">★ {rated.star.toFixed(1)}</em>}
                    </div>
                    <div className="acts">
                      {isOver(s) && !rated ? <button className="pri" onClick={() => onRate(s)}>채점</button> : <a href={s.url} target="_blank" rel="noreferrer">예매</a>}
                      <button onClick={() => { st.removeCart(s.id); cancelRateReminder(s); say('뺐어요') }}>빼기</button>
                    </div>
                  </motion.div>
                </div>
              )
            })}
          </section>
        )
      })}

      {!!cart.length && (
        <div className="tk-foot">
          {confirmClear
            ? <><span>모두 뺄까요?</span><button className="mm-btn ghost sm" onClick={() => setConfirmClear(false)}>아니요</button><button className="mm-btn sm" onClick={() => { st.clearCart(); setConfirmClear(false) }}>비우기</button></>
            : <><button className="mm-btn ghost" onClick={() => setConfirmClear(true)}>비우기</button>
              <button className="mm-btn" onClick={() => issue('each')}>낱장</button>
              <button className="mm-btn pri" onClick={() => issue('all')}>티켓 발권</button></>}
        </div>
      )}

      <AnimatePresence>
        {tickets && (
          <motion.div className="mm-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="mm-modal-bar"><h3>발권된 티켓</h3><button className="mm-btn ghost sm" onClick={() => setTickets(null)}>닫기</button></div>
            <div className="mm-modal-body">
              {!tickets.images && <div className="pl-empty">발권 중이에요...</div>}
              {tickets.images?.map((im, i) => (
                <motion.div key={im.name} className="mm-tk" initial={reduce ? false : { y: -60, opacity: 0, rotate: -2 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ duration: 0.8, delay: i * 0.12, ease: EASE }}>
                  <img src={im.url} alt="발권된 티켓" />
                  <button className="mm-btn pri" onClick={async () => { try { await saveCanvas(im.cv, im.name); say('저장했어요') } catch { say('저장을 취소했어요') } }}>저장·공유</button>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
