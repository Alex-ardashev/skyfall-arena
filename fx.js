import * as T from 'three'
import { loadMusic } from './music.js'

let audio, gain, noise
export let muted = false

export function enableAudio() {
  if (!window.AudioContext) return
  if (!audio) {
    audio = new AudioContext()
    gain = audio.createGain()
    gain.connect(audio.destination)
    loadMusic(audio, gain)
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  gain.gain.value = muted ? 0 : 0.35
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}

export function toggleMute() {
  muted = !muted
  enableAudio()
  tone(720, 960, 0.16, 0.15)
}

function tone(start, end, duration, volume, delay = 0, hiss = false, attack = 0.012) {
  if (!audio || muted) return
  const t = audio.currentTime + delay
  const v = audio.createGain()
  v.gain.setValueAtTime(0.0001, t)
  v.gain.exponentialRampToValueAtTime(volume, t + attack)
  v.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  v.connect(gain)
  const src = hiss ? audio.createBufferSource() : audio.createOscillator()
  const node = hiss ? audio.createBiquadFilter() : src
  if (hiss) {
    node.type = 'bandpass'
    src.buffer = noise
    src.loop = true
    src.connect(node)
  }
  node.connect(v)
  node.frequency.setValueAtTime(start, t)
  node.frequency.exponentialRampToValueAtTime(end, t + duration)
  if (hiss) src.start(t, Math.random())
  else src.start(t)
  src.stop(t + duration)
}

// One impact per strike, including strikes that catch a group.
export function hitSound(material, heavy = false) {
  if (!audio || muted) return
  const pitch = (0.93 + Math.random() * 0.14) * (heavy ? 0.84 : 1)
  const noiseHit = (hz, end, length, level, delay = 0) =>
    tone(hz * pitch, end * pitch, length, level, delay, true, 0.0015)
  // A short crack and a lower thump give the point of contact some weight.
  noiseHit(4800, 1300, 0.085, 0.81)
  tone(152 * pitch, 46, heavy ? 0.41 : 0.23, heavy ? 0.62 : 0.45, 0.004, false, 0.003)
  if (material === 'blade' || material === 'metal') {
    const metal = material === 'metal'
    noiseHit(1260, 210, 0.32, 0.94, 0.006)
    noiseHit(7300, 920, 0.39, 0.33, 0.012)
    noiseHit(2350, 460, 0.21, 0.44, 0.033 + Math.random() * 0.018)
    for (const hz of [760, 1745, 2950, 4360]) {
      const f = hz * pitch
      tone(f, f * 0.97, (metal ? 0.75 : 0.41) * (1700 / hz) ** 0.4, metal ? 0.09 : 0.049, 0.004, false, 0.001)
    }
  } else if (material === 'ice') {
    noiseHit(2800, 650, 0.33, 0.6)
    for (let i = 0; i < (heavy ? 9 : 6); i++) {
      const hz = 1700 + 4200 * Math.random(), delay = i * 0.024 * (0.7 + Math.random() * 0.6)
      noiseHit(hz, 900, 0.078, 0.32, delay)
      tone(hz, hz * 0.97, 0.32, 0.105, delay, false, 0.001)
    }
  } else {
    const fire = material === 'fire'
    noiseHit(fire ? 740 : 1650, 95, heavy ? 1.25 : 0.78, 1.2, 0.01)
    noiseHit(fire ? 420 : 270, 75, heavy ? 1.65 : 0.97, 0.9, fire ? 0.046 : 0.085)
    for (let i = 1; i <= 5; i++) {
      const delay = (i + Math.random()) * (fire ? 0.044 : 0.011)
      noiseHit(2000 + Math.random() * 4600, 480, fire ? 0.07 : 0.12, (fire ? 0.32 : 0.75) / i, delay)
    }
  }
}

export function sound(event) {
  if (event === 'level') [523, 659, 784, 1046, 1568].forEach((n, i) => tone(n, n, 0.86, 0.21, 0.068 * i))
  else if (event === 'death') [392, 330, 262, 196].forEach((n, i) => tone(n, n * 0.94, 1.3, 0.22, 0.21 * i))
  else if (event === 'guard') tone(540, 1420, 0.16, 0.1, 0, true)
  else if (event === 'bolt') {
    tone(1140, 380, 0.34, 0.19)
    tone(3700, 950, 0.42, 0.38, 0, true)
  } else if (event === 'blink') {
    tone(240, 1780, 0.25, 0.49, 0, true)
    tone(1480, 490, 0.37, 0.18, 0.08)
  } else if (event === 'fire') {
    tone(160, 52, 0.29, 0.2)
    tone(1900, 290, 0.25, 0.28, 0, true)
  } else if (event === 'frost') {
    tone(6400, 1200, 0.58, 0.38, 0, true)
    tone(1200, 4700, 0.54, 0.24, 0.024, true)
  } else if (event === 'warning') tone(930, 1180, 0.12, 0.12)
  else if (event === 'parry' || event === 'perfect') {
    tone(196, 60, 0.27, 0.57)
    tone(4100, 1430, 0.15, 0.45, 0, true)
    for (const note of [1090, 1680, 2537]) tone(note, note * 0.99, 0.42, 0.14)
    if (event === 'perfect') {
      tone(3136, 2980, 0.68, 0.16, 0.04)
      tone(110, 38, 0.42, 0.55, 0.04)
    }
  } else if (event === 'leap' || event === 'summon') {
    const summon = event === 'summon'
    tone(48, summon ? 240 : 92, 0.9, 0.62)
    tone(140, 3700, 0.8, 0.7, 0, true)
    if (summon) for (const note of [440, 660, 880]) tone(note, note * 2, 1.65, 0.17, 0.09)
  } else if (event === 'break') {
    tone(310, 52, 0.23, 0.57)
    tone(6400, 440, 0.25, 0.65, 0, true)
    for (const pitch of [1190, 1890, 2900]) tone(pitch, pitch * 0.84, 1.45, 0.105)
  } else if (event === 'smash') {
    tone(103, 29, 0.57, 0.63)
    tone(750, 64, 0.51, 0.52, 0, true)
  } else if (event === 'hurt') {
    tone(130, 38, 0.44, 0.62)
    tone(1600, 90, 0.32, 0.6, 0, true)
  } else if (event === 'jump') tone(210, 650, 0.26, 0.12)
  else if (event === 'land') {
    tone(116, 46, 0.2, 0.19)
    tone(960, 125, 0.19, 0.26, 0, true)
  } else if (event === 'burst') {
    tone(240, 34, 0.98, 0.69)
    tone(5000, 350, 0.9, 0.82, 0, true)
    tone(76, 29, 1.7, 0.65, 0.06)
    tone(1050, 105, 1.85, 0.7, 0.1, true)
    for (const note of [220, 330, 659, 987]) tone(note, note * 0.98, 1.7, 0.1, 0.12)
  } else tone(event === 'dash' ? 900 : 2200 + Math.random() * 1800, 130, 0.37, 0.45, 0, true)
}

const shard = new T.OctahedronGeometry()
const pillar = new T.CylinderGeometry(0.06, 0.28, 6, 12)
const aqua = 0x5ffcff
const white = 0xfffdcc

// Each strip has a bright core and translucent edges. Share its geometry across casts.
function ribbon(steps, profile, sample) {
  const pos = [],
    colors = [],
    idx = []
  const n = profile.length
  for (let i = 0; i <= steps; i++) {
    for (const [d, r, g, b, alpha] of profile) {
      const [x, y, z, fade = 1] = sample(i / steps, d, i)
      pos.push(x, y, z)
      colors.push(r, g, b, alpha * fade)
    }
    if (i > 0)
      for (let j = 0; j < n - 1; j++) {
        const k = (i - 1) * n + j
        idx.push(k, k + 1, k + n, k + 1, k + n + 1, k + n)
      }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geo.setIndex(idx)
  return geo
}
const goldArc = ribbon(60, [
  [0.55, 1, 0.28, 0, 0], [0.24, 1, 0.44, 0.01, 0.22],
  [0.12, 2, 0.82, 0.08, 0.55], [0.045, 3.2, 1.38, 0.3, 0.8],
  [0.022, 5, 3.6, 1.5, 1], [0.005, 3, 1.56, 0.27, 1],
  [-0.058, 1, 0.49, 0, 0], [-0.071, 2, 1, 0.3, 0.51], [-0.079, 1, 0.48, 0, 0],
], (t, d) => {
  const a = (t - 0.5) * 3.7, width = Math.sin(Math.PI * t)
  const r = 1 - d * width
  return [Math.sin(a) * r, d * width * 0.25, -Math.cos(a) * r, Math.sqrt(width)]
})
const streak = ribbon(30, [
  [-0.12, 1, 0.43, 0.02, 0], [-0.014, 3, 1.4, 0.31, 1],
  [0, 5, 3, 1.4, 1], [0.014, 3, 1.4, 0.31, 1], [0.12, 1, 0.43, 0.02, 0],
], (t, d) => [0, d + Math.sin(t * Math.PI) * 0.2, -t, Math.sin(Math.PI * t) ** 0.4])
const shaft = ribbon(1, [
  [-1, 1, 1, 1, 0], [-0.26, 2, 2, 2, 0.58], [0, 6, 6, 6, 1],
  [0.26, 2, 2, 2, 0.58], [1, 1, 1, 1, 0],
], (t, d) => [d, 15 * t, 0])
const ring = ribbon(
  96,
  [
    [0.83, 1, 1, 1, 0],
    [0.945, 1, 1, 1, 0.46],
    [0.966, 2, 2, 2, 1],
    [0.98, 1.8, 1.8, 1.8, 0.82],
    [1, 1, 1, 1, 0],
  ],
  (t, d) => [d * Math.sin(2 * Math.PI * t), d * Math.cos(2 * Math.PI * t), 0]
)

const lightning = ribbon(
  44,
  [
    [-0.33, 0.02, 0.14, 1, 0],
    [-0.078, 0.03, 0.64, 2.1, 0.76],
    [-0.025, 0.6, 1.9, 4, 1],
    [0, 4, 5, 6, 1],
    [0.025, 0.6, 1.9, 4, 1],
    [0.078, 0.03, 0.64, 2.1, 0.76],
    [0.33, 0.02, 0.14, 1, 0],
  ],
  (t, d, i) => {
    const x = 0.32 * Math.sin(i * 0.62) + 0.15 * Math.sin(i * 2.7) + 0.21 * Math.sin(i * 0.19)
    return [x + d, 9 * t, 0, Math.min(1, (1 - t) * 5)]
  }
)
const project = new T.Vector3()

// Sample blade positions in world space so the wake follows both arms and dashes.
export function bladeTrail(scene, tip) {
  const count = 16
  const geo = new T.PlaneGeometry(1, 1, 1, count - 1)
  const { position } = geo.attributes
  const color = new T.BufferAttribute(new Float32Array(count * 8), 4)
  geo.setAttribute('color', color)
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    })
  )
  mesh.frustumCulled = false
  const light = new T.PointLight(0xffb853, 0.65, 3.2)
  scene.add(mesh, light)
  const point = new T.Vector3()
  const times = new Float32Array(count).fill(-1)
  return (time, active, hidden) => {
    if (hidden) {
      light.intensity = 0
      mesh.visible = false
      times.fill(-1)
      return
    }
    tip.getWorldPosition(point)
    tip.parent.getWorldPosition(project)
    light.position.lerpVectors(point, project, 0.32)
    light.position.y = Math.max(0.45, light.position.y)
    light.intensity = active ? 2.6 : 0.65
    if (time < times[0]) times.fill(-1)
    if (active) {
      times.copyWithin(1, 0)
      times[0] = time
      position.array.copyWithin(6, 0)
      position.setXYZ(0, point.x, point.y, point.z)
      point.lerp(project, 0.57)
      position.setXYZ(1, point.x, point.y, point.z)
      position.needsUpdate = true
    }
    let rows = 0
    while (rows < count && time - times[rows] < 0.15) rows++
    mesh.visible = rows > 1
    if (!mesh.visible) return
    for (let i = 0; i < rows; i++) {
      const opacity = 1 - (time - times[i]) / 0.15
      color.setXYZW(2 * i, 3, 1.36, 0.21, opacity * opacity * 0.78)
      color.setXYZW(2 * i + 1, 0.11, 0.21, 0.38, 0)
    }
    color.needsUpdate = true
    geo.setDrawRange(0, (rows - 1) * 6)
  }
}

