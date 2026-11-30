// 전국 극장 카탈로그 만들기 (GitHub Actions에서 실행: 한국 사이트에 직접 접속)
// 출력: tools/catalog.json  [{id, chain, code, name, region, lat, lng, ...}]
import fs from 'node:fs'

const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36'
const sleep = ms => new Promise(r => setTimeout(r, ms))
const log = (...a) => console.log(...a)
async function req(url, opt = {}, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { ...opt, headers: { 'User-Agent': UA, ...(opt.headers || {}) } })
      if (r.ok) return r
      log('HTTP', r.status, url.slice(0, 90))
    } catch (e) { log('ERR', e.message, url.slice(0, 90)) }
    await sleep(800 * (i + 1))
  }
  throw new Error('fail ' + url)
}

// 큰 지역 이름 맞추기
const REGIONS = ['서울', '경기·인천', '강원', '충청', '전라', '경북·대구', '경남·부산', '제주']
function regionOf(text) {
  const t = String(text || '').replace(/\s/g, '')
  if (/서울/.test(t)) return '서울'
  if (/인천|경기/.test(t)) return '경기·인천'
  if (/강원/.test(t)) return '강원'
  if (/대전|세종|충청|충북|충남/.test(t)) return '충청'
  if (/광주|전라|전북|전남/.test(t)) return '전라'
  if (/제주/.test(t)) return '제주'
  if (/대구|경북|경상북/.test(t)) return '경북·대구'
  if (/부산|울산|경남|경상남|경상/.test(t)) return '경남·부산'
  return ''
}

const coords = Object.fromEntries(fs.readFileSync('tools/theaters_coords.csv', 'utf8').split('\n').slice(1).filter(Boolean).map(l => {
  const m = l.match(/^([^,]+),([^,]+),([^,]+),[^,]*,"([^"]*)",([\d.]+),([\d.]+)/)
  return m ? [m[1].replace(/\s/g, ''), { region: m[3], address: m[4], lat: +m[5], lng: +m[6] }] : null
}).filter(Boolean))

const out = []

/* CGV */
try {
  const r = await req('https://cgv.co.kr/api/v1/booking/searchRegnList?coCd=A420', { headers: { Accept: 'application/json', Referer: 'https://cgv.co.kr/' } })
  const j = await r.json()
  log('CGV sample', JSON.stringify(j).slice(0, 600))
  for (const g of j.data || []) for (const s of g.siteList || []) {
    const c = coords[('CGV' + s.siteNm).replace(/\s/g, '')]
    out.push({ chain: 'cgv', code: s.siteNo, name: s.siteNm, group: g.regnGrpNm, region: regionOf(g.regnGrpNm) || regionOf(c?.region), lat: c?.lat, lng: c?.lng, address: c?.address || '', siteKeys: Object.keys(s).join(',') })
  }
  log('CGV count', out.filter(x => x.chain === 'cgv').length, 'groups', [...new Set(out.filter(x => x.chain === 'cgv').map(x => x.group))].join('|'))
} catch (e) { log('CGV list failed', e.message) }

