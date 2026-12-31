import { useGardenStore } from '../state/gardenStore'

export default function FirstBloomModal() {
  const open = useGardenStore((s) => s.firstBloomCelebrateOpen)
  const dismiss = useGardenStore((s) => s.dismissFirstBloom)

  if (!open) return null

  return (
    <div
      className="msg-backdrop"
      onClick={dismiss}
      role="dialog"
      aria-modal="true"
      aria-label="Congratulations on your first bloom"
    >
      <div className="msg-card msg-card-celebrate" onClick={(e) => e.stopPropagation()}>
        <div className="msg-ornament msg-ornament-rose" aria-hidden="true">
          ❀
        </div>
        <p className="msg-species">✦ First Bloom Milestone ✦</p>
        <h2 className="msg-title">Congratulations on Your First Bloom</h2>
        <p className="msg-subtitle">The garden wakes gently beneath your touch</p>
        <p className="msg-body">
          A single blossom unfurled into the moonlight, and your bloom count has begun. Wander across the heart-shaped meadow of roses and tulips to bloom more flowers and uncover hidden keepsake notes under the stars.
        </p>
        <p className="msg-signature">With warmth, under the night sky</p>
        <button type="button" className="msg-close-btn msg-close-pink" onClick={dismiss}>
          Keep Exploring
        </button>
      </div>
    </div>
  )
}
