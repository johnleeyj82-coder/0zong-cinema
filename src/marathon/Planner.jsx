import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useMarathon, today } from './store.js'
import { fetchDay, hm } from './providers.js'
import { endOf, isOver, isStarted, theaterList, pickSig, isRecommending, dayOf, branch, TRAVEL } from './session.js'
import { CHAIN_ORDER, shortName } from './theaters.js'
import Th from './Th.jsx'
import { SNAPSHOT } from './snapshot.js'
import { lookupFilm, setTmdbKey, posterUrl } from '../tmdb.js'
import { filmColor } from './tickets.js'
import { scheduleRateReminder, cancelRateReminder } from './share.js'
import { locate, km, fmtKm } from '../geo.js'
import { FilmStrip, SquaresFour } from '@phosphor-icons/react'

const EASE = [0.16, 1, 0.3, 1]
const PARTS = [
  { key: 'am', label: '아침', from: 0, to: 12 * 60 },
  { key: 'pm', label: '오후', from: 12 * 60, to: 18 * 60 },
  { key: 'ev', label: '저녁', from: 18 * 60, to: 22 * 60 },
  { key: 'late', label: '심야', from: 22 * 60, to: 99 * 60 },
]
const STALE = 5 * 60 * 1000
const seatText = s => s.left == null ? '' : s.left === 0 ? '매진' : `${s.left}석`
const seatCls = s => s.left == null ? '' : s.left === 0 ? 'sold' : s.left <= 10 ? 'few' : ''
/** 스냅샷(예시 시간표)을 오늘 날짜로 옮겨요: 극장 서버에 닿지 않을 때(미리보기) 화면을 보여주기 위한 것 */
const shiftedSnapshot = () => {
  const first = SNAPSHOT.reduce((m, x) => x.date < m ? x.date : m, '9999')
  const off = Math.round((new Date(today() + 'T00:00:00') - new Date(first + 'T00:00:00')) / 864e5)
  const mv = d => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + off); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
  return SNAPSHOT.map(x => ({ ...x, date: mv(x.date), id: x.id.replace(x.date, mv(x.date)) }))
}
const clock = m => { const h = Math.floor(m / 60) % 24; return `${h < 6 ? '새벽' : h < 12 ? '오전' : '오후'} ${h % 12 || 12}시` }

