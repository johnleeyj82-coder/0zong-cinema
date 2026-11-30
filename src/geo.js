/** geo.js: 내 위치와 극장까지 거리 */
import { Capacitor } from '@capacitor/core'

/** 두 좌표 사이 거리(km) */
export function km(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null
  const R = 6371, r = d => d * Math.PI / 180
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
export const fmtKm = d => d == null ? '' : d < 1 ? `${Math.round(d * 10) * 100}m` : d < 10 ? `${d.toFixed(1)}km` : `${Math.round(d)}km`

/** 현재 위치 { lat, lng } 또는 오류 시 null. 대략 위치면 충분해요 */
export async function locate() {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Geolocation } = await import('@capacitor/geolocation')
      let p = await Geolocation.checkPermissions()
      if (p.location !== 'granted' && p.coarseLocation !== 'granted') p = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] })
      if (p.location !== 'granted' && p.coarseLocation !== 'granted') return null
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 })
      return { lat: pos.coords.latitude, lng: pos.coords.longitude, at: Date.now() }
    }
    if (!navigator.geolocation) return null
    return await new Promise(res => navigator.geolocation.getCurrentPosition(
      p => res({ lat: p.coords.latitude, lng: p.coords.longitude, at: Date.now() }), () => res(null),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }))
  } catch { return null }
}
