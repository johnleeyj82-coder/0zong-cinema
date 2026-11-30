import { useEffect, useMemo, useState } from 'react'
import { useMarathon } from './store.js'
import { allTheaters, CHAIN_TABS, REGIONS, CHAINS, shortName } from './theaters.js'
import { ensureLists } from './lists.js'
import { km, fmtKm, locate } from '../geo.js'
import { nearest } from './session.js'
import Th from './Th.jsx'

/** 영화관 탭: 체인 → 지역 → 극장 고르기 */
export default function TheatersTab({ say }) {
  const st = useMarathon()
  const [tab, setTab] = useState('cgv')
  const [region, setRegion] = useState(null)
  const [q, setQ] = useState('')
  const [listState, setListState] = useState('idle') // idle | loading | fail
  const [mega, setMega] = useState({ code: '', name: '' })

  const reload = (force = false) => {
    setListState('loading')
    Promise.resolve(ensureLists(force)).then(r => setListState(r && (!r.cgv || !r.mega) ? 'fail' : 'idle')).catch(() => setListState('fail'))
  }
  useEffect(() => { const t = setTimeout(() => reload(false), 0); return () => clearTimeout(t) }, [])

  const all = useMemo(() => allTheaters(st), [st.cgvList, st.megaList]) // eslint-disable-line react-hooks/exhaustive-deps
  const withDist = useMemo(() => all.map(t => ({ ...t, dist: km(st.loc, t) })), [all, st.loc])
  const pickedIds = new Set(st.picked.map(t => t.id))
  const chains = CHAIN_TABS.find(c => c.key === tab).chains
  const inTab = withDist.filter(t => chains.includes(t.chain))
  const regions = REGIONS.filter(r => inTab.some(t => t.region === r))
  // 지역을 안 골랐으면 내 위치에서 가장 가까운 극장의 지역, 아니면 서울
  const autoRegion = (st.loc && nearest(st, 1)[0]?.region) || '서울'
  const curRegion = regions.includes(region) ? region : regions.includes(autoRegion) ? autoRegion : regions[0]
  const byDist = (a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9) || a.name.localeCompare(b.name, 'ko')
  const rows = q.trim()
    ? withDist.filter(t => (CHAINS[t.chain].label + t.name).replace(/\s/g, '').includes(q.replace(/\s/g, ''))).sort(byDist).slice(0, 60)
    : inTab.filter(t => t.region === curRegion).sort(byDist)
  const listMissing = !q.trim() && ((tab === 'cgv' && !st.cgvList.length) || (tab === 'mega' && !st.megaList.length))

  const toggle = t => {
    const on = pickedIds.has(t.id)
    st.togglePick(t)
    say(on ? `${shortName(t.chain, t.name)} 뺐어요` : `${shortName(t.chain, t.name)} 담았어요`)
  }
  const findMe = async () => { const l = await locate(); if (l) { st.set({ loc: l }); say('내 위치로 거리를 계산했어요') } else say('위치를 가져오지 못했어요') }

  return (
    <div className="th-page">
      <header className="pg-head">
        <span className="pg-k">THEATERS</span>
        <h1>영화관</h1>
        <p>{st.picked.length ? `내 극장 ${st.picked.length}곳의 시간표를 불러와요` : '고른 극장이 없으면 가까운 극장을 추천해요'}
          <button className="pg-loc" onClick={findMe}>{st.loc ? '위치 새로고침' : '내 위치 켜기'}</button></p>
      </header>

      {!!st.picked.length && (
        <div className="th-mine">
          {st.picked.map(t => (
            <button key={t.id} className="th-mine-it" onClick={() => toggle(t)}>
              <Th chain={t.chain} name={shortName(t.chain, t.name)} /><span className="x">✕</span>
            </button>
          ))}
        </div>
      )}

      <div className="th-search">
        <input placeholder="극장 이름으로 찾기 (예: 용산, 코엑스)" value={q} onChange={e => setQ(e.target.value)} />
        {q && <button onClick={() => setQ('')} aria-label="지우기">✕</button>}
      </div>

      {!q.trim() && <>
        <div className="th-chains" role="tablist">
          {CHAIN_TABS.map(c => (
            <button key={c.key} role="tab" aria-selected={tab === c.key} style={{ '--ch': CHAINS[c.chains[0]].color }} onClick={() => { setTab(c.key); setRegion(null) }}>
              <i />{c.label}
            </button>
          ))}
        </div>
        {!!regions.length && (
          <div className="th-regions">
            {regions.map(r => <button key={r} aria-pressed={r === curRegion} onClick={() => setRegion(r)}>{r}<small>{inTab.filter(t => t.region === r && pickedIds.has(t.id)).length || ''}</small></button>)}
          </div>
        )}
      </>}

      {listMissing && (
        <div className="th-state">
          {listState === 'fail' || listState === 'idle'
            ? <><b>{tab === 'cgv' ? 'CGV' : '메가박스'} 지점 목록을 못 받았어요</b><span>극장 서버가 잠시 막혔을 수 있어요.</span><button className="mm-btn sm" onClick={() => reload(true)}>다시 받기</button></>
            : <><span className="spin" /><span>지점 목록을 받는 중이에요</span></>}
        </div>
      )}

      <ul className="th-list">
        {rows.map(t => {
          const on = pickedIds.has(t.id)
          return (
            <li key={t.id}>
              <button className={`th-row ${on ? 'on' : ''}`} onClick={() => toggle(t)} aria-pressed={on}>
                <span className="nm">{q.trim() ? <Th chain={t.chain} name={t.name} /> : t.name}</span>
                {t.dist != null && <small className="dist">{fmtKm(t.dist)}</small>}
                <span className="chk" aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>

      {tab === 'mega' && !q.trim() && (
        <details className="th-manual">
          <summary>목록에 없는 메가박스 지점 번호로 넣기</summary>
          <div className="mm-row">
            <label>지점번호<input inputMode="numeric" placeholder="1372" value={mega.code} onChange={e => setMega({ ...mega, code: e.target.value.trim() })} /></label>
            <label>이름<input placeholder="강남" value={mega.name} onChange={e => setMega({ ...mega, name: e.target.value })} /></label>
            <button className="mm-btn sm" disabled={!mega.code || !mega.name} onClick={() => { toggle({ id: `mega:${mega.code}`, chain: 'mega', code: mega.code, name: mega.name.replace(/^메가박스\s*/, '') }); setMega({ code: '', name: '' }) }}>넣기</button>
          </div>
          <p className="mm-help">메가박스 웹 극장 페이지 주소의 brchNo 값이에요.</p>
        </details>
      )}
    </div>
  )
}
