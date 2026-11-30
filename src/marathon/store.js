/**
 * store.js: 마라톤 상태 (zustand, 기기 안에 저장)
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { ymd } from './providers.js'

export const today = () => ymd(new Date(), '-')
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return ymd(x, '-') }

/** 기본 가능 시간: 종일(첫 회부터 다음 날 새벽 막차까지). 분 단위 [from, to] */
export const FULL_DAY = [0, 30 * 60]
export const isFullDay = w => w.length === 1 && w[0][0] === FULL_DAY[0] && w[0][1] === FULL_DAY[1]
export const defaultWindows = () => [[...FULL_DAY]]
export const MAX_DAYS = 7

export const useMarathon = create(persist((set, get) => ({
  /* 설정 */
  days: 3,                   // 오늘부터 며칠 (1~7)
  windows: {},               // { 'YYYY-MM-DD': [[from,to], ...] }
  picked: [],                // 고른 극장 {id, chain, code, name, brand?, lat?, lng?}. 처음엔 비어 있어요
  cgvList: [],               // CGV 지점 목록(앱에서 받아 저장) [{code,name,group}]
  megaList: [],              // 메가박스 지점 목록(앱에서 받아 저장)
  listsAt: 0,                // 위 두 목록을 받은 때
  loc: null,                 // 내 위치 { lat, lng, at }
  tmdbKey: '',
  onlyRecent: false,         // 최근 2주 안 개봉작만
  pinned: [],                // 고정한 극장 theaterId (비어 있으면 전체)
  mode: 'film',              // film | time
  posterView: 'strip',       // strip(넘겨보기) | grid(한눈에)

  /* 데이터 */
  sessions: [],
  source: 'none',            // live | snapshot | none
  dayAt: {},                 // 'YYYY-MM-DD' → { at, sig } 마지막으로 불러온 때
  loadingIds: {},            // 'date|theaterId' → true 불러오는 중
  dayErr: {},                // 'YYYY-MM-DD' → 못 불러온 극장 이름들
  films: {},                 // key → { title, poster, release, tmdbId }
  hidden: [],                // 안 볼 영화 key

  /* 장바구니와 채점 */
  cart: [],                  // 세션 객체
  rated: {},                 // sessionId → { recordId, total, star }

  set: patch => set(patch),
  dates: () => { const n = Math.max(1, Math.min(MAX_DAYS, get().days || 3)); const t = today(); return Array.from({ length: n }, (_, i) => addDays(t, i)) },
  /** 하루치 불러온 결과 합치기: 성공한 극장만 바꾸고, 실패한 극장은 예전 회차를 둬요 */
  mergeDay: (date, ok, failed, sig) => set(s => {
    const t = today()
    const keep = s.sessions.filter(x => x.date >= t && !x.theaterId.startsWith('snap:') && !(x.date === date && ok.has(x.theaterId)))
    return {
      sessions: [...keep, ...[...ok.values()].flat()], source: 'live',
      dayAt: { ...s.dayAt, [date]: { at: Date.now(), sig } }, dayErr: { ...s.dayErr, [date]: failed },
    }
  }),
  /** 극장 하나 결과를 바로 넣어요(다 끝날 때까지 기다리지 않게) */
  mergeTheater: (date, id, list) => set(s => ({
    sessions: [...s.sessions.filter(x => !(x.date === date && x.theaterId === id) && !x.theaterId.startsWith('snap:') && x.date >= today()), ...list],
    source: 'live',
  })),
  togglePick: t => set(s => ({
    picked: s.picked.some(x => x.id === t.id) ? s.picked.filter(x => x.id !== t.id)
      : [...s.picked, { id: t.id, chain: t.chain, code: t.code, name: t.name, brand: t.brand, lat: t.lat, lng: t.lng, region: t.region }],
  })),
  windowsOf: d => get().windows[d] || defaultWindows(d),
  setWindows: (d, w) => set(s => ({ windows: { ...s.windows, [d]: w } })),
  togglePin: id => set(s => ({ pinned: s.pinned.includes(id) ? s.pinned.filter(x => x !== id) : [...s.pinned, id] })),
  toggleHidden: key => set(s => ({ hidden: s.hidden.includes(key) ? s.hidden.filter(k => k !== key) : [...s.hidden, key] })),
  addCart: sess => set(s => ({ cart: s.cart.some(c => c.id === sess.id) ? s.cart : [...s.cart, sess] })),
  removeCart: id => set(s => ({ cart: s.cart.filter(c => c.id !== id) })),
  clearCart: () => set({ cart: [] }),
  markRated: (id, info) => set(s => ({ rated: { ...s.rated, [id]: info } })),
}), {
  name: '0zong-marathon', version: 3,
  partialize: ({ dayAt, loadingIds, ...rest }) => rest, // eslint-disable-line no-unused-vars
  migrate: (old, v) => {
    // v3: 극장 고르는 방식이 바뀌어서 극장 선택은 비우고 시작해요 (장바구니·기록은 그대로)
    const { start, dtryx, fetchedAt, fetchErrors, cineq, cgvPicked, cgvCodes, mega, cineqOn, indie, ...rest } = old || {} // eslint-disable-line no-unused-vars
    if (v < 2) Object.assign(rest, { days: 3, windows: {} })
    return { ...rest, picked: [], pinned: [], sessions: [], source: 'none' }
  },
}))
