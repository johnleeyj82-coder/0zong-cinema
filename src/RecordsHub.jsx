import { useState, lazy, Suspense } from 'react'
import Records from './rate/Records.jsx'

const Summary = lazy(() => import('./marathon/Summary.jsx'))

/** 기록 탭: 채점 기록과 마라톤 결산을 한곳에 */
export default function RecordsHub({ onRate }) {
  const [view, setView] = useState('films')
  return (
    <div className="hub">
      <header className="pg-head">
        <span className="pg-k">LOG</span>
        <h1>기록</h1>
        <div className="seg hub-seg" role="tablist">
          <button role="tab" aria-selected={view === 'films'} onClick={() => setView('films')}>채점 기록</button>
          <button role="tab" aria-selected={view === 'report'} onClick={() => setView('report')}>마라톤 결산</button>
        </div>
      </header>
      {view === 'films' && <Records />}
      <Suspense fallback={<div className="mm-empty center">불러오는 중...</div>}>
        {view === 'report' && <Summary onRate={onRate} />}
      </Suspense>
    </div>
  )
}