export default function Planner({ onRate, goTheaters, say }) {
  const st = useMarathon()
  const reduce = useReducedMotion()
  const dates = st.dates()
  const [day, setDay] = useState(dates[0])
  const [film, setFilm] = useState(null)
  const [after, setAfter] = useState(null)
  const [busy, setBusy] = useState(null)       // { date, done, total }
  const [waiting, setWaiting] = useState([])   // 아직 응답이 안 온 극장 id
  const [locBusy, setLocBusy] = useState(false)
  const curDay = dates.includes(day) ? day : dates[0]

  useEffect(() => { setTmdbKey(st.tmdbKey) }, [st.tmdbKey])

  const recommending = isRecommending(st)
  const sig = pickSig(st)
  const loading = useRef({})
  const load = useCallback(async (date, force = false) => {
    const s = useMarathon.getState()
    const list = theaterList(s)
    const sg = pickSig(s); const prev = s.dayAt[date]
    if (!list.length) return
    if (!force && prev && prev.sig === sg && Date.now() - prev.at < STALE) return
    const key = `${date}|${sg}`
    if (loading.current[key]) return
    loading.current[key] = true
    setBusy({ date, done: 0, total: list.length })
    setWaiting(list.map(t => t.id))
    let done = 0
    try {
      // 극장마다 응답이 오는 대로 바로 화면에 넣어요
      const { ok, failed } = await fetchDay(list, date, (t, got) => {
        done++
        if (got) useMarathon.getState().mergeTheater(date, t.id, got)
        setWaiting(w => w.filter(id => id !== t.id))
        setBusy(b => (b?.date === date ? { ...b, done } : b))
      })
      useMarathon.setState(x => ({ dayAt: { ...x.dayAt, [date]: { at: Date.now(), sig: sg } }, dayErr: { ...x.dayErr, [date]: failed } }))
      if (!ok.size) {
        const cur = useMarathon.getState()
        if (!cur.sessions.some(x => x.date >= today() && !x.theaterId.startsWith('snap:'))) cur.set({ sessions: shiftedSnapshot(), source: 'snapshot' })
      }
    } finally {
      loading.current[key] = false
      setBusy(b => (b?.date === date ? null : b))
      setWaiting([])
    }
  }, [])
  // 날짜를 고를 때마다, 그리고 극장 선택이 바뀌는 즉시 그 날 시간표를 불러와요
  useEffect(() => { const id = setTimeout(() => load(curDay), 0); return () => clearTimeout(id) }, [curDay, sig, load])

  // 처음 켰을 때 위치를 이미 허락했다면 조용히 다시 확인해요
  useEffect(() => {
    if (!recommending || (st.loc && Date.now() - st.loc.at < 30 * 60 * 1000)) return
    if (st.loc) locate().then(l => l && useMarathon.getState().set({ loc: l }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const askLocation = async () => {
    setLocBusy(true)
    const l = await locate()
    setLocBusy(false)
    if (l) useMarathon.getState().set({ loc: l })
    else say('위치를 가져오지 못했어요. 영화관 탭에서 직접 골라 주세요')
  }

  useEffect(() => {
    let alive = true
    const todo = [...new Map(st.sessions.map(s => [s.key, s.title])).entries()].filter(([k]) => !st.films[k]).slice(0, 40)
    ;(async () => {
      for (const [k, title] of todo) {
        if (!alive) return
        const meta = await lookupFilm(title)
        useMarathon.setState(s => ({ films: { ...s.films, [k]: meta ? { ...meta, title } : { title, none: true } } }))
      }
    })()
    return () => { alive = false }
  }, [st.sessions]) // eslint-disable-line react-hooks/exhaustive-deps

  const active = useMemo(() => theaterList(st), [sig, st.cgvList, st.megaList]) // eslint-disable-line react-hooks/exhaustive-deps
  const daySessions = useMemo(() => {
    const recentCut = new Date(today() + 'T00:00:00'); recentCut.setDate(recentCut.getDate() - 14)
    const ids = new Set(active.map(t => t.id))
    return st.sessions.filter(s => {
      if (s.date !== curDay || st.hidden.includes(s.key)) return false
      if (!s.theaterId.startsWith('snap:') && !ids.has(s.theaterId)) return false
      if (st.onlyRecent) { const r = st.films[s.key]?.release; if (!r || new Date(r) < recentCut) return false }
      if (isStarted(s)) return false
      return st.windowsOf(s.date).some(([a, b]) => s.st >= a && endOf(s) <= b)
    }).sort((a, b) => a.st - b.st)
  }, [st.sessions, st.hidden, st.onlyRecent, st.films, st.windows, active, curDay]) // eslint-disable-line react-hooks/exhaustive-deps

  // 고른 극장은 회차가 아직 없어도 칩으로 보여줘요(불러오는 중 표시)
  const pins = useMemo(() => {
    const m = new Map(active.map(t => [t.id, { chain: t.chain, name: shortName(t.chain, t.name), has: false }]))
    daySessions.forEach(s => { const p = m.get(s.theaterId) || { chain: s.chain, name: branch(s) }; m.set(s.theaterId, { ...p, has: true }) })
    return [...m.entries()].sort((a, b) => CHAIN_ORDER.indexOf(a[1].chain) - CHAIN_ORDER.indexOf(b[1].chain))
  }, [active, daySessions])
  const pinned = st.pinned.filter(id => pins.some(([t]) => t === id))
  const visible = daySessions.filter(s => (!pinned.length || pinned.includes(s.theaterId)) && (after == null || s.st >= after))

  const filmMap = new Map()
  visible.forEach(s => { const f = filmMap.get(s.key) || { key: s.key, title: s.title, list: [] }; f.list.push(s); filmMap.set(s.key, f) })
  const films = [...filmMap.values()].sort((a, b) => b.list.length - a.list.length)

  const cart = [...st.cart].sort((a, b) => a.date.localeCompare(b.date) || a.st - b.st)
  const cartDay = cart.filter(s => s.date === curDay)
  const cartIds = new Set(st.cart.map(c => c.id))
  const relation = s => {
    if (cartIds.has(s.id)) return 'added'
    if (s.left === 0) return 'sold'
    let r = ''
    for (const c of cartDay) {
      if (s.st < endOf(c) && c.st < endOf(s)) return 'clash'
      const gap = s.st >= endOf(c) ? s.st - endOf(c) : c.st - endOf(s)
      if (gap < (c.theaterId === s.theaterId ? 5 : TRAVEL)) r = 'tight'
    }
    return r
  }
  const toggle = s => {
    const r = relation(s)
    if (r === 'clash') return say('담은 회차와 시간이 겹쳐요')
    if (r === 'sold') return say('매진된 회차예요')
    if (r === 'added') { st.removeCart(s.id); cancelRateReminder(s); return say('뺐어요') }
    st.addCart({ ...s, original: st.films[s.key]?.original || '' }); scheduleRateReminder(s)
    say(r === 'tight' ? '담았어요. 이동이 빠듯해요' : '담았어요')
  }

  const pending = cart.filter(s => isOver(s) && !st.rated[s.id])
  const poster = (key, size = 'w342') => { const p = st.films[key]?.poster; return p ? posterUrl(p, size) : null }

  const wins = st.windowsOf(curDay)
  const span = wins.length ? [Math.max(7 * 60, Math.min(...wins.map(w => w[0]))), Math.min(26 * 60, Math.max(...wins.map(w => w[1])))] : [9 * 60, 24 * 60]
  const pos = m => ((m - span[0]) / (span[1] - span[0])) * 100
  const lastEnd = cartDay.length ? Math.max(...cartDay.map(endOf)) : null
  const openFilm = films.find(f => f.key === film)
  const cd = dayOf(curDay)
  const stillLoading = busy?.date === curDay && !visible.length

  /* ── 필름 스트립: 가운데 포스터를 기준으로 기울이고 줄여요 ── */
  const strip = useRef(null)
  const [focus, setFocus] = useState(0)
  const paint = useCallback(() => {
    const el = strip.current; if (!el) return
    const mid = el.scrollLeft + el.clientWidth / 2
    let best = 0, bestD = 1e9
    ;[...el.children].forEach((c, i) => {
      const d = (c.offsetLeft + c.offsetWidth / 2 - mid) / c.offsetWidth
      const a = Math.max(-1.6, Math.min(1.6, d))
      c.style.setProperty('--d', a.toFixed(3))
      c.style.setProperty('--ad', Math.abs(a).toFixed(3))
      if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i }
    })
    setFocus(f => (f === best ? f : best))
  }, [])
  useEffect(() => {
    const el = strip.current; if (!el) return
    let raf = 0
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint) }
    el.addEventListener('scroll', on, { passive: true })
    paint()
    return () => { el.removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [paint, st.mode, st.posterView, films.length])
  useEffect(() => { strip.current?.scrollTo({ left: 0 }) }, [curDay, pinned.join(), after]) // eslint-disable-line react-hooks/exhaustive-deps
  const focusFilm = films[Math.min(focus, films.length - 1)]

  const near = recommending ? active : []

  return (
    <div className="pl">
      <div className="pl-days">
        {dates.map(d => {
          const x = dayOf(d); const n = st.cart.filter(c => c.date === d).length
          return (
            <button key={d} className={`pl-day ${d === curDay ? 'on' : ''} ${x.wknd ? 'wknd' : ''}`} onClick={() => { setDay(d); setAfter(null); setFilm(null) }}>
              <span className="w">{d === today() ? '오늘' : x.w}</span><span className="n">{x.day}</span>
              <span className="dots">{Array.from({ length: Math.min(n, 4) }, (_, i) => <i key={i} />)}</span>
            </button>
          )
        })}
      </div>
      <div className={`pl-progress ${busy?.date === curDay ? 'on' : ''}`}><i style={{ width: busy ? `${Math.max(8, (busy.done / Math.max(1, busy.total)) * 100)}%` : 0 }} /></div>

      {recommending && (
        <section className="pl-reco">
          {st.loc ? <>
            <div className="pl-reco-h"><b>가까운 극장으로 보여드려요</b><button onClick={goTheaters}>직접 고르기</button></div>
            <div className="pl-reco-list">
              {near.map(t => (
                <button key={t.id} className="pl-reco-it" onClick={() => { st.togglePick(t); say(`${shortName(t.chain, t.name)}을 내 극장에 담았어요`) }}>
                  <Th chain={t.chain} name={shortName(t.chain, t.name)} /><small>{fmtKm(km(st.loc, t))}</small><span className="plus">+</span>
                </button>
              ))}
            </div>
            <p className="pl-reco-note">하나를 누르면 내 극장이 되고, 추천은 사라져요.</p>
          </> : <>
            <div className="pl-reco-h"><b>어느 극장에서 볼까요?</b></div>
            <p className="pl-reco-note">위치를 켜면 가까운 극장 5곳을 바로 찾아드려요.</p>
            <div className="pl-reco-acts">
              <button className="mm-btn pri sm" onClick={askLocation} disabled={locBusy}>{locBusy ? '찾는 중…' : '내 위치로 찾기'}</button>
              <button className="mm-btn ghost sm" onClick={goTheaters}>영화관 고르기</button>
            </div>
          </>}
        </section>
      )}

      {!!active.length && <section className="pl-myday">
        <div className="pl-myday-h">
          <b>{cd.day}일 {cd.w}요일</b>
          <span>{cartDay.length ? `${cartDay.length}편 담음` : '아직 담은 영화가 없어요'}</span>
        </div>
        <div className="pl-bar">
          {wins.map(([a, b], i) => { const x = Math.max(a, span[0]), y = Math.min(b, span[1]); return y > x && <span key={i} className="pl-win" style={{ left: `${pos(x)}%`, width: `${pos(y) - pos(x)}%` }} /> })}
          {cartDay.map(s => (
            <span key={s.id} className="pl-blk" style={{ left: `${pos(s.st)}%`, width: `${pos(endOf(s)) - pos(s.st)}%`, '--c': filmColor(s.key), backgroundImage: poster(s.key, 'w185') ? `url(${poster(s.key, 'w185')})` : undefined }} title={s.title} />
          ))}
        </div>
        <div className="pl-ticks"><span>{clock(span[0])}</span><span>{clock(span[1])}</span></div>
        {lastEnd != null && (
          <button className={`pl-next ${after != null ? 'on lamp' : ''}`} onClick={() => setAfter(after != null ? null : lastEnd + TRAVEL)}>
            {after != null ? `${hm(after)} 이후 회차만 보는 중 · 해제` : `${hm(lastEnd)}에 끝나요. 이 다음엔?`}
          </button>
        )}
      </section>}

      {pending.length > 0 && (
        <button className="pl-rate" onClick={() => onRate(pending[0])}>
          {poster(pending[0].key, 'w92') ? <img src={poster(pending[0].key, 'w92')} alt="" /> : <span className="ph" />}
          <span><b>{pending[0].title}</b> 다 봤어요?<br /><small>30초 채점하고 왓챠 별점 복사하기</small></span>
        </button>
      )}

      {!!active.length && <div className="pl-tools">
        <div className="pl-pins">
          <button className={`pl-pin ${!pinned.length ? 'on' : ''}`} onClick={() => st.set({ pinned: [] })}>전체</button>
          {pins.map(([id, t]) => (
            <button key={id} className={`pl-pin ${pinned.includes(id) ? 'on' : ''} ${waiting.includes(id) ? 'wait' : ''} ${!t.has && !waiting.includes(id) ? 'none' : ''}`} onClick={() => st.togglePin(id)}>
              <Th chain={t.chain} name={t.name} />{waiting.includes(id) && <span className="spin" aria-label="불러오는 중" />}
            </button>
          ))}
        </div>
        <div className="pl-side">
          <div className="pl-mode" role="tablist">
            <button role="tab" aria-selected={st.mode === 'film'} onClick={() => st.set({ mode: 'film' })}>포스터</button>
            <button role="tab" aria-selected={st.mode === 'time'} onClick={() => st.set({ mode: 'time' })}>시간</button>
          </div>
          {st.mode === 'film' && (
            <div className="pl-view" aria-label="포스터 보기 방식">
              <button aria-pressed={st.posterView === 'strip'} onClick={() => st.set({ posterView: 'strip' })} title="넘겨보기"><FilmStrip size={18} /></button>
              <button aria-pressed={st.posterView === 'grid'} onClick={() => st.set({ posterView: 'grid' })} title="한눈에"><SquaresFour size={18} /></button>
            </div>
          )}
        </div>
      </div>}

      {!!active.length && stillLoading && (
        <div className={`pl-skel ${st.mode === 'film' ? st.posterView : 'time'}`} aria-label="불러오는 중">
          {Array.from({ length: st.mode === 'time' ? 4 : st.posterView === 'grid' ? 8 : 3 }, (_, i) => <i key={i} />)}
          <p>{busy.done}/{busy.total}곳 불러오는 중이에요</p>
        </div>
      )}
      {!!active.length && !visible.length && !stillLoading && <div className="pl-empty"><b>볼 수 있는 회차가 없어요</b>{after != null ? '이어보기를 해제하거나, ' : ''}극장 고정을 풀거나, 시간 탭에서 이 날 가능 시간을 넓혀 보세요.</div>}

      {st.mode === 'film' && st.posterView === 'strip' && films.length > 0 && <>
        <div className="pl-strip-wrap">
          <div className="pl-sprocket" />
          <div className="pl-strip" ref={strip}>
            {films.map(f => {
              const got = st.cart.some(c => c.key === f.key)
              return (
                <button key={f.key} className={`pl-frame ${got ? 'got' : ''}`} style={{ '--c': filmColor(f.key) }} onClick={() => setFilm(f.key)}>
                  <span className="pl-poster">
                    {poster(f.key) ? <img src={poster(f.key)} alt="" loading="lazy" /> : <span className="pl-ph">{f.title}</span>}
                    {got && <span className="pl-got">담음</span>}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="pl-sprocket" />
        </div>
        {focusFilm && (
          <section className="pl-focus" key={focusFilm.key}>
            <div className="pl-focus-h">
              <h3>{focusFilm.title}</h3>
              <button onClick={() => setFilm(focusFilm.key)}>전체 {focusFilm.list.length}회 ›</button>
            </div>
            <div className="pl-focus-times">
              {focusFilm.list.map(s => {
                const r = relation(s)
                return (
                  <button key={s.id} className={`pl-chip ${r} ${r === 'added' ? 'lamp' : ''}`} onClick={() => toggle(s)}>
                    <b>{hm(s.st)}</b><Th chain={s.chain} name={branch(s)} />
                    <small className={`seat ${seatCls(s)}`}>{[seatText(s), s.fmt].filter(Boolean).join(' · ') || ' '}</small>
                    {r === 'clash' && <em>겹침</em>}{r === 'tight' && <em>빠듯</em>}
                  </button>
                )
              })}
            </div>
          </section>
        )}
      </>}

      {st.mode === 'film' && st.posterView === 'grid' && (
        <div className="pl-grid">
          {films.map((f, i) => {
            const got = st.cart.some(c => c.key === f.key)
            return (
              <motion.button key={f.key} className={`pl-card ${got ? 'got' : ''}`} style={{ '--c': filmColor(f.key) }} onClick={() => setFilm(f.key)}
                initial={reduce ? false : { y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.45, delay: Math.min(i, 12) * 0.03, ease: [0.25, 0, 0, 1] }}>
                <span className="pl-poster">
                  {poster(f.key, 'w185') ? <img src={poster(f.key, 'w185')} alt="" loading="lazy" /> : <span className="pl-ph">{f.title}</span>}
                  {got && <span className="pl-got">담음</span>}
                </span>
                <span className="pl-ct">{f.title}</span>
                <span className="pl-cs">{hm(f.list[0].st)} · {f.list.length}회</span>
              </motion.button>
            )
          })}
        </div>
      )}

      {st.mode === 'time' && (
        <div className="pl-time">
          {PARTS.map(p => {
            const ss = visible.filter(s => s.st >= p.from && s.st < p.to)
            if (!ss.length) return null
            return (
              <section key={p.key} className="pl-part">
                <h3>{p.label}</h3>
                {ss.map(s => {
                  const r = relation(s)
                  return (
                    <button key={s.id} className={`pl-row ${r} ${r === 'added' ? 'lamp' : ''}`} style={{ '--c': filmColor(s.key) }} onClick={() => toggle(s)}>
                      <span className="t">{hm(s.st)}</span>
                      {poster(s.key, 'w92') ? <img src={poster(s.key, 'w92')} alt="" loading="lazy" /> : <span className="ph" />}
                      <span className="nm"><b>{s.title}</b><small><Th chain={s.chain} name={branch(s)} />{r === 'tight' ? ' · 이동 빠듯' : ''}{r === 'clash' ? ' · 겹침' : ''}</small></span>
                      <span className={`seat ${seatCls(s)}`}>{seatText(s)}</span>
                    </button>
                  )
                })}
              </section>
            )
          })}
        </div>
      )}

      {!!active.length && <div className="pl-foot">
        <span>{busy?.date === curDay ? `시간표 불러오는 중 ${busy.done}/${busy.total}`
          : st.source === 'snapshot' ? '극장 서버에 닿지 않아 예시 시간표를 보여줘요'
          : st.dayAt[curDay] ? `${hm(new Date(st.dayAt[curDay].at).getHours() * 60 + new Date(st.dayAt[curDay].at).getMinutes())} 기준 시간표·잔여석` : ''}</span>
        {!busy && <button onClick={() => load(curDay, true)}>다시</button>}
        {!!st.dayErr[curDay]?.length && <span className="pl-err">못 불러온 극장: {st.dayErr[curDay].join(', ')}</span>}
      </div>}

      <AnimatePresence>
        {openFilm && (
          <motion.div className="mm-sheet-bg" onClick={() => setFilm(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.aside className="pl-film" onClick={e => e.stopPropagation()} style={{ '--c': filmColor(openFilm.key) }}
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}>
              <div className="pl-film-h" style={{ backgroundImage: poster(openFilm.key, 'w500') ? `url(${poster(openFilm.key, 'w500')})` : undefined }}>
                <div className="shade" />
                <div className="txt"><h2>{openFilm.title}</h2>
                  <span>{st.films[openFilm.key]?.release ? `${st.films[openFilm.key].release.slice(0, 4)}년 개봉 · ` : ''}{cd.day}일 {openFilm.list.length}회</span></div>
                <button className="x" onClick={() => setFilm(null)} aria-label="닫기">✕</button>
              </div>
              <div className="pl-film-b">
                {PARTS.map(p => {
                  const ss = openFilm.list.filter(s => s.st >= p.from && s.st < p.to)
                  if (!ss.length) return null
                  return (
                    <div key={p.key} className="pl-fpart">
                      <h3>{p.label}</h3>
                      <div className="pl-chips">
                        {ss.map(s => {
                          const r = relation(s)
                          return (
                            <button key={s.id} className={`pl-chip ${r} ${r === 'added' ? 'lamp' : ''}`} onClick={() => toggle(s)}>
                              <b>{hm(s.st)}</b><Th chain={s.chain} name={branch(s)} />
                              <small className={`seat ${seatCls(s)}`}>{[seatText(s), s.fmt].filter(Boolean).join(' · ') || ' '}</small>
                              {r === 'clash' && <em>겹침</em>}{r === 'tight' && <em>빠듯</em>}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
                <button className="pl-hide" onClick={() => { st.toggleHidden(openFilm.key); setFilm(null); say('이 영화는 숨겼어요') }}>이 영화는 안 볼래요</button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
