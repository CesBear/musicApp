// Amplificador y efectos de guitarra con Web Audio nativo.
//
//   guitarIn ─┬─ directo ───────────────────────────────────────────┐
//             └─ preamp (waveshaper) → EQ (graves/medios/agudos) →   ├→ fxIn
//                gabinete (HPF, resonancia, presencia, LPF) ─────────┘
//   fxIn ─┬─ seco ──────────────────────┐
//         └─ chorus estéreo (2 voces) ──┴→ pre ─┬─→ salida
//                                               ├─ delay (feedback filtrado) ─→ salida
//                                               └─ reverb (convolver, IR sintética) ─→ salida
//
// El power chord con distorsión (playChugChord) trae su propio preamp y entra
// directo en fxIn: comparte chorus, delay y reverb pero no se satura dos veces.
import type { AmpSettings } from "@/lib/ampSettings"

export interface AmpChain {
  guitarIn: GainNode     // guitarra limpia (samples / síntesis)
  fxIn:     GainNode     // señales ya amplificadas (chug)
  apply:    (s: AmpSettings) => void
}

// Curva fija del preamp, asignada una sola vez: la spec prohíbe reasignar
// WaveShaperNode.curve (InvalidStateError; node-web-audio-api ya lo aplica). La entrada
// x ∈ [−1, 1] recorre u = x·SHAPER_SPAN; la saturación la decide la ganancia `pre`.
const SHAPER_SPAN = 12 // tanh(±12) = ±1 en float32: más allá ya no cambia nada
function driveCurve(): Float32Array<ArrayBuffer> {
  const n = 8193 // impar: x = 0 cae justo en una muestra (sin DC en reposo)
  const curve = new Float32Array(new ArrayBuffer(n * 4))
  for (let i = 0; i < n; i++) {
    const u = ((i / (n - 1)) * 2 - 1) * SHAPER_SPAN
    // tanh asimétrica: un poco más de recorte en un semiciclo = armónicos pares (sonido valvular)
    curve[i] = u >= 0 ? Math.tanh(u) : Math.tanh(0.85 * u)
  }
  return curve
}

// La Q de los BiquadFilter lowpass/highpass va en dB, no lineal (la de peaking sí es lineal).
const qLinear = (q: number) => 20 * Math.log10(q)

// Respuesta al impulso sintética: ruido estéreo con decaimiento exponencial que se
// oscurece con el tiempo (como una sala real, donde los agudos se absorben antes).
function makeImpulse(ctx: BaseAudioContext, seconds = 2.2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  let seed = 12345
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1 }
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let lp = 0
    const pre = Math.floor(ctx.sampleRate * 0.012)
    for (let i = 0; i < len; i++) {
      if (i < pre) { d[i] = 0; continue }
      const t = (i - pre) / ctx.sampleRate
      const a = 0.25 + 0.7 * Math.min(1, t / seconds)          // más oscuro con el tiempo
      lp = lp + (1 - a) * (rand() - lp)
      d[i] = lp * Math.exp(-3.4 * t / seconds)
    }
  }
  return buf
}

// Calibrados con renders offline (tests/audio/amp.test.ts): picos y RMS parejos entre presets.
// MAKEUP pasó de 1.6 a 1.72 (+0.6 dB) al quitar la resonancia de los filtros del gabinete.
const MAKEUP = 1.72
const DRIVE_LIFT = 0.25

