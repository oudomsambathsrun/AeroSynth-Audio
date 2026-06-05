import React, { useState, useEffect, useRef } from 'react'
import './App.css'

const NOTES = [
  { note: 'C4', freq: 261.63, isBlack: false },
  { note: 'C#4', freq: 277.18, isBlack: true },
  { note: 'D4', freq: 293.66, isBlack: false },
  { note: 'D#4', freq: 311.13, isBlack: true },
  { note: 'E4', freq: 329.63, isBlack: false },
  { note: 'F4', freq: 349.23, isBlack: false },
  { note: 'F#4', freq: 369.99, isBlack: true },
  { note: 'G4', freq: 392.00, isBlack: false },
  { note: 'G#4', freq: 415.30, isBlack: true },
  { note: 'A4', freq: 440.00, isBlack: false },
  { note: 'A#4', freq: 466.16, isBlack: true },
  { note: 'B4', freq: 493.88, isBlack: false },
  { note: 'C5', freq: 523.25, isBlack: false }
]

function App() {
  const [oscType, setOscType] = useState('sine')
  const [volume, setVolume] = useState(0.4)
  const [detune, setDetune] = useState(0)
  
  // Envelope parameters
  const [attack, setAttack] = useState(0.05)
  const [decay, setDecay] = useState(0.1)
  const [sustain, setSustain] = useState(0.6)
  const [release, setRelease] = useState(0.4)

  const [activeNotes, setActiveNotes] = useState([])

  const audioCtxRef = useRef(null)
  const analyserRef = useRef(null)
  const activeOscillatorsRef = useRef({}) // Map to track active sound sources
  const canvasRef = useRef(null)
  const animationFrameIdRef = useRef(null)

  // Initialize Audio Nodes
  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioContext()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      analyser.connect(ctx.destination)
      
      audioCtxRef.current = ctx
      analyserRef.current = analyser
      startVisualizer()
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume()
    }
  }

  // Draw waveform visualizer
  const startVisualizer = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const analyser = analyserRef.current
    const bufferLength = analyser.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)

    const draw = () => {
      animationFrameIdRef.current = requestAnimationFrame(draw)
      analyser.getByteTimeDomainData(dataArray)

      // Styling canvas
      ctx.fillStyle = '#0f172a'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      ctx.lineWidth = 3
      ctx.strokeStyle = '#8b5cf6' // Purple wave
      ctx.beginPath()

      const sliceWidth = canvas.width / bufferLength
      let x = 0

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0
        const y = (v * canvas.height) / 2

        if (i === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }

        x += sliceWidth
      }

      ctx.lineTo(canvas.width, canvas.height / 2)
      ctx.stroke()
    }

    draw()
  }

  // Play Note Audio trigger
  const playNote = (noteName, freq) => {
    initAudio()
    const ctx = audioCtxRef.current
    const analyser = analyserRef.current
    if (!ctx || !analyser) return

    // Stop existing note if active
    if (activeOscillatorsRef.current[noteName]) {
      stopNote(noteName)
    }

    const osc = ctx.createOscillator()
    const gainNode = ctx.createGain()

    osc.type = oscType
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    osc.detune.setValueAtTime(detune, ctx.currentTime)

    // Apply ADSR Envelope trigger
    const now = ctx.currentTime
    gainNode.gain.setValueAtTime(0, now)
    gainNode.gain.linearRampToValueAtTime(volume, now + attack)
    gainNode.gain.linearRampToValueAtTime(volume * sustain, now + attack + decay)

    osc.connect(gainNode)
    gainNode.connect(analyser)

    osc.start()

    // Store references
    activeOscillatorsRef.current[noteName] = { osc, gainNode }
    setActiveNotes(prev => [...prev, noteName])
  }

  // Stop Note Audio release trigger
  const stopNote = (noteName) => {
    const ctx = audioCtxRef.current
    const active = activeOscillatorsRef.current[noteName]
    if (!ctx || !active) return

    const { osc, gainNode } = active
    const now = ctx.currentTime

    // Release envelope
    try {
      gainNode.gain.cancelScheduledValues(now)
      gainNode.gain.setValueAtTime(gainNode.gain.value, now)
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + release)
      
      // Stop and clean nodes after release is complete
      const stopTime = now + release
      osc.stop(stopTime)
    } catch (e) {
      // Audio nodes might already be disposed
      osc.stop()
    }

    delete activeOscillatorsRef.current[noteName]
    setActiveNotes(prev => prev.filter(n => n !== noteName))
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current)
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close()
      }
    }
  }, [])

  return (
    <div className="aerosynth-container">
      {/* Header */}
      <header className="aerosynth-header">
        <div className="logo-brand">
          <div className="logo-icon">🎹</div>
          <div>
            <h1>AeroSynth</h1>
            <p className="logo-sub">Web Audio Wave Synthesizer</p>
          </div>
        </div>
        <div className="synth-type-selector">
          <button className={oscType === 'sine' ? 'active' : ''} onClick={() => setOscType('sine')}>Sine</button>
          <button className={oscType === 'square' ? 'active' : ''} onClick={() => setOscType('square')}>Square</button>
          <button className={oscType === 'sawtooth' ? 'active' : ''} onClick={() => setOscType('sawtooth')}>Sawtooth</button>
          <button className={oscType === 'triangle' ? 'active' : ''} onClick={() => setOscType('triangle')}>Triangle</button>
        </div>
      </header>

      {/* Main Grid */}
      <div className="aerosynth-grid">
        
        {/* Left Section: Visualizer and Parameters */}
        <div className="left-panel">
          {/* Oscilloscope Visualizer */}
          <section className="glass-card visualizer-card">
            <h2>Oscilloscope Waveform</h2>
            <div className="canvas-container">
              <canvas ref={canvasRef} width="500" height="150" className="oscilloscope-canvas"></canvas>
            </div>
          </section>

          {/* Synth Parameters */}
          <section className="glass-card params-card">
            <h2>Oscillator Settings</h2>
            
            <div className="sliders-grid">
              <div className="slider-group">
                <div className="slider-header">
                  <label>Volume</label>
                  <span>{Math.round(volume * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="1" 
                  step="0.05" 
                  value={volume} 
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="synth-slider"
                />
              </div>

              <div className="slider-group">
                <div className="slider-header">
                  <label>Detune</label>
                  <span>{detune} cents</span>
                </div>
                <input 
                  type="range" 
                  min="-100" 
                  max="100" 
                  step="1" 
                  value={detune} 
                  onChange={(e) => setDetune(parseInt(e.target.value))}
                  className="synth-slider"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Section: Envelope controls */}
        <section className="glass-card adsr-card">
          <h2>Envelope (ADSR)</h2>
          <p className="section-desc">Shape the start, decay, sustain, and release curves of each note trigger.</p>
          
          <div className="sliders-list">
            <div className="slider-group">
              <div className="slider-header">
                <label>Attack (Seconds)</label>
                <span>{attack.toFixed(2)}s</span>
              </div>
              <input 
                type="range" 
                min="0.01" 
                max="2" 
                step="0.05" 
                value={attack} 
                onChange={(e) => setAttack(parseFloat(e.target.value))}
                className="synth-slider attack-slider"
              />
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label>Decay (Seconds)</label>
                <span>{decay.toFixed(2)}s</span>
              </div>
              <input 
                type="range" 
                min="0.01" 
                max="2" 
                step="0.05" 
                value={decay} 
                onChange={(e) => setDecay(parseFloat(e.target.value))}
                className="synth-slider decay-slider"
              />
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label>Sustain (Level)</label>
                <span>{Math.round(sustain * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="1" 
                step="0.05" 
                value={sustain} 
                onChange={(e) => setSustain(parseFloat(e.target.value))}
                className="synth-slider sustain-slider"
              />
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label>Release (Seconds)</label>
                <span>{release.toFixed(2)}s</span>
              </div>
              <input 
                type="range" 
                min="0.01" 
                max="2" 
                step="0.05" 
                value={release} 
                onChange={(e) => setRelease(parseFloat(e.target.value))}
                className="synth-slider release-slider"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Playable Piano Keyboard (Bottom Section) */}
      <section className="glass-card keyboard-card">
        <div className="piano-header">
          <h2>Synthesizer Keyboard</h2>
          <span className="badge">Play by Clicking</span>
        </div>
        
        <div className="piano-keys-container">
          {NOTES.map((n, i) => (
            <div 
              key={i} 
              className={`piano-key ${n.isBlack ? 'black' : 'white'} ${activeNotes.includes(n.note) ? 'active' : ''}`}
              onMouseDown={() => playNote(n.note, n.freq)}
              onMouseUp={() => stopNote(n.note)}
              onMouseLeave={() => stopNote(n.note)}
            >
              <span className="key-label">{n.note}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export default App
