/**
 * Layered procedural Web Audio engine (100% original Web Audio API synthesis,
 * zero external audio files or licensing conflicts, respects browser autoplay gates):
 * - Continuous LFO-modulated soft night wind
 * - Stereo-panned evening crickets
 * - Gentle pentatonic chimes & distant soft night-bird notes
 * - Interactive flower bloom harmonic triad, constellation chord, lantern click & shooting star shimmer
 */
class GardenAudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private windFilter: BiquadFilterNode | null = null
  private enabled = false
  private loopTimer: number | null = null

  private build(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    this.ctx = ctx

    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    this.master = master

    // Soft pink/brown-filtered wind bed
    const len = ctx.sampleRate * 3
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1
      last = (last + 0.025 * white) / 1.025
      data[i] = last * 3.2
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buf
    noise.loop = true

    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 340
    lp.Q.value = 1.2
    this.windFilter = lp

    const wGain = ctx.createGain()
    wGain.gain.value = 0.18

    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.08
    lfo.connect(lfoGain).connect(wGain.gain)

    noise.connect(lp).connect(wGain).connect(master)
    noise.start()
    lfo.start()
  }

  start(): void {
    if (!this.ctx) this.build()
    if (!this.ctx || !this.master) return
    void this.ctx.resume()
    this.enabled = true
    this.master.gain.setTargetAtTime(0.65, this.ctx.currentTime, 0.7)
    this.scheduleAmbience()
  }

  stop(): void {
    this.enabled = false
    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer)
      this.loopTimer = null
    }
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35)
    }
  }

  toggle(): boolean {
    if (this.enabled) this.stop()
    else this.start()
    return this.enabled
  }

  private scheduleAmbience(): void {
    if (this.loopTimer !== null) window.clearTimeout(this.loopTimer)
    const tick = () => {
      if (!this.enabled) return
      const r = Math.random()
      if (r < 0.52) this.playCricket()
      else if (r < 0.78) this.playAmbientChime()
      else this.playNightBird()

      if (this.ctx && this.windFilter) {
        this.windFilter.frequency.setTargetAtTime(240 + Math.random() * 220, this.ctx.currentTime, 2.5)
      }
      this.loopTimer = window.setTimeout(tick, 1100 + Math.random() * 2200)
    }
    this.loopTimer = window.setTimeout(tick, 800)
  }

  private createPanner(): AudioNode {
    if (!this.ctx || !this.master) throw new Error('Audio uninitialized')
    const p = this.ctx.createStereoPanner()
    p.pan.value = (Math.random() - 0.5) * 1.6
    p.connect(this.master)
    return p
  }

  private playTone(
    freq: number,
    startTime: number,
    duration: number,
    peak: number,
    dest: AudioNode,
    type: OscillatorType = 'sine',
    endFreq?: number,
  ): void {
    if (!this.ctx) return
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, startTime)
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration * 0.8)
    g.gain.setValueAtTime(0.0001, startTime)
    g.gain.linearRampToValueAtTime(peak, startTime + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)
    osc.connect(g).connect(dest)
    osc.start(startTime)
    osc.stop(startTime + duration + 0.04)
  }

  private playCricket(): void {
    if (!this.ctx || !this.enabled) return
    const pan = this.createPanner()
    const t0 = this.ctx.currentTime
    const base = 4150 + Math.random() * 450
    for (let i = 0; i < 4; i++) {
      this.playTone(base, t0 + i * 0.055, 0.032, 0.016, pan)
    }
  }

  private playNightBird(): void {
    if (!this.ctx || !this.enabled) return
    const pan = this.createPanner()
    const t0 = this.ctx.currentTime
    const f = 680 + Math.random() * 240
    this.playTone(f, t0, 0.42, 0.022, pan, 'sine', f * 0.82)
    this.playTone(f * 0.85, t0 + 0.48, 0.55, 0.018, pan, 'sine', f * 0.72)
  }

  private playAmbientChime(): void {
    if (!this.ctx || !this.enabled) return
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]
    const f = notes[Math.floor(Math.random() * notes.length)]
    const pan = this.createPanner()
    this.playTone(f, this.ctx.currentTime, 3.6, 0.022, pan, 'sine')
  }

  playFlowerBloom(): void {
    if (!this.ctx || !this.enabled || !this.master) return
    const t0 = this.ctx.currentTime
    const chord = [523.25, 659.25, 783.99, 987.77]
    chord.forEach((f, i) => {
      this.playTone(f, t0 + i * 0.055, 2.2, 0.032, this.master!, 'sine')
    })
  }

  playConstellationChord(): void {
    if (!this.ctx || !this.enabled || !this.master) return
    const t0 = this.ctx.currentTime
    const notes = [440, 554.37, 659.25, 880, 1108.73]
    notes.forEach((f, i) => {
      this.playTone(f, t0 + i * 0.08, 3.4, 0.03, this.master!, 'triangle')
    })
  }

  playLanternToggle(): void {
    if (!this.ctx || !this.enabled || !this.master) return
    this.playTone(392, this.ctx.currentTime, 0.45, 0.035, this.master, 'sine', 523.25)
  }

  playShootingStar(): void {
    if (!this.ctx || !this.enabled || !this.master) return
    const t0 = this.ctx.currentTime
    this.playTone(1318.5, t0, 1.4, 0.015, this.master, 'sine', 1567.98)
  }
}

export const gardenAudio = new GardenAudioEngine()
