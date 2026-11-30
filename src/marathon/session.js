/** session.js: 회차 시간 계산과 극장 목록 */
import { allTheaters, shortName } from './theaters.js'
import { km } from '../geo.js'

export const endOf = s => s.en ?? s.st + 130
export const nowMin = () => { const n = new Date(); return { date: `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`, m: n.getHours() * 60 + n.getMinutes() } }
export const isOver = s => { const { date, m } = nowMin(); return s.date < date || (s.date === date && endOf(s) <= m) }
/** 이미 시작한 회차 */
export const isStarted = s => { const { date, m } = nowMin(); return s.date < date || (s.date === date && s.st <= m) }

/** 가까운 극장 n곳 (위치를 모르면 빈 목록) */
export function nearest(st, n = 5) {
  if (!st.loc) return []
  return allTheaters(st).filter(t => t.lat != null)
    .map(t => ({ ...t, dist: km(st.loc, t) }))
    .sort((a, b) => a.dist - b.dist).slice(0, n)
}

/**
 * 지금 시간표를 불러올 극장들.
 * 고른 극장이 없으면 가까운 극장 5곳을 추천으로 써요(고르는 순간 추천은 사라져요).
 */
export function theaterList(st) {
  const list = st.picked.length ? st.picked : nearest(st)
  return list.map(t => ({ ...t, area: shortName(t.chain, t.name) }))
}
export const isRecommending = st => !st.picked.length

/** 극장 선택을 한 줄로: 바뀌었는지 비교할 때 써요 */
export const pickSig = st => (st.picked.length ? st.picked : nearest(st)).map(t => t.id).join(',')

export const TRAVEL = 25
const WD = ['일', '월', '화', '수', '목', '금', '토']
export const dayOf = d => { const x = new Date(d + 'T00:00:00'); return { day: x.getDate(), w: WD[x.getDay()], wknd: x.getDay() === 0 || x.getDay() === 6 } }
export const branch = s => s.area || shortName(s.chain, s.theater)
