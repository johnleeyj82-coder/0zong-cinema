/**
 * theaters.js: 전국 극장 카탈로그와 체인 표시
 * - 롯데시네마·독립영화관·씨네Q: 앱에 넣어 둔 목록(catalog.json, 좌표 포함)
 * - CGV·메가박스: 앱에서 극장 서버로 목록을 받아 저장해요(해외 서버에선 막혀서 미리 못 만들어요)
 *   좌표는 coords.json(이름 → 위도·경도)에서 찾아 붙여요
 */
import CATALOG from './catalog.json'
import COORDS from './coords.json'

export const CHAINS = {
  cgv: { label: 'CGV', short: 'CGV', color: '#e5483d' },
  mega: { label: '메가박스', short: '메가', color: '#9b7bea' },
  lotte: { label: '롯데시네마', short: '롯데', color: '#ff8a3d' },
  dtryx: { label: '독립·예술', short: '독립', color: '#7fc8a9' },
  cineq: { label: '씨네Q', short: '씨네Q', color: '#4fb3d9' },
}
export const CHAIN_ORDER = ['cgv', 'mega', 'lotte', 'dtryx', 'cineq']
/** 영화관 탭의 큰 분류: 씨네Q는 독립·기타에 같이 보여줘요 */
export const CHAIN_TABS = [
  { key: 'cgv', label: 'CGV', chains: ['cgv'] },
  { key: 'mega', label: '메가박스', chains: ['mega'] },
  { key: 'lotte', label: '롯데시네마', chains: ['lotte'] },
  { key: 'indie', label: '독립·예술', chains: ['dtryx', 'cineq'] },
]
export const REGIONS = ['서울', '경기·인천', '강원', '충청', '전라', '경북·대구', '경남·부산', '제주']

const SOUTH = /부산|해운대|서면|센텀|울산|창원|김해|양산|진주|거제|통영|마산|사상|덕천|정관|부산대|경남|사하|동래|광복|남포|하단|장유|진해|밀양|사천|명지|오시리아|기장|삼산|대연|아시아드|연산|화명|북항/
export function regionOf(text, name = '') {
  const t = String(text || '').replace(/\s/g, '')
  if (/서울/.test(t)) return '서울'
  if (/인천|경기/.test(t)) return '경기·인천'
  if (/강원/.test(t)) return '강원'
  if (/대전|세종|충청|충북|충남/.test(t)) return '충청'
  if (/광주|전라|전북|전남/.test(t)) return '전라'
  if (/제주/.test(t)) return '제주'
  if (/부산|울산|경남|경상남/.test(t)) return '경남·부산'
  if (/대구|경북|경상북/.test(t)) return SOUTH.test(name) ? '경남·부산' : '경북·대구'
  if (/경상/.test(t)) return SOUTH.test(name) ? '경남·부산' : '경북·대구'
  return ''
}
const coordOf = (brand, name) => {
  const c = COORDS[(brand + name).replace(/\s/g, '')]
  return c ? { lat: c[0], lng: c[1], csvRegion: c[2] } : {}
}

/** 모든 극장: 정적 카탈로그 + 받아둔 CGV·메가박스 목록 */
export function allTheaters(st) {
  const cgv = (st.cgvList || []).map(s => {
    const c = coordOf('CGV', s.name)
    return { id: `cgv:${s.code}`, chain: 'cgv', code: s.code, name: s.name, region: regionOf(s.group, s.name) || regionOf(c.csvRegion, s.name), lat: c.lat, lng: c.lng }
  })
  const mega = (st.megaList || []).map(s => {
    const c = coordOf('메가박스', s.name)
    return { id: `mega:${s.code}`, chain: 'mega', code: s.code, name: s.name, region: regionOf(c.csvRegion, s.name) || regionOf(s.group, s.name), lat: c.lat, lng: c.lng }
  })
  return [...cgv, ...mega, ...CATALOG]
}

export const fullName = t => t.chain === 'cgv' ? (t.name.startsWith('씨네드쉐프') ? t.name : `CGV ${t.name}`)
  : t.chain === 'mega' ? `메가박스 ${t.name}` : t.chain === 'lotte' ? `롯데시네마 ${t.name}` : t.name
/** 화면에 쓸 짧은 지점 이름 */
export const shortName = (chain, name) => String(name).replace(/^(CGV|메가박스|롯데시네마|씨네Q)\s*/, '').replace('아이파크몰', '').replace('타임스퀘어', '').replace('월드컵경기장', '').trim() || name

export const BOOKING_URL = {
  cgv: () => 'https://cgv.co.kr/cnm/movieBook/cinema',
  mega: t => `https://www.megabox.co.kr/theater/time?brchNo=${t.code}`,
  lotte: () => 'https://www.lottecinema.co.kr/NLCHS/Ticketing',
  cineq: t => `https://www.cineq.co.kr/Theater/Movie?TheaterCode=${t.code}`,
  dtryx: t => `https://www.dtryx.com/cinema/main.do?${t.code === '000072' ? 'cgid=FE8EF4D2-F22D-4802-A39A-D58F23A29C1E&' : ''}BrandCd=${t.brand}&CinemaCd=${t.code}`,
}
