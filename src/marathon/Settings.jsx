import { useState } from 'react'
import { useMarathon } from './store.js'
import { saveBackup, restoreBackup } from '../backup.js'
import { APP_VERSION, openUpdater } from '../update.js'

/** 톱니바퀴: 앱 전체 설정 (극장·시간은 각자 탭에서) */
export default function Settings() {
  const st = useMarathon()
  const [paste, setPaste] = useState(null)
  const [restoreMsg, setRestoreMsg] = useState('')
  const doRestore = text => {
    const n = restoreBackup(text)
    if (!n) return setRestoreMsg('알아볼 수 없는 내용이에요. CINEDAY 백업 파일인지 확인해 주세요.')
    setRestoreMsg('불러왔어요. 잠시 뒤 앱을 다시 열어요.')
    setTimeout(() => location.reload(), 700)
  }

  return (
    <div className="set">
      <section className="card">
        <h2>보기</h2>
        <label className="set-switch">
          <span><b>최근 2주 개봉작만</b><small>재개봉·오래된 영화는 숨겨요</small></span>
          <input type="checkbox" checked={st.onlyRecent} onChange={e => st.set({ onlyRecent: e.target.checked })} />
        </label>
        <div className="mm-row">
          <button className="mm-btn ghost sm" disabled={!st.hidden.length} onClick={() => st.set({ hidden: [] })}>숨긴 영화 다시 보기 {st.hidden.length ? `(${st.hidden.length})` : ''}</button>
          <button className="mm-btn ghost sm" onClick={() => st.set({ films: {} })}>포스터 정보 새로 받기</button>
          {st.loc && <button className="mm-btn ghost sm" onClick={() => st.set({ loc: null })}>저장된 위치 지우기</button>}
        </div>
      </section>

      <section className="card">
        <h2>TMDB 키</h2>
        <p className="mm-help" style={{ marginTop: 0 }}>포스터와 개봉일을 불러올 때 써요. 비워 두면 빌드할 때 넣은 키를 써요.</p>
        <input className="mm-wide set-input" type="password" placeholder="TMDB API 키" value={st.tmdbKey} onChange={e => st.set({ tmdbKey: e.target.value.trim(), films: {} })} />
      </section>

      <section className="card">
        <h2>백업</h2>
        <p className="mm-help" style={{ marginTop: 0 }}>채점 기록과 마라톤 설정을 파일 하나로 저장해요. 앱을 지우기 전에 저장해 두고, 다시 설치한 뒤 불러오면 그대로 돌아와요.</p>
        <div className="mm-row">
          <button className="mm-btn sm" onClick={() => saveBackup().catch(() => {})}>백업 파일 저장</button>
          <label className="mm-btn ghost sm">파일에서 불러오기
            <input type="file" accept="application/json,.json,.txt" hidden onChange={async e => {
              const f = e.target.files?.[0]; e.target.value = ''
              if (f) doRestore(await f.text())
            }} />
          </label>
          <button className="mm-btn ghost sm" onClick={() => setPaste(p => p == null ? '' : null)}>붙여넣어 불러오기</button>
        </div>
        {paste != null && <>
          <textarea className="mm-wide set-paste" rows="4" placeholder="백업 내용을 붙여넣어 주세요" value={paste} onChange={e => setPaste(e.target.value)} />
          <button className="mm-btn pri sm" disabled={!paste.trim()} onClick={() => doRestore(paste)}>불러오기</button>
        </>}
        {restoreMsg && <p className="mm-help">{restoreMsg}</p>}
      </section>

      <section className="card set-about">
        <div><b>CINEDAY</b><span>{APP_VERSION ? `v${APP_VERSION}` : '개발 빌드'}</span></div>
        <button className="mm-btn ghost sm" onClick={() => openUpdater()}>업데이트 확인</button>
      </section>
      <p className="mm-help small center">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </div>
  )
}
