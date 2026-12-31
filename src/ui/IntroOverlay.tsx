import { gardenAudio } from '../audio/GardenAudio'
import { cameraActions } from '../scene/uniforms'
import { useGardenStore } from '../state/gardenStore'

export default function IntroOverlay() {
  const mode = useGardenStore((s) => s.mode)
  const ready = useGardenStore((s) => s.ready)
  const progress = useGardenStore((s) => s.warmupProgress)

  if (mode !== 'intro') return null

  const handleEnter = () => {
    if (!ready) return
    gardenAudio.start()
    useGardenStore.setState({ audioEnabled: true })
    cameraActions.enterGarden()
  }

  return (
    <div className="intro-overlay" role="dialog" aria-label="Welcome to The Garden">
      <div className="intro-card">
        <div className="intro-crest" aria-hidden="true">
          ❀
        </div>
        <p className="intro-eyebrow">A Moonlit Sanctuary</p>
        <h1 className="intro-title">The Garden</h1>
        <p className="intro-subtitle">
          Wander the heart-shaped meadow of roses and tulips, touch flowers to watch them bloom, and rest beneath the stars.
        </p>
        <button
          type="button"
          className="intro-enter-btn"
          disabled={!ready}
          onClick={handleEnter}
        >
          {ready ? 'Step Into the Garden' : `Awakening the Night… ${progress}%`}
        </button>
      </div>
    </div>
  )
}
