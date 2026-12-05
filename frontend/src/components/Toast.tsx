import { useEffect, useState } from 'react'
import { Info } from 'lucide-react'

// A message that fades after a few seconds, for screens without the canvas notice
export function Toast({ notice }: { notice: { text: string; id: number } | null }) {
  const fresh = (n: typeof notice) => n !== null && Date.now() - n.id < 1500 // not one shown on another screen earlier
  const [shown, setShown] = useState(fresh(notice) ? notice : null)
  useEffect(() => {
    if (!notice || !fresh(notice)) { setShown(null); return }
    setShown(notice)
    const timer = setTimeout(() => setShown(null), notice.text.length > 90 ? 7000 : 4000)
    return () => clearTimeout(timer)
  }, [notice])
  if (!shown) return null
  return (
    <div className="toast" role="status" key={shown.id}>
      <Info size={18} aria-hidden="true" /><span>{shown.text}</span>
    </div>
  )
}
