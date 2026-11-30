/**
 * backup.js: 채점 기록과 마라톤 설정을 파일 하나로 내보내고 되살려요.
 * 앱을 지우고 다시 설치하기 전에 쓰면 돼요.
 */
import { Capacitor } from '@capacitor/core'

const KEYS = ['0zong-films', '0zong-marathon']

export function backupText() {
  const data = {}
  KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) data[k] = v })
  return JSON.stringify({ app: 'CINEDAY', at: new Date().toISOString(), data })
}

/** 파일로 저장(앱: 공유 창 → 드라이브·카톡 등) */
export async function saveBackup() {
  const name = `cineday-backup-${new Date().toISOString().slice(0, 10)}.json`
  const text = backupText()
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const res = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 })
    await Share.share({ title: name, files: [res.uri] })
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click()
}

/**
 * 되살리기. 이 앱의 백업 파일, 또는 예전 앱에서 localStorage를 통째로 뽑은 JSON 둘 다 받아요.
 * 반환: 되살린 항목 수 (0이면 알아볼 수 없는 내용)
 */
export function restoreBackup(text) {
  let j
  try { j = JSON.parse(text) } catch { return 0 }
  const data = j?.data && typeof j.data === 'object' ? j.data : j
  let n = 0
  KEYS.forEach(k => {
    if (data?.[k] == null) return
    const v = typeof data[k] === 'string' ? data[k] : JSON.stringify(data[k])
    try { JSON.parse(v); localStorage.setItem(k, v); n++ } catch { /* 깨진 값은 건너뛰어요 */ }
  })
  return n
}
