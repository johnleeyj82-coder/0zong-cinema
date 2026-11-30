/**
 * update.js: GitHub 릴리스로 새 버전이 있는지 확인하고, Obtainium(없으면 릴리스 페이지)을 열어요.
 * 버전과 저장소 이름은 CI가 빌드할 때 넣어줘요(VITE_APP_VERSION, VITE_REPO). 로컬 빌드엔 없어서 확인을 건너뛰어요.
 */
import { Capacitor } from '@capacitor/core'
import { AppLauncher } from '@capacitor/app-launcher'

export const APP_VERSION = import.meta.env.VITE_APP_VERSION || ''
export const REPO = import.meta.env.VITE_REPO || 'johnleeyj82-coder/0zong-cinema'
export const RELEASES_URL = `https://github.com/${REPO}/releases/latest`
const OBTAINIUM = ['dev.imranr.obtainium', 'dev.imranr.obtainium.fdroid']

/** '0.1.12' 끼리 비교: a가 더 크면 양수 */
export function cmpVersion(a, b) {
  const pa = String(a).replace(/^v/, '').split(/[.-]/).map(n => parseInt(n, 10) || 0)
  const pb = String(b).replace(/^v/, '').split(/[.-]/).map(n => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d
  }
  return 0
}

/** 최신 릴리스 확인. 새 버전이 있으면 { version, url }, 없거나 실패하면 null (조용히) */
export async function checkUpdate() {
  if (!APP_VERSION) return null
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' }, signal: ctrl.signal, cache: 'no-store',
    })
    clearTimeout(t)
    if (!r.ok) return null // 403(호출 제한), 404 등은 넘어가요
    const j = await r.json()
    const v = String(j.tag_name || '').replace(/^v/, '')
    if (!/^\d+\.\d+\.\d+$/.test(v) || cmpVersion(v, APP_VERSION) <= 0) return null
    return { version: v, url: j.html_url || RELEASES_URL }
  } catch {
    return null
  }
}

/** Obtainium을 열고, 없으면 릴리스 페이지를 열어요 */
export async function openUpdater(url = RELEASES_URL) {
  if (Capacitor.isNativePlatform()) {
    for (const pkg of OBTAINIUM) {
      try {
        const { value } = await AppLauncher.canOpenUrl({ url: pkg })
        if (value) { await AppLauncher.openUrl({ url: pkg }); return }
      } catch { /* 다음 방법으로 */ }
    }
    try { await AppLauncher.openUrl({ url }); return } catch { /* 아래로 */ }
  }
  window.open(url, '_blank')
}
