import { useMarathon, defaultWindows, isFullDay, MAX_DAYS, today } from './store.js'
import { hm, toMin } from './providers.js'
import { dayOf } from './session.js'

const PRESETS = [
  { label: '오전만', w: [[0, 12 * 60]] },
  { label: '오후부터', w: [[12 * 60, 30 * 60]] },
  { label: '저녁부터', w: [[18 * 60, 30 * 60]] },
]
const S0 = 6 * 60, S1 = 26 * 60 // 막대: 오전 6시 ~ 새벽 2시

/** 시간 탭: 며칠 동안, 날마다 언제 볼 수 있는지 */
export default function TimeTab() {
  const st = useMarathon()
  const dates = st.dates()
  const setWin = (d, i, j, v) => { const w = st.windowsOf(d).map(x => [...x]); w[i][j] = toMin(v) + (j === 1 && toMin(v) < w[i][0] ? 1440 : 0); st.setWindows(d, w) }
  const fmtIn = m => hm(m % 1440)
  const pct = m => `${((Math.min(S1, Math.max(S0, m)) - S0) / (S1 - S0)) * 100}%`

  return (
    <div className="tm">
      <header className="pg-head">
        <span className="pg-k">TIME</span>
        <h1>시간</h1>
        <p>오늘부터 며칠, 그리고 날마다 볼 수 있는 시간을 정해요.</p>
      </header>

      <section className="card">
        <h2>기간 <small>오늘부터</small></h2>
        <div className="set-days">
          {Array.from({ length: MAX_DAYS }, (_, i) => i + 1).map(n => (
            <button key={n} aria-pressed={st.days === n} onClick={() => st.set({ days: n })}>{n}<small>일</small></button>
          ))}
        </div>
        <p className="mm-help">극장들은 보통 1주일 치 시간표만 미리 열어요.</p>
      </section>

      {dates.map(d => {
        const x = dayOf(d); const w = st.windowsOf(d)
        const state = isFullDay(w) ? 'all' : !w.length ? 'off' : 'set'
        return (
          <section key={d} className={`card tm-day ${state}`}>
            <div className="tm-day-h">
              <b>{x.day}일 <span className={x.wknd ? 'wknd' : ''}>{d === today() ? '오늘' : `${x.w}요일`}</span></b>
              <div className="seg" role="radiogroup">
                <button role="radio" aria-checked={state === 'all'} onClick={() => st.setWindows(d, defaultWindows())}>종일</button>
                <button role="radio" aria-checked={state === 'set'} onClick={() => state !== 'set' && st.setWindows(d, [[18 * 60, 27 * 60]])}>시간 정하기</button>
                <button role="radio" aria-checked={state === 'off'} onClick={() => st.setWindows(d, [])}>못 가요</button>
              </div>
            </div>
            <div className="tm-bar" aria-hidden>
              {(state === 'all' ? [[S0, S1]] : w).map(([a, b], i) => <i key={i} style={{ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` }} />)}
              <span style={{ left: '0%' }}>6</span><span style={{ left: '30%' }}>12</span><span style={{ left: '60%' }}>18</span><span style={{ left: '90%' }}>24</span>
            </div>
            {state === 'set' && (
              <div className="tm-ranges">
                {w.map(([a, b], i) => (
                  <span key={i} className="mm-range">
                    <input type="time" value={fmtIn(a)} onChange={e => setWin(d, i, 0, e.target.value)} />
                    <span>–</span>
                    <input type="time" value={fmtIn(b)} onChange={e => setWin(d, i, 1, e.target.value)} />
                    {w.length > 1 && <button aria-label="이 시간대 빼기" onClick={() => st.setWindows(d, w.filter((_, k) => k !== i))}>✕</button>}
                  </span>
                ))}
                <button className="chip-btn" onClick={() => st.setWindows(d, [...w, [20 * 60, 27 * 60]])}>+ 시간대</button>
                {PRESETS.map(p => <button key={p.label} className="chip-btn ghost" onClick={() => st.setWindows(d, p.w.map(r => [...r]))}>{p.label}</button>)}
              </div>
            )}
          </section>
        )
      })}
      <p className="mm-help center">오늘은 지금 이후에 시작하는 회차만 보여줘요. 자정 넘는 시간은 끝 시간을 작게 넣으면 다음 날로 계산해요.</p>
    </div>
  )
}
