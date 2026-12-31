import { useEffect, useState } from 'react'
import { touchInput } from '../scene/uniforms'
import { useGardenStore } from '../state/gardenStore'

const DIRECTIONS = [
  { id: 'up', label: 'Walk forward', rot: 0 },
  { id: 'left', label: 'Turn left', rot: -90 },
  { id: 'right', label: 'Turn right', rot: 90 },
  { id: 'down', label: 'Walk backward', rot: 180 },
] as const

type DirId = (typeof DIRECTIONS)[number]['id']

export default function MobileDPad() {
  const isTouch = useGardenStore((s) => s.isTouch)
  const mode = useGardenStore((s) => s.mode)
  const activeMessage = useGardenStore((s) => s.activeMessage)
  const [held, setHeld] = useState<Partial<Record<DirId, boolean>>>({})

  useEffect(() => {
    touchInput.move = (held.up ? 1 : 0) - (held.down ? 1 : 0)
    touchInput.turn = (held.right ? 1 : 0) - (held.left ? 1 : 0)
  }, [held])

  useEffect(() => {
    const reset = () => setHeld({})
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('blur', reset)
      touchInput.move = 0
      touchInput.turn = 0
    }
  }, [])

  if (!isTouch || mode !== 'walk' || activeMessage) return null

  const press = (id: DirId) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* ignore if capture unsupported */
    }
    navigator.vibrate?.(8)
    setHeld((h) => ({ ...h, [id]: true }))
  }

  const release = (id: DirId) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    setHeld((h) => ({ ...h, [id]: false }))
  }

  return (
    <div className="dpad" onContextMenu={(e) => e.preventDefault()}>
      {DIRECTIONS.map((d) => (
        <button
          key={d.id}
          type="button"
          className={`dpad-btn dpad-${d.id} ${held[d.id] ? 'held' : ''}`}
          aria-label={d.label}
          onPointerDown={press(d.id)}
          onPointerUp={release(d.id)}
          onPointerCancel={release(d.id)}
          onLostPointerCapture={release(d.id)}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            style={{ transform: `rotate(${d.rot}deg)` }}
            aria-hidden="true"
          >
            <path d="M12 6l7 9H5z" fill="currentColor" />
          </svg>
        </button>
      ))}
    </div>
  )
}
