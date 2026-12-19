import rhythm from './music/drive.mp3'
import guitars from './music/blades.mp3'
import accents from './music/surge.mp3'

// Redline. All three parts run at 160 BPM for 64 bars.
const beat = 60 / 160
// Drums and bass, guitars, lead and percussion, filter cutoff (Hz).
const mixes = [
  [0.58, 0.4, 0.15, 2300],
  [0.55, 0.65, 0.42, 6400],
  [0.91, 0.9, 0.27, 12800],
  [0.98, 1, 0.63, 15000],
  [1, 1, 1, 18000],
]
let context, filter, buffers, started, offset = 0, parts = [], intensity = -1, hold = 0
export let musicVolume = 60

export async function loadMusic(audio, output) {
  context = audio
  filter = audio.createBiquadFilter()
  filter.Q.value = -3
  filter.connect(output)
  try {
    buffers = await Promise.all([rhythm, guitars, accents].map(async url => {
      const file = await fetch(url)
      return audio.decodeAudioData(await file.arrayBuffer())
    }))
  } catch (error) {
    console.warn('Music unavailable', error)
  }
}

function play() {
  started = context.currentTime + 0.025
  parts = buffers.map(buffer => {
    const source = context.createBufferSource()
    const level = context.createGain()
    level.gain.value = 0
    source.buffer = buffer
    source.loop = true
    source.connect(level).connect(filter)
    source.start(started, offset)
    return { source, level }
  })
}

export function pauseMusic(reset = false) {
  if (parts.length) {
    const now = context.currentTime
    offset = (offset + Math.max(0, now - started)) % buffers[0].duration
    for (const { source, level } of parts) {
      level.gain.setTargetAtTime(0, now, 0.009)
      source.stop(now + 0.05)
    }
    parts = []
    intensity = -1
  }
  if (reset) offset = hold = 0
}

export function setMusicVolume(value) {
  musicVolume = value
  if (!value) pauseMusic()
  intensity = -1
}

export function mixMusic(game, enemies) {
  if (!buffers || !musicVolume || !game.active) return
  if (!parts.length) play()
  const now = context.currentTime
  const p = game.player
  let threats = 0
  for (const m of enemies) {
    if (m.wind || m.shock || (!m.stun && p.pos.distanceToSquared(m.pos) < 16)) threats += m.kind === 2 ? 2 : 1
  }
  const peak = p.rank.startsWith('S') || (p.counter && p.perfect) || p.attack?.type === 'burst' || p.attack?.type === 'tempest'
  const rage = game.boss && game.boss.hp < game.boss.max / 2
  const battle = peak || (rage && threats) ? 4 : threats >= 4 || p.rank === 'A' || (game.duel && threats) ? 3 : 2
  const next = game.ending || game.next > 0 ? 0 : game.screen === 'talents' ? 1 : battle
  if (next === intensity || (next >= 2 && next < intensity && now < hold)) return
  const fade = intensity < 0 ? 0.006 : next > intensity ? 0.08 : 0.26
  if (next > intensity) hold = now + 4 * beat
  intensity = next
  filter.frequency.setTargetAtTime(mixes[next][3], now, fade)
  parts.forEach(({ level }, i) => {
    level.gain.setTargetAtTime(mixes[next][i] * musicVolume / 125, now, fade)
  })
}