const mega = new Map()
/* 메가박스: 목록 주소 탐색 */
try {
  const r = await req('https://www.megabox.co.kr/theater/list')
  const html = await r.text()
  const i = html.indexOf('theatherList'); const k = html.indexOf('theatherList', i + 20)
  log('MEGA list snip', html.slice(k - 100, k + 1500).replace(/\s+/g, ' '))
  const j2 = html.indexOf('brch-area-cd'); log('MEGA li snip', html.slice(j2 - 200, j2 + 600).replace(/\s+/g, ' '))
  // <li data-brch-no="1372" brch-area-cd="10"> ... 이름 꼴을 넓게 시도
  for (const m of html.matchAll(/<li[^>]*brch-area-cd="(\d+)"[^>]*>([\s\S]{0,400}?)<\/li>/g)) {
    const no = (m[0].match(/brchNo[=:'"\s(]+(\d{4})/) || m[0].match(/data-brch-no="(\d+)"/) || m[0].match(/'(\d{4})'/) || [])[1]
    const nm = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
    if (no && nm && !mega.has(no)) mega.set(no, { code: no, name: nm, areaCd: m[1], areaNm: '' })
  }
  log('MEGA html parsed', mega.size, JSON.stringify([...mega.values()].slice(0, 5)))
} catch (e) { log('MEGA html failed', e.message) }
try {
  const body = JSON.stringify({ masterType: 'brch', detailType: 'area', brchNo: '1372', firstAt: 'N', brchNo1: '1372', crtDe: '20261130', playDe: '20261201' })
  const r = await req('https://www.megabox.co.kr/on/oh/ohc/Brch/schedulePage.do', { method: 'POST', body, headers: { 'Content-Type': 'application/json;charset=UTF-8' } })
  const j = await r.json()
  log('MEGA schedulePage keys', Object.keys(j).join(','), JSON.stringify(j.megaMap ? Object.keys(j.megaMap) : '').slice(0, 300))
  for (const k of Object.keys(j.megaMap || j)) { const v = (j.megaMap || j)[k]; if (Array.isArray(v) && v.length) log('MEGA arr', k, v.length, JSON.stringify(v[0]).slice(0, 300)) }
} catch (e) { log('MEGA schedulePage failed', e.message) }

/* 메가박스 */
for (const area of ['10', '30', '35', '45', '55', '65', '70', '80']) {
  try {
    const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '')
    const body = new URLSearchParams({ playDe: d, sellChnlCd: 'ONLINE', brchNoListCnt: '1', areaCd1: area, spclbYn1: 'N', theabKindCd1: '', brchNo1: '' })
    const r = await req('https://www.megabox.co.kr/on/oh/ohb/SimpleBooking/selectBokdList.do', { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' } })
    const j = await r.json()
    const list = j.areaBrchList || []
    if (area === '10') log('MEGA sample', Object.keys(j).join(','), JSON.stringify(list.slice(0, 2)))
    list.forEach(b => { if (b.brchNo && !mega.has(b.brchNo)) mega.set(b.brchNo, { code: b.brchNo, name: (b.brchNm || '').replace(/&amp;/g, '&'), areaCd: b.areaCd, areaNm: b.areaCdNm || b.areaNm || '' }) })
    log('MEGA area', area, list.length)
  } catch (e) { log('MEGA area failed', area, e.message) }
  await sleep(300)
}
log('MEGA total', mega.size)
for (const b of mega.values()) {
  let lat, lng, address = ''
  try {
    const r = await req('https://www.megabox.co.kr/on/oh/ohc/Brch/infoPage.do', { method: 'POST', body: new URLSearchParams({ brchNo: b.code }), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 2)
    const html = await r.text()
    const la = html.match(/(?:lat=|mapLat\s*[:=]\s*["']?)(-?\d+\.\d+)/i), ln = html.match(/(?:lng=|mapLng\s*[:=]\s*["']?)(-?\d+\.\d+)/i)
    lat = la ? +la[1] : undefined; lng = ln ? +ln[1] : undefined
    const ad = html.match(/도로명주소\s*:\s*<\/span>([^<]*)</) || html.match(/도로명주소<\/dt>\s*<dd>([^<]+)</)
    address = ad ? ad[1].trim() : ''
  } catch { /* 좌표 없이 */ }
  const c = coords[('메가박스' + b.name).replace(/\s/g, '')]
  out.push({ chain: 'mega', code: b.code, name: b.name, group: b.areaNm, region: regionOf(address) || regionOf(c?.region) || regionOf(b.areaNm), lat: lat ?? c?.lat, lng: lng ?? c?.lng, address: address || c?.address || '' })
  await sleep(250)
}

/* 롯데시네마 */
const lotteForm = o => { const f = new FormData(); f.append('paramList', JSON.stringify({ channelType: 'HO', osType: 'W', osVersion: UA, ...o })); return f }
try {
  const r = await req('https://www.lottecinema.co.kr/LCWS/Ticketing/TicketingData.aspx', { method: 'POST', body: lotteForm({ MethodName: 'GetTicketingPageTOBE', memberOnNo: '0' }) })
  const j = await r.json()
  const items = j.Cinemas?.Cinemas?.Items || []
  log('LOTTE sample', JSON.stringify(items[0]).slice(0, 700))
  const seen = new Set()
  for (const c of items) {
    if (!c.CinemaID || seen.has(String(c.CinemaID))) continue
    seen.add(String(c.CinemaID))
    const LR = { '0001': '서울', '0002': '경기·인천', '0003': '충청', '0004': '전라', '0005': '경북·대구', '0006': '강원', '0007': '제주', '0101': '경남·부산' }
    out.push({ chain: 'lotte', code: `${c.DivisionCode}|${c.DetailDivisionCode}|${c.CinemaID}`, name: c.CinemaNameKR, group: c.DetailDivisionCode, region: c.DivisionCode === 1 ? (LR[c.DetailDivisionCode] || '') : '', lat: +c.Latitude || undefined, lng: +c.Longitude || undefined, address: c.CinemaAddrSummary || '', div: c.DivisionCode })
  }
  log('LOTTE details', JSON.stringify([...new Set(items.map(c => c.DivisionCode + '/' + c.DetailDivisionCode))]), 'sample names per detail', JSON.stringify(Object.fromEntries([...new Set(items.map(c => c.DetailDivisionCode))].map(d => [d, items.filter(c => c.DetailDivisionCode === d).slice(0, 4).map(c => c.DivisionCode + c.CinemaNameKR)]))))
  log('LOTTE count', seen.size, 'divs', [...new Set(items.map(c => c.DivisionCode + ':' + (c.DivisionNameKR || '')))].join('|'))
  // 영화 코드 없이 극장 하나의 회차 전체가 오는지 확인
  const one = out.find(x => x.chain === 'lotte')
  const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)
  const r2 = await req('https://www.lottecinema.co.kr/LCWS/Ticketing/TicketingData.aspx', { method: 'POST', body: lotteForm({ MethodName: 'GetPlaySequence', playDate: d, cinemaID: one.code, representationMovieCode: '' }) })
  const j2 = await r2.json()
  log('LOTTE playseq (no movie code)', one.name, (j2.PlaySeqs?.Items || []).length, JSON.stringify((j2.PlaySeqs?.Items || [])[0] || j2).slice(0, 800))
} catch (e) { log('LOTTE failed', e.message) }

/* 디트릭스 (독립·예술) + 씨네Q */
for (const c of JSON.parse(fs.readFileSync('tools/dtryx_cinemas.json', 'utf8'))) {
  out.push({ chain: 'dtryx', brand: c.brand, code: c.code, name: c.name, region: regionOf(c.address) || regionOf(c.region), address: c.address })
}
for (const c of [{ code: '1001', name: '씨네Q 신도림', address: '서울특별시 구로구 경인로 662' }]) out.push({ chain: 'cineq', ...c, region: '서울' })

/* 좌표 없는 곳: OpenStreetMap에서 주소·이름으로 찾기 */
const brand = { cgv: 'CGV', mega: '메가박스', lotte: '롯데시네마', dtryx: '', cineq: '' }
for (const t of out.filter(x => x.lat == null)) {
  for (const q of [t.address, `${brand[t.chain]} ${t.name}`.trim()].filter(Boolean)) {
    try {
      const r = await req(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=kr&limit=1&q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': 'cineday-catalog/1.0 (personal app)' } }, 1)
      const j = await r.json()
      if (j[0]) { t.lat = +(+j[0].lat).toFixed(6); t.lng = +(+j[0].lon).toFixed(6); if (!t.region) t.region = regionOf(j[0].display_name); break }
    } catch { /* 넘어가요 */ }
    await sleep(1100)
  }
  await sleep(200)
}

const final = out.filter(t => t.code && t.name).map(t => ({ ...t, id: `${t.chain}:${t.chain === 'lotte' ? t.code.split('|')[2] : t.code}`, siteKeys: undefined }))
log('SUMMARY', JSON.stringify(Object.fromEntries(['cgv', 'mega', 'lotte', 'dtryx', 'cineq'].map(c => [c, { n: final.filter(x => x.chain === c).length, coords: final.filter(x => x.chain === c && x.lat).length, noRegion: final.filter(x => x.chain === c && !x.region).map(x => x.name).slice(0, 8) }]))))
fs.writeFileSync('tools/catalog.json', JSON.stringify(final))
log('REGIONS', REGIONS.join(','))
