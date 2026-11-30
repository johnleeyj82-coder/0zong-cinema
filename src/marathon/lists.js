/** lists.js: CGV·메가박스 전체 지점 목록을 받아 저장해요 (일주일마다 새로) */
import { useMarathon } from './store.js'
import { cgvSites, megaSites } from './providers.js'

let running = null
export function ensureLists(force = false) {
  const s = useMarathon.getState()
  const fresh = Date.now() - (s.listsAt || 0) < 7 * 864e5 && s.cgvList.length && s.megaList.length
  if ((fresh && !force) || running) return running
  running = (async () => {
    const [c, m] = await Promise.allSettled([cgvSites(), megaSites()])
    const patch = {}
    if (c.status === 'fulfilled' && c.value.length) patch.cgvList = c.value.flatMap(r => r.sites.map(x => ({ ...x, group: r.region })))
    if (m.status === 'fulfilled' && m.value.length) patch.megaList = m.value
    if (patch.cgvList && patch.megaList) patch.listsAt = Date.now()
    useMarathon.getState().set(patch)
    return { cgv: c.status === 'fulfilled', mega: m.status === 'fulfilled' }
  })().finally(() => { running = null })
  return running
}
