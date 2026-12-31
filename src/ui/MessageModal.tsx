import { useGardenStore } from '../state/gardenStore'

export default function MessageModal() {
  const activeMessage = useGardenStore((s) => s.activeMessage)
  const closeMessage = useGardenStore((s) => s.closeMessage)

  if (!activeMessage) return null

  const isConstellation = activeMessage.kind === 'constellation'

  return (
    <div
      className="msg-backdrop"
      onClick={closeMessage}
      role="dialog"
      aria-modal="true"
      aria-label={activeMessage.title}
    >
      <div
        className={`msg-card ${isConstellation ? 'msg-card-sky' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {activeMessage.isFirstBloom && (
          <div className="msg-first-bloom-badge">✦ Congratulations on Your First Bloom! ✦</div>
        )}
        <div className="msg-ornament" aria-hidden="true">
          {isConstellation ? '★' : '❀'}
        </div>
        {activeMessage.speciesLabel && (
          <p className="msg-species">{activeMessage.speciesLabel}</p>
        )}
        {activeMessage.subtitle && (
          <p className="msg-subtitle">{activeMessage.subtitle}</p>
        )}
        <h2 className="msg-title">{activeMessage.title}</h2>
        <p className="msg-body">{activeMessage.body}</p>
        {activeMessage.signature && (
          <p className="msg-signature">{activeMessage.signature}</p>
        )}
        <button type="button" className="msg-close-btn msg-close-pink" onClick={closeMessage}>
          Return to the Garden
        </button>
      </div>
    </div>
  )
}