export function createEffects(scene) {
  const list = []
  const scratch = new T.Object3D()
  function effect(geometry, color, life, at, step) {
    const mat = new T.MeshBasicMaterial({
      color,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      vertexColors: !!geometry.attributes.color,
    })
    mat.forceSinglePass = true
    const mesh = new T.Mesh(geometry, mat)
    mesh.position.copy(at)
    scene.add(mesh)
    list.push({ mesh, life, age: 0, step })
    return mesh
  }
  function ripple(at, radius, color = aqua, duration = 0.38) {
    const mesh = effect(ring, color, duration, at, (m, t) => {
      m.scale.setScalar(radius * (0.15 + 0.85 * (1 - (1 - t) ** 2)))
      m.material.opacity = (1 - t) ** 0.65
    })
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y += 0.047
  }
  function bolt(pos, quiet = false) {
    if (!quiet) tone(1200, 36, 0.38, 0.42, 0, true)
    const sign = Math.random() > 0.5 ? 1 : -1
    for (const fork of [0, 1, -1]) {
      const branch = effect(lightning, 0xffffff, 0.31, pos, (m, t, camera) => {
        m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z)
        const pulse = 0.8 + 0.2 * Math.cos(t * 22)
        m.material.opacity = (1 - t) * pulse
        m.scale.x = sign * (fork ? -0.54 : 1) * pulse
        m.rotation.z = fork * 0.31
      })
      branch.material.blending = T.AdditiveBlending
      branch.scale.y = fork ? (fork === 1 ? 0.43 : 0.29) : 1
    }
    ripple(pos, 1.65, 0x71caff, 0.23)
    scatter(pos, 20, 0x4ab6ff)
  }
  function reflect(from, to, shot) {
    const gold = 0xffd340
    if (shot) tint(shot, goldTrail)
    beam(from, to, gold)
    ripple(from, 2.45, gold, 0.32)
    scatter(from.clone().add(project.set(0, 1.15, 0)), 42, gold, 1.25)
  }
  function beam(from, to, color) {
    const center = from.clone().lerp(to, 0.5)
    center.y += 1
    const axis = to.clone().sub(from)
    const ray = effect(pillar, color, 0.21, center, (m, t) => {
      m.material.opacity = 1 - t
      m.scale.x = m.scale.z = 0.6 * (1 - t)
    })
    ray.material.color.multiplyScalar(2.2)
    ray.scale.y = axis.length() / 6
    ray.quaternion.setFromUnitVectors(project.set(0, 1, 0), axis.normalize())
  }
  function blink(from, to) {
    beam(from, to, 0xc49bff)
    for (const at of [from, to]) {
      ripple(at, 1.7, 0xd1aeff)
      scatter(at.clone().add(project.set(0, 0.9, 0)), 26, 0xb48cff)
    }
  }
  const field = new T.Mesh(ring, new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false,
  }))
  field.rotation.x = -Math.PI / 2
  field.renderOrder = 4
  scene.add(field)
  function guard(pos, amount, incoming, precise) {
    field.visible = !!amount || incoming
    field.position.copy(pos)
    field.position.y += 0.062
    field.scale.setScalar(amount ? 0.74 + 0.61 * amount : 1.2)
    field.material.color.setHex(precise ? 0xffffff : 0xffc34a)
  }

  // Bolts share their geometry and materials, including the gold return trail.
  const sphere = new T.IcosahedronGeometry(0.21, 2)
  const tail = new T.ConeGeometry(0.18, 1.6, 8).rotateX(Math.PI / 2).translate(0, 0, 0.8)
  const core = new T.MeshBasicMaterial({ color: 0xfffce5 })
  const glow = color => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(2.3) })
  const goldTrail = glow(0xffb521), arcane = glow(0x14acff)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const halo = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  halo.addColorStop(0, '#fff')
  halo.addColorStop(0.35, '#ffffff94')
  halo.addColorStop(1, '#fff0')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(canvas)
  for (const trail of [goldTrail, arcane]) {
    trail.halo = new T.SpriteMaterial({ map, color: trail.color, blending: T.AdditiveBlending, depthWrite: false })
  }
  function tint(mesh, trail) {
    mesh.material = trail
    for (const part of mesh.children) {
      if (part.material !== core) part.material = part.isSprite ? trail.halo : trail
    }
  }
  function projectile() {
    const mesh = new T.Mesh(tail, arcane)
    mesh.add(new T.Mesh(sphere, core))
    for (const sign of [-1, 1]) {
      const fin = new T.Mesh(shard, mesh.material)
      fin.scale.set(0.07, 0.13, 0.42)
      fin.position.set(0.23 * sign, 0, 0.17)
      mesh.add(fin)
    }
    const aura = new T.Sprite(mesh.material.halo)
    aura.scale.setScalar(1.42)
    mesh.add(aura)
    mesh.scale.setScalar(1.35)
    scene.add(mesh)
    return mesh
  }
  const ice = shard.clone()
  const facets = ice.attributes.normal.clone()
  for (let i = 0; i < facets.count; i++) {
    const edge = facets.getX(i) > 0
    if (ice.attributes.position.getY(i) > 0) facets.setXYZ(i, 2.2, 1.9, 1.9)
    else facets.setXYZ(i, 0.03, edge ? 0.62 : 0.14, edge ? 1.6 : 0.85)
  }
  ice.setAttribute('color', facets)
  const flame = ribbon(32, [
    [-1, 1, .07, 0, 0], [-.46, 2, .14, .01, .5], [-.14, 3, .7, .05, .96],
    [0, 5, 3, 1.4, 1], [.14, 3, .7, .05, .96], [.46, 2, .14, .01, .5], [1, 1, .07, 0, 0],
  ], (t, d) => [d * (.92 + .08 * Math.cos(t * 37)), 0, -t, Math.min(1, (1-t)*8)])
  const circle = new T.Mesh(ring, field.material.clone())
  circle.rotation.x = -Math.PI / 2
  scene.add(circle)
  function castGuide(p, spell) {
    circle.visible = !!p.casting
    if (!p.casting) return
    circle.position.copy(p.casting.victim.pos).setY(.045)
    circle.material.color.setHex(spell.color)
    circle.scale.setScalar(spell.radius + p.reach)
  }
  function fireRay(at, axis, range, radius) {
    const yaw = Math.atan2(-axis.x, -axis.z)
    for (const roll of [0, Math.PI/2, Math.PI/4]) {
      const strip = effect(flame, 0xffffff, .21, at, (m, t) => {
        m.scale.set(.55 * radius * (1-t*t), 1, range)
        m.rotation.z = roll + t*1.6
        m.material.opacity = (1-t)**.65
      })
      strip.position.y += 1.08
      strip.rotation.set(0, yaw, roll, 'YXZ')
      strip.material.blending = T.AdditiveBlending
    }
    for (let d = 1; d < range; d += 2.4) {
      scatter(at.clone().addScaledVector(axis, d).setY(1), 5, 0xff6a13, .78)
    }
  }
  function iceRing(at, radius, color) {
    ripple(at, radius, color, .55)
    scatter(at.clone().add(project.set(0, .55, 0)), 28, color, 1.22)
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6
      const spike = effect(ice, 0xffffff, .55, at, (m, t) => {
        m.scale.set(.23, (i % 3 ? 1.1 : 1.7) * Math.sin(Math.PI * Math.sqrt(t)), .25)
        m.material.opacity = 1 - t*t
      })
      spike.position.addScaledVector(project.set(Math.sin(angle), 0, Math.cos(angle)), radius * .76)
      spike.rotation.set(.45, angle, 0, 'YXZ')
    }
  }
  function slash(at, yaw, type, reach) {
    const flame = type === 'jab' || type === 'hook'
    const rush = type === 'rush',
      spin = type === 'spin' || rush,
      up = type === 'rise',
      down = type === 'air3',
      riposte = type === 'riposte'
    const dir = type === 'cut2' || type === 'air2' ? -1 : 1
    const double = spin || riposte || type === 'air' || type === 'air2' || type === 'lunge'
    for (let i = 0; i < (double ? 2 : 1); i++) {
      const tilt = up ? -1.42 : down ? 1.4 : (i ? -1 : 1) * dir * (riposte ? 0.56 : rush ? 0.14 : 0.31)
      const mesh = effect(goldArc, flame ? 0xff451b : 0xffffff, spin && !rush ? 0.26 : 0.19, at, (m, t) => {
        const angle = (t - 0.4) * dir * (spin ? 4.6 : 1.55)
        m.rotation.set(0, yaw + (spin ? i * Math.PI + angle : 0), tilt, 'YZX')
        if (!spin) m.rotateY(angle)
        m.scale.setScalar(reach * (0.73 + 0.33 * Math.sqrt(t)))
        m.material.opacity = 1 - t ** 1.8
      })
      mesh.position.y += flame ? 1.56 : up ? 1.24 : rush ? 0.7 : 1
      mesh.material.blending = T.AdditiveBlending
    }
  }
  function wake(at, dir, length) {
    for (let i = -2; i <= 2; i++) {
      const ray = effect(streak, 0xffffff, 0.36, at, (m, t) => {
        m.scale.z = length * T.MathUtils.smoothstep(t, 0, 0.63)
        m.material.opacity = 1 - t * t
      })
      ray.material.blending = T.AdditiveBlending
      ray.rotation.set(0, Math.atan2(-dir.x, -dir.z), i * 0.41, 'YXZ')
      ray.position.x -= i * dir.z * 0.27
      ray.position.z += i * dir.x * 0.27
      ray.position.y += i % 2 ? 0.35 : 0.82
    }
    ripple(at, 1.1, 0xffc15b, 0.23)
  }
  function sigil(at, yaw) {
    const color = 0xffbb39
    const point = i => new T.Vector3(at.x + 3.1 * Math.sin(yaw + i * 2.0944), 0.05, at.z + 3.1 * Math.cos(yaw + i * 2.0944))
    for (let i = 0; i < 3; i++) {
      const start = point(i), end = point(i + 1)
      const edge = effect(streak, color, 2.58, start, (m, t) => {
        m.scale.z = start.distanceTo(end) * T.MathUtils.smoothstep(t, 0, 0.14)
        m.material.opacity = Math.min(1, 5 - 5 * t)
      })
      edge.rotation.set(0, Math.atan2(start.x - end.x, start.z - end.z), Math.PI / 2, 'YXZ')
      edge.material.blending = T.AdditiveBlending
      const seal = effect(ring, color, 2.58, start, (m, t) => {
        m.scale.setScalar(0.46 + 0.1 * Math.sin(24 * t))
        m.material.opacity = Math.min(1, 5 - 5 * t)
      })
      seal.rotation.x = -Math.PI / 2
      const beam = effect(shaft, color, 2.74, start, (m, t, camera) => {
        m.rotation.set(0, Math.atan2(camera.position.x - start.x, camera.position.z - start.z), 0)
        m.scale.x = T.MathUtils.smoothstep(t, 0.75, 0.81) * (1 - T.MathUtils.smoothstep(t, 0.81, 1))
      })
      beam.material.blending = T.AdditiveBlending
    }
  }
  // Draw a fractured surface once. A moving mask reveals the seams at impact.
  const cracks = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  let faultMap
  function fracture(at, radius, color) {
    if (!faultMap) {
      const tile = document.createElement('canvas')
      tile.width = tile.height = 1024
      const c = tile.getContext('2d')
      c.strokeStyle = c.shadowColor = '#fff'
      c.shadowBlur = 12
      const trace = (x, y, angle, depth) => {
        c.lineWidth = depth * 0.21
        c.beginPath()
        c.moveTo(x, y)
        const n = 3 + Math.random() * 5
        for (let i = 0; i < n; i++) {
          const a = angle + (Math.random() - 0.5) * 1.65
          x += Math.sin(a) * 9
          y += Math.cos(a) * 9
          c.lineTo(x, y)
        }
        c.stroke()
        if (depth <= 1) return
        trace(x, y, angle + Math.random() - 0.5, depth - 1)
        if (depth > 2 && Math.random() < 0.57) trace(x, y, angle + (Math.random() < 0.5 ? -1 : 1), depth - 2)
      }
      for (let i = 0; i < 21; i++) trace(512, 512, i * 0.3, 10)
      faultMap = new T.CanvasTexture(tile)
    }
    const age = { value: 0 }
    const ground = effect(cracks, color, 2.4, at, (_, t) => age.value = t)
    ground.position.y = 0.022
    ground.scale.setScalar(radius)
    ground.rotation.y = Math.random() * 6.28
    ground.material.blending = T.AdditiveBlending
    ground.material.map = faultMap
    ground.material.onBeforeCompile = shader => {
      shader.uniforms.age = age
      shader.vertexShader = 'varying vec3 world;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nworld = (modelMatrix*vec4(position,1.)).xyz;')
      shader.fragmentShader = 'uniform float age; varying vec3 world;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>', `
          if (length(world.xz)>13.97) discard;
          float r=2.*length(vMapUv-.5);
          float wave=age*3.1-r;
          float heat=max(0.,1.-abs(wave)*6.);
          diffuseColor.a=(.028+texture2D(map,vMapUv).a*.74)*(1.-smoothstep(.76,1.,r))
            *smoothstep(-.05,.08,wave)*(1.-smoothstep(.32,1.,age));
          diffuseColor.rgb*=2.2+3.4*heat;`)
    }
  }
  function number(at, value, crit) {
    const el = document.createElement('b')
    el.className = 'number' + (crit ? ' crit' : '')
    el.textContent = value
    document.querySelector('#markers').append(el)
    const pos = at.clone()
    pos.x += Math.random() * 0.56 - 0.28
    pos.y += 0.52
    list.push({
      el,
      life: 0.51,
      age: 0,
      step: (_, t, camera) => {
        project.copy(pos)
        project.y += 1.36 * Math.sqrt(t)
        project.project(camera)
        el.style.opacity = project.z > 1 ? 0 : Math.min(1, (1 - t) * 3)
        el.style.transform =
          'translate(' +
          ((1 + project.x) * innerWidth) / 2 +
          'px,' +
          ((1 - project.y) * innerHeight) / 2 +
          'px) translateX(-50%) scale(' +
          (1 + 0.48 * (1 - t) ** 7) +
          ')'
      },
    })
  }
  // Draw all airborne sparks in one call.
  const sparks = new T.InstancedMesh(shard, new T.MeshBasicMaterial(), 480)
  sparks.frustumCulled = false
  sparks.count = 0
  scene.add(sparks)
  const particles = []
  // Stretch the drops along their flight paths, then flatten them on the stone.
  const stains = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial(), 640)
  stains.frustumCulled = false
  stains.count = 0
  scene.add(stains)
  const drops = []
  const axis = new T.Vector3(0, 0, 1)
  function blood(at, from, heavy) {
    const yaw = Math.atan2(at.x - from.x, at.z - from.z)
    for (let i = 0; i < (heavy ? 26 : 13); i++) {
      const angle = yaw + (Math.random() - 0.5) * 2.8
      const speed = 0.6 + Math.random() ** 2 * (heavy ? 6.8 : 4.5)
      const velocity = new T.Vector3(Math.sin(angle) * speed, Math.random() * 5 - 1.8, Math.cos(angle) * speed)
      const pos = at.clone().addScaledVector(velocity, 0.065)
      const radius = 0.009 + Math.random() ** 2 * 0.034
      const color = new T.Color(i % 3 ? 0x6a0410 : 0xa60612)
      drops.push({ pos, velocity, color, radius, angle, life: 2 + Math.random() * 2 })
    }
    if (drops.length > stains.instanceMatrix.count) drops.splice(0, drops.length - stains.instanceMatrix.count)
  }
  function updateBlood(dt) {
    let count = 0
    for (const drop of drops) {
      const { pos, velocity, radius, angle, color } = drop
      drop.life -= dt
      if (drop.life <= 0) continue
      if (pos.y > 0) {
        velocity.y -= 19 * dt
        pos.addScaledVector(velocity, dt)
      }
      if (pos.y > 0) {
        scratch.quaternion.setFromUnitVectors(axis, project.copy(velocity).normalize())
        scratch.scale.set(radius, radius, radius * (1 + velocity.length() * 0.54))
      } else {
        if (pos.x ** 2 + pos.z ** 2 > 13.9 ** 2) continue
        pos.y = 0
        const size = radius * Math.min(1, drop.life)
        scratch.rotation.set(0, angle, 0)
        scratch.scale.set(1.8 * size, 0.007, size * (2 + 0.31 * Math.hypot(velocity.x, velocity.z)))
      }
      scratch.position.copy(pos)
      scratch.updateMatrix()
      stains.setMatrixAt(count, scratch.matrix)
      stains.setColorAt(count, color)
      drops[count++] = drop
    }
    drops.length = stains.count = count
    if (count) stains.instanceMatrix.needsUpdate = stains.instanceColor.needsUpdate = true
  }
  function scatter(pos, count = 10, color = aqua, power = 1) {
    for (let i = 0; i < count; i++) {
      const velocity = new T.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(power * (3 + Math.random() * 6))
      const rotation = new T.Quaternion().setFromUnitVectors(project.set(0, 0, 1), velocity.clone().normalize())
      particles.push({
        origin: pos.clone(),
        velocity,
        rotation,
        life: 0.22 + Math.random() * 0.3,
        age: 0,
        color: new T.Color(i % 3 ? color : white).multiplyScalar(2.6),
      })
    }
  }
  function update(dt, camera, showBlood = true) {
    if (!showBlood) drops.length = 0
    updateBlood(dt)
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i]
      f.age += dt
      if (f.age >= f.life) {
        if (f.mesh) {
          scene.remove(f.mesh)
          f.mesh.material.dispose()
        }
        f.el?.remove()
        list.splice(i, 1)
      } else f.step(f.mesh, f.age / f.life, camera)
    }
    let count = 0
    for (let i = particles.length - 1; i >= 0; i--) {
      const s = particles[i],
        t = (s.age += dt) / s.life
      if (t >= 1 || count >= 480) {
        particles.splice(i, 1)
        continue
      }
      scratch.position
        .copy(s.velocity)
        .multiplyScalar(s.age * (1 - 0.46 * t))
        .add(s.origin)
      scratch.position.y -= s.age ** 2 * 2
      scratch.quaternion.copy(s.rotation)
      scratch.scale.set(0.033, 0.033, 0.18).multiplyScalar(1 - t)
      scratch.updateMatrix()
      sparks.setMatrixAt(count, scratch.matrix)
      sparks.setColorAt(count++, s.color)
    }
    sparks.count = count
    sparks.instanceMatrix.needsUpdate = true
    if (count) sparks.instanceColor.needsUpdate = true
  }
  return { ripple, slash, scatter, blood, number, bolt, reflect, update, blink, guard, projectile, castGuide, fireRay, iceRing, wake, sigil, fracture }
}
