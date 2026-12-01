import { useEffect, useState } from 'react'
import type { AdminPopup } from './popupData'

export function usePopupTime(popups: AdminPopup[] | AdminPopup | null) {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const rows = Array.isArray(popups) ? popups : popups ? [popups] : []
    const next = rows.reduce((nearest, row) => {
      const start = Date.parse(row.start_at)
      const end = Date.parse(row.end_at)
      if (start > now) nearest = Math.min(nearest, start)
      if (end > now) nearest = Math.min(nearest, end)
      return nearest
    }, Infinity)
    if (!Number.isFinite(next)) return

    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(0, next - Date.now()), 2_147_483_647),
    )
    return () => window.clearTimeout(timer)
  }, [now, popups])

  return now
}
