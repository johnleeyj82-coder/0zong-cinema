import { CHAINS } from './theaters.js'

/** 체인 색 이름표 + 지점 이름 */
export default function Th({ chain, name }) {
  return <span className="th" style={{ '--ch': CHAINS[chain]?.color }}><i>{CHAINS[chain]?.short}</i>{name}</span>
}
