import { useEffect } from 'react'
import { gardenAudio } from '../audio/GardenAudio'
import { cameraActions } from '../scene/uniforms'
import { useGardenStore, type QualityTier } from '../state/gardenStore'
import MobileDPad from './MobileDPad'

const QUALITY_ORDER: QualityTier[] = ['high', 'medium', 'low']

export default function Hud() {
  const mode = useGardenStore((s) => s.mode)
  const quality = useGardenStore((s) => s.quality)
  const isTouch = useGardenStore((s) => s.isTouch)
  const audioEnabled = useGardenStore((s) => s.audioEnabled)
  const nearBench = useGardenStore((s) => s.nearBench)
  const nearUnbloomedIndex = useGardenStore((s) => s.nearUnbloomedIndex)
  const nearUnbloomedName = useGardenStore((s) => s.nearUnbloomedName)
  const hoverTarget = useGardenStore((s) => s.hoverTarget)
  const bloomCount = useGardenStore((s) => s.bloomCount)
  const discoveredIds = useGardenStore((s) => s.discoveredIds)
  const totalKeepsakes = useGardenStore((s) => s.totalKeepsakes)
  const constellationRevealed = useGardenStore((s) => s.constellationRevealed)
  const showControlsHint = useGardenStore((s) => s.showControlsHint)
  const activeMessage = useGardenStore((s) => s.activeMessage)
  const firstBloomCelebrateOpen = useGardenStore((s) => s.firstBloomCelebrateOpen)
  const whisperToast = useGardenStore((s) => s.whisperToast)

  // Auto-dismiss non-blocking whisper toasts smoothly
  useEffect(() => {
    if (!whisperToast) return
    const timer = window.setTimeout(() => {
      useGardenStore.setState({ whisperToast: null })
    }, 3600)
    return () => window.clearTimeout(timer)
  }, [whisperToast])

  if (mode === 'intro') return null

  const foundKeepsakes = discoveredIds.filter((id) => id.startsWith('msg-')).length

  const toggleSound = () => {
    const next = gardenAudio.toggle()
    useGardenStore.setState({ audioEnabled: next })
  }

  const cycleQuality = () => {
    const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(quality) + 1) % QUALITY_ORDER.length]
    useGardenStore.setState({ quality: next })
  }

  const modalOpen = Boolean(activeMessage || firstBloomCelebrateOpen)

  return (
    <div className="hud-layer" aria-live="polite">
      {/* Top bar: Bloom counter, Keepsakes counter & minimal environment controls */}
      <div className="hud-top">
        <div className="hud-pill hud-progress" title="Flowers bloomed & keepsake notes discovered">
          <span className="hud-bloom-icon">❀</span>
          <span>
            {bloomCount} {bloomCount === 1 ? 'bloom' : 'blooms'}
          </span>
          <span className="hud-sep">·</span>
          <span className="hud-star">✦</span>
          <span>
            {foundKeepsakes} / {totalKeepsakes || 7} notes
          </span>
          {constellationRevealed && <span className="hud-sky-badge">· ★ sky</span>}
        </div>

        <div className="hud-actions">
          {mode !== 'seated' && mode !== 'flying' && (
            <button
              type="button"
              className="hud-btn"
              onClick={() => cameraActions.toggleAerialView()}
              title="Toggle Aerial Heart View (V)"
            >
              {mode === 'aerial' ? 'Walk Garden' : 'Heart View'}
            </button>
          )}
          <button
            type="button"
            className={`hud-btn ${audioEnabled ? 'active' : ''}`}
            onClick={toggleSound}
            title="Toggle Night Ambience"
          >
            {audioEnabled ? '♪ Sound On' : '♪ Muted'}
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={cycleQuality}
            title="Graphics Quality Tier"
          >
            {quality.toUpperCase()}
          </button>
        </div>
      </div>

      {/* Bottom contextual prompts */}
      {!modalOpen && (
        <div className="hud-bottom">
          {whisperToast && mode === 'walk' && (
            <div className="hud-whisper-toast">
              {whisperToast.speciesLabel && (
                <span className="hud-whisper-species">{whisperToast.speciesLabel}</span>
              )}
              <span className="hud-whisper-body">{whisperToast.body}</span>
            </div>
          )}

          {hoverTarget && (mode === 'walk' || mode === 'seated') && (
            <div className="hud-hover-toast">
              <span className="hud-hover-label">{hoverTarget.label}</span>
              <span className="hud-hover-hint">{hoverTarget.hint}</span>
            </div>
          )}

          {mode === 'walk' && nearBench && (
            <button
              type="button"
              className="hud-cta-btn"
              onClick={() => cameraActions.sitOnBench()}
            >
              Sit on the Bench <span className="key-cap">E</span>
            </button>
          )}

          {mode === 'walk' && !nearBench && nearUnbloomedIndex !== null && (
            <button
              type="button"
              className="hud-cta-btn hud-bloom-cta"
              onClick={() => cameraActions.bloomFlower(nearUnbloomedIndex)}
            >
              ❀ Bloom {nearUnbloomedName || 'Flower'}
              {!isTouch && <span className="key-cap">F</span>}
            </button>
          )}

          {mode === 'seated' && (
            <div className="hud-seated-bar">
              <button
                type="button"
                className="hud-cta-btn"
                onClick={() => cameraActions.focusConstellation()}
              >
                Gaze at Heart Constellation
              </button>
              <button
                type="button"
                className="hud-btn"
                onClick={() => cameraActions.standFromBench()}
              >
                Stand Up <span className="key-cap">Esc</span>
              </button>
            </div>
          )}

          {mode === 'aerial' && (
            <button
              type="button"
              className="hud-cta-btn"
              onClick={() => cameraActions.toggleAerialView()}
            >
              Return to Ground
            </button>
          )}

          {mode === 'walk' && !nearBench && nearUnbloomedIndex === null && !hoverTarget && !whisperToast && (showControlsHint || bloomCount === 0) && (
            <div className="hud-controls-whisper">
              {bloomCount === 0
                ? isTouch
                  ? 'Tap any flower (or walk close) to celebrate your first bloom'
                  : 'Click any flower — or walk close & press F — for your first bloom'
                : isTouch
                  ? 'Pad to walk · Swipe to look · Tap flowers, bench, or stars'
                  : 'WASD / Arrows to walk · Drag to look · Click flowers, bench, or stars'}
            </div>
          )}
        </div>
      )}

      <MobileDPad />
    </div>
  )
}