export function buildAmp(ctx: BaseAudioContext, out: AudioNode): AmpChain {
  const guitarIn = ctx.createGain()
  const fxIn = ctx.createGain()

  // ── Directo vs. amplificado ──
  const direct = ctx.createGain()
  guitarIn.connect(direct); direct.connect(fxIn)

  const pre = ctx.createGain()
  const shaper = ctx.createWaveShaper()
  shaper.curve = driveCurve()
  shaper.oversample = "4x"
  const bass = ctx.createBiquadFilter();   bass.type = "lowshelf";  bass.frequency.value = 140
  const mid = ctx.createBiquadFilter();    mid.type = "peaking";    mid.frequency.value = 750; mid.Q.value = 0.8
  const treble = ctx.createBiquadFilter(); treble.type = "highshelf"; treble.frequency.value = 3000
  // Gabinete 1×12: sin graves inútiles, cuerpo en 110 Hz, presencia en 2.3 kHz y
  // caída fuerte arriba de ~5.5 kHz (lo que le quita lo «de cable» a la señal directa).
  // Cuerpo y presencia son filtros de pico propios; el HPF y los LPF solo recortan:
  // Butterworth (Q 0.707), Q 0.8 y crítico (0.5), pasados a dB. Con Q = 0.7 «en dB» el
  // HPF resonaba +1.7 dB en 112 Hz y dejaba pasar entero el Mi grave (82 Hz).
  const cabHP = ctx.createBiquadFilter();   cabHP.type = "highpass";  cabHP.frequency.value = 85; cabHP.Q.value = qLinear(Math.SQRT1_2)
  const cabBody = ctx.createBiquadFilter(); cabBody.type = "peaking"; cabBody.frequency.value = 110; cabBody.Q.value = 1.1; cabBody.gain.value = 2.5
  const cabPres = ctx.createBiquadFilter(); cabPres.type = "peaking"; cabPres.frequency.value = 2300; cabPres.Q.value = 1.2; cabPres.gain.value = 3
  const cabLP1 = ctx.createBiquadFilter();  cabLP1.type = "lowpass";  cabLP1.frequency.value = 5600; cabLP1.Q.value = qLinear(0.8)
  const cabLP2 = ctx.createBiquadFilter();  cabLP2.type = "lowpass";  cabLP2.frequency.value = 7800; cabLP2.Q.value = qLinear(0.5)
  const ampOut = ctx.createGain()
  guitarIn.connect(pre); pre.connect(shaper); shaper.connect(bass); bass.connect(mid); mid.connect(treble)
  treble.connect(cabHP); cabHP.connect(cabBody); cabBody.connect(cabPres); cabPres.connect(cabLP1); cabLP1.connect(cabLP2)
  cabLP2.connect(ampOut); ampOut.connect(fxIn)

  // ── Chorus estéreo: dos voces con retardo modulado, una a cada lado ──
  const dry = ctx.createGain()
  const chorusWet = ctx.createGain()
  const sum = ctx.createGain()
  fxIn.connect(dry); dry.connect(sum)
  ;[{ base: 0.013, rate: 0.62, pan: -0.75 }, { base: 0.019, rate: 0.83, pan: 0.75 }].forEach(v => {
    const d = ctx.createDelay(0.05); d.delayTime.value = v.base
    const lfo = ctx.createOscillator(); lfo.frequency.value = v.rate
    const depth = ctx.createGain(); depth.gain.value = 0.0028
    lfo.connect(depth); depth.connect(d.delayTime); lfo.start()
    const p = ctx.createStereoPanner(); p.pan.value = v.pan
    fxIn.connect(d); d.connect(p); p.connect(chorusWet)
  })
  chorusWet.connect(sum)

  // ── Delay con feedback filtrado (cada repetición más oscura) ──
  const delay = ctx.createDelay(2)
  const fb = ctx.createGain()
  const fbLP = ctx.createBiquadFilter(); fbLP.type = "lowpass"; fbLP.frequency.value = 2600
  const fbHP = ctx.createBiquadFilter(); fbHP.type = "highpass"; fbHP.frequency.value = 180
  const delayWet = ctx.createGain()
  const delayPan = ctx.createStereoPanner(); delayPan.pan.value = 0.35
  // El paneo estéreo usa otra ley según le llegue mono o estéreo (±4.8 dB en el eco).
  // Con chorus en 0 la entrada puede quedar mono en unas implementaciones y estéreo en
  // otras; se fija en estéreo, que es lo que suena en los navegadores.
  delayPan.channelCountMode = "explicit"; delayPan.channelCount = 2
  sum.connect(delay); delay.connect(fbLP); fbLP.connect(fbHP); fbHP.connect(fb); fb.connect(delay)
  fbHP.connect(delayWet); delayWet.connect(delayPan); delayPan.connect(out)

  // ── Reverb ──
  const verb = ctx.createConvolver()
  verb.buffer = makeImpulse(ctx)
  const verbWet = ctx.createGain()
  sum.connect(verb); verb.connect(verbWet); verbWet.connect(out)

  sum.connect(out)

  let first = true
  const targets = new Map<AudioParam, number>()
  const apply = (s: AmpSettings) => {
    const t = ctx.currentTime
    // La primera vez, valores inmediatos: los parámetros nacen en su valor por defecto
    // (ganancias en 1, delay en 0 s) y una rampa desde ahí hacía sonar el primer acorde
    // de la sesión más fuerte. Después, rampas cortas para que mover perillas no haga clic.
    const set = (p: AudioParam, v: number, tau = 0.02) => {
      if (first) p.setValueAtTime(v, t)
      else p.setTargetAtTime(v, t, tau)
    }
    // Ganancia de entrada y compensación se mueven juntas en escala logarítmica: con
    // setTargetAtTime la que sube llega antes (en dB) que la que baja, y al cambiar de
    // preset el acorde de prueba salía hasta 2× más fuerte durante ~50 ms.
    // (`value` no sirve de punto de partida: no refleja lo agendado hasta el próximo bloque.)
    const glide = (p: AudioParam, v: number) => {
      const from = targets.get(p) ?? 0
      targets.set(p, v)
      if (first || !(from > 0) || !(v > 0)) return set(p, v)
      if (typeof p.cancelAndHoldAtTime === "function") p.cancelAndHoldAtTime(t)
      else { p.cancelScheduledValues(t); p.setValueAtTime(from, t) }
      p.exponentialRampToValueAtTime(v, t + 0.03)
    }
    set(direct.gain, s.amp ? 0 : 1.5)
    // Ganancia de entrada y compensación de salida: niveles parejos entre presets (calibrado con
    // renders). La curva equivale a tanh(k·x)/tanh(k) con x = señal·(1 + 2·drive).
    const k = 1.2 + s.drive * 22
    const slope = k * (1 + s.drive * 2) // pendiente del tanh en reposo
    glide(pre.gain, slope / SHAPER_SPAN)
    // Se compensa la pendiente y se deja un poco más de volumen al saturar porque la
    // compresión del preamp baja los picos
    const makeup = MAKEUP * (1 + s.drive * DRIVE_LIFT) / (slope * Math.tanh(k))
    glide(ampOut.gain, s.amp ? makeup : 0)
    set(bass.gain, s.bass)
    set(mid.gain, s.mid)
    set(treble.gain, s.treble)
    set(dry.gain, 1 - s.chorus * 0.35)
    set(chorusWet.gain, s.chorus * 0.75)
    set(delay.delayTime, s.delayTime, 0.05)
    set(fb.gain, 0.38)
    set(delayWet.gain, s.delay * 0.7)
    set(verbWet.gain, s.reverb * 0.9)
    first = false
  }

  return { guitarIn, fxIn, apply }
}
