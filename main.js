import * as T from 'three'
import { shadow } from './arena.js'
import { createOutput } from './render.js'
import { blinkPoint, blinkProtection, spells } from './magic.js'
import { createHero } from './hero.js'
import { createGarden } from './garden.js'
import { createLandscape, realms } from './landscape.js'
import { enemy } from './enemies.js'
import { createEffects, bladeTrail, sound, hitSound } from './fx.js'
import { createUI } from './ui.js'
import { mixMusic, pauseMusic } from './music.js'

const canvas = document.querySelector('#world')
canvas.addEventListener('webglcontextcreationerror', () => {
  document.querySelector('#loading').textContent = 'Enable WebGL 2 to play Skyfall Arena.'
})
const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
const scene = new T.Scene()
scene.background = new T.Color(0x75c9f8)
scene.fog = new T.Fog(0xafe1f7, 22, 105)
const camera = new T.PerspectiveCamera(49, 1, 0.08, 450)
const texturesReady = new Promise(resolve => {
  T.DefaultLoadingManager.onLoad = resolve
})
const landscape = createLandscape(scene)
const garden = createGarden(scene)
const output = createOutput(renderer, scene, camera)
const kaede = createHero()
let hero = kaede, lyra
scene.add(hero.root)
const floorShadow = shadow(scene, 1.32)
const fx = createEffects(scene)
const trails = hero.tips.map(tip => bladeTrail(scene, tip))
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const pi = Math.PI
const clamp = T.MathUtils.clamp
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const bearing = (a, b) => Math.atan2(a.x - b.x, a.z - b.z)
const forward = yaw => v(-Math.sin(yaw), 0, -Math.cos(yaw))
const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
const ease = T.MathUtils.smoothstep
const dashTime = 0.2
const dashDistance = 5.3
const parryTime = 0.28
const guardTime = 0.8
const perfectTime = 0.12
const counterTime = 0.28
const victoryTime = 1.65
const transitionTime = 0.5
const campaign = [
  { realm: 0, duration: 25, limit: 11, mages: 2, brutes: 0, bossHP: 1950, damage: 135,
    name: 'Veyr, Lord of Ash', pattern: ['smash', 'jab', 'hook', 'jab'], tip: 'Jump over Ashfall.' },
  { realm: 5, duration: 30, limit: 13, mages: 3, brutes: 0, bossHP: 3100, damage: 175,
    name: 'Iria, Frost Oracle', pattern: ['bolt', 'veil', 'nova', 'spell'],
    rage: ['veil', 'nova', 'bolt', 'spell', 'bolt'], fan: 5, tip: 'Run inside the blue ring for Whiteout. Then escape the red circle.' },
  { realm: 3, duration: 35, limit: 15, mages: 3, brutes: 1, bossHP: 4100, damage: 205,
    name: 'Neris, Soul Binder', pattern: ['spell', 'bolt', 'hook'], rage: ['veil', 'hook', 'bolt', 'spell'], summons: true, tip: 'Use your ultimate when the mages appear.' },
  { realm: 4, duration: 40, limit: 17, mages: 4, brutes: 1, bossHP: 5200, damage: 240,
    name: 'Torun, Sun Titan', pattern: ['smash', 'jab', 'jab', 'hook'], rage: ['smash', 'nova', 'jab', 'hook'], echo: true, tip: 'Jump over both rings of Twin Quake.' },
  { realm: 1, duration: 45, limit: 19, mages: 4, brutes: 2, bossHP: 6600, damage: 275,
    name: 'Azra, Eclipse Sovereign', pattern: ['bolt', 'smash', 'hook', 'spell', 'jab'],
    rage: ['veil', 'smash', 'bolt', 'nova', 'spell', 'hook'], fan: 5, echo: true,
    tip: 'Jump over the fan. Watch for a second ring below half health.' },
]
const axisY = v(0, 1, 0)
const mobs = []
const shots = []
const game = { blood: true, levels: campaign.length }
const ui = createUI(game, reset, selectTalent, chooseHero, retryFight)
const input = ui.input
const focus = v()
let p,
  checkpoint,
  clock = 0,
  shake = 0,
  wide = 0,
  stopTime = 0

function enterRealm() {
  game.realm = game.stage.realm
  const realm = realms[game.realm]
  game.location = realm.name
  landscape.set(game.realm, game.duel ? 0.61 : 0)
  output.setLight(realm, game.duel)
}

function chooseHero(mage) {
  if (game.active) return
  p.mage = mage
  p.hp = p.max = mage ? 650 : 1000
  p.delay = mage ? 1.8 : 0.95
  scene.remove(hero.root)
  hero = mage ? (lyra ??= createHero(true)) : kaede
  scene.add(hero.root)
  ui.fighter(mage)
}

function reset() {
  pauseMusic(true)
  p = {
    level: 1,
    xp: 0,
    need: 80,
    talents: {},
    parryDelay: 0.45,
    frostDelay: 2.8,
    counterPower: 1,
    power: 1,
    crit: 0.1,
    reach: 0,
    charge: 1,
    aerial: 1,
    haste: 1,
  }
  Object.assign(game, {
    player: p,
    kills: 0,
    parries: 0,
    best: 0,
    elapsed: 0,
    active: false,
    screen: '',
  })
  chooseHero(hero !== kaede)
  beginFight(1, false)
}

function retryFight() {
  Object.assign(p, checkpoint.player)
  Object.assign(game, checkpoint.stats)
  beginFight(game.wave, game.duel)
}

function clearArena() {
  clearShots()
  for (const m of mobs) m.clear()
  mobs.length = 0
}

function beginFight(wave, duel) {
  clearArena()
  fx.update(5, camera)
  shake = wide = clock = stopTime = 0
  const stage = campaign[wave - 1]
  checkpoint = {
    player: { level: p.level, xp: p.xp, need: p.need },
    stats: { kills: game.kills, parries: game.parries, best: game.best, elapsed: game.elapsed },
  }
  Object.assign(p, {
    pos: v(0, 0, 4),
    yaw: 0,
    velocity: v(),
    landing: 0,
    vy: 0,
    jumps: 0,
    attack: null,
    stage: 0,
    gap: 0,
    airHits: 0,
    hp: p.max,
    energy: 100,
    combo: 0,
    chain: 0,
    history: [],
    rank: 'C',
    link: '',
    linkTime: 0,
    liftTime: 0,
    rushTime: 0,
    riposteTime: 0,
    perfect: false,
    victim: null,
    hurt: 0,
    safe: 0,
    dash: 0,
    parry: 0,
    counter: 0,
    parryCooldown: 0,
    casting: null,
    ray: 0,
    frost: 0,
    blizzard: 0,
    storm: null,
    cooldown: 0,
    shatter: 0,
    hunt: 0,
  })
  Object.assign(game, {
    wave,
    duel,
    stage,
    boss: null,
    yaw: 0,
    pitch: 0,
    viewYaw: 0,
    viewPitch: 0,
    tilt: 0,
    spawned: 0,
    remaining: duel ? 0 : stage.duration,
    defeated: 0,
    next: 0,
    spawnTime: 0.65,
    reveal: game.active ? 0.4 : 0,
    messageTime: 0,
    turn: null,
    outside: 0,
    manual: 0,
    ending: 0,
    orbit: 0,
    rush: 0,
  })
  enterRealm()
  ui.fight()
  focus.copy(p.pos)
  spawn(0, -6.35, true)
  if (duel) {
    game.boss = mobs[0]
    return
  }
  // Stagger the ranks to keep the back line visible between the front runners.
  for (const [x, z] of [
    [3.85, 0.72],
    [2, -3.15],
    [6.95, -2.62],
    [4.32, -6.75],
    [10.55, -6.4],
    [1.68, -11],
    [8.55, -9.12],
  ]) {
    if (game.spawned >= stage.limit - 4) break
    spawn(-x, z, true)
    spawn(x, z - 0.28, true)
  }
  spreadEnemies()
}

function spreadEnemies() {
  const spread = clamp((innerWidth / innerHeight) * 0.78 + 0.02, 0.25, 1)
  for (const m of mobs) m.pos.x = m.startX * spread
}

const talents = [
  ['Fury', 'Deal 22% more damage with all attacks.', 'star', () => (p.power += 0.22)],
  ['Tailwind', 'Reduce dash or blink recovery time by 25%.', 'dash', () => (p.delay *= 0.75), 3],
  ['Starfire', 'Add 15 percentage points to your critical hit chance.', 'star', () => (p.crit += 0.15), 5],
  ['Afterglow', 'Gain 35% more ultimate charge per hit.', 'burst', () => (p.charge += 0.35), 3],
]
const meleeTalents = [
  ['Quick Guard', 'Recover 20% faster after a missed parry.', 'parry', () => (p.parryDelay *= 0.8), 2],
  ['Reversal', 'Deal 50% more damage with counters.', 'parry', () => (p.counterPower += 0.5)],
  ['Long Reach', 'Extend your blade attacks by 0.5 meters.', 'launch', () => (p.reach += 0.5), 3],
  ['Sky Dance', 'Deal 50% more damage with air attacks and plunges.', 'jump', () => (p.aerial += 0.5)],
  ['Swift Edge', 'Increase slash speed by 15%.', 'slash', () => (p.haste += 0.15), 4],
]
const mageTalents = [
  ['Wildfire', 'Add 0.6 meters to fire and ice spell radii.', 'fire', () => (p.reach += 0.6), 3],
  ['Deep Winter', 'Reduce frost recovery time by 25%.', 'frost', () => (p.frostDelay *= 0.75), 3],
  ['Quick Cast', 'Increase Fire Ray and Blizzard speed by 15%.', 'star', () => (p.haste += 0.15), 4],
]
function levelUp() {
  p.level++
  p.xp -= p.need
  p.need += 35
  sound('level')
  fx.ripple(p.pos, 2, 0xffdb64)
  message('Power ' + p.level, 1.2)
}
function offerTalent() {
  const available = talents.concat(p.mage ? mageTalents : meleeTalents)
  const pool = available.filter(([name, , , , limit = Infinity]) => (p.talents[name] || 0) < limit)
  const options = []
  while (options.length < 3) options.push(...pool.splice(Math.floor(Math.random() * pool.length), 1))
  ui.show('talents', options)
}
function selectTalent([name, , , apply]) {
  apply()
  p.talents[name] = (p.talents[name] || 0) + 1
  beginFight(game.wave + 1, false)
  fx.ripple(p.pos, 3, 0xffdb64)
  fx.scatter(p.pos, 30, 0xffc149)
}
function message(text, duration = 1.6) {
  game.message = text
  game.messageTime = duration
}
function constrain(pos, radius = 13.25) {
  if (game.duel) radius -= 3
  const scale = radius / Math.hypot(pos.x, pos.z)
  if (scale < 1) {
    pos.x *= scale
    pos.z *= scale
  }
}
function waveKind(initial) {
  const { limit, mages, brutes } = game.stage
  // Place mages in the back row. Replace lost specialists without crowding out melee fighters.
  if (initial) return mobs.length < brutes ? 2 : mobs.length >= limit - 4 - mages ? 1 : 0
  if (mobs.filter(m => m.kind === 1).length < mages) return 1
  if (brutes && mobs.filter(m => m.kind === 2).length < brutes) return 2
  return 0
}
function spawn(x, z, initial = false) {
  const wave = game.wave
  const boss = game.duel && initial
  const kind = boss ? 2 : game.duel ? 1 : waveKind(initial)
  const m = enemy(scene, kind, boss ? wave : 0)
  const hp = boss ? game.stage.bossHP
    : Math.round((78 + 12 * (wave - 1) + 1.15 * (wave - 1) ** 2) * [1, 0.8, 2.3][kind])
  Object.assign(m, {
    pos: m.root.position,
    startX: x,
    hp,
    max: hp,
    vy: 0,
    knock: v(),
    wait: 0.34 + Math.random() * 0.54,
    speed: (3.45 + 0.18 * wave) * [1, 1.14, 0.87][kind],
    flank: game.spawned % 2 ? -1 : 1,
    velocity: v(),
    forwardSpeed: 0,
    sideSpeed: 0,
    recovery: 0,
    move: '',
    frozen: 0,
    chill: 0,
    hook: game.spawned % 2 === 1,
    shock: 0,
    wind: 0,
    stun: 0,
    hurt: 0,
    phase: Math.random() * pi * 2,
    entry: initial ? 0 : 0.58,
    delay: 0,
  })
  if (boss) Object.assign(m, { guard: 100, open: 0, sequence: 0, wait: 0.85, speed: 4.4 + wave * 0.3,
    retreat: 0, flight: 0, summons: 0 })
  m.pos.set(x, 0, z)
  m.root.rotation.y = bearing(m.pos, p.pos)
  m.label = ['Brawler', 'Mage', '✦ Brute'][kind]
  m.tag.classList.toggle('caster', kind === 1)
  m.tag.classList.toggle('elite', kind === 2)
  if (!initial) fx.ripple(m.pos, 1.5, 0xc46bff, 0.64)
  mobs.push(m)
  game.spawned++
}
function waveUpdate(dt) {
  if (game.next > 0) {
    game.next -= dt
    if (game.next <= 0) beginFight(game.wave, true)
    return
  }
  if (!game.remaining) {
    for (const m of mobs) fx.scatter(m.pos, 12, 0xc46bff)
    clearArena()
    p.casting = p.storm = null
    game.next = victoryTime + transitionTime
    resetCombo()
    message('Wave survived', victoryTime)
    return
  }
  const slots = game.stage.limit - mobs.length
  game.spawnTime -= dt
  if (mobs.length < 5) game.spawnTime = Math.min(game.spawnTime, 0.18)
  if (slots > 0 && game.spawnTime <= 0) {
    const n = Math.min(slots, Math.max(10 - mobs.length, 5))
    let angle = Math.random() * 2 * pi
    for (let i = 0; i < n; i++) {
      const r = i % 2 ? 11.1 : 13
      let x, z
      do {
        angle += 2.4
        x = Math.sin(angle) * r
        z = Math.cos(angle) * r
      } while ((p.pos.x - x) ** 2 + (p.pos.z - z) ** 2 < 36)
      spawn(x, z)
    }
    game.spawnTime = 1.37 - 0.045 * game.wave
  }
}
function target(direction, range, airborne = p.mage, preferCaster = false) {
  const aimed = direction.lengthSq() > 0
  const facing = aimed ? direction : forward(p.yaw)
  let nearest, caster, score = Infinity, casterScore = Infinity
  for (const m of mobs) {
    const height = Math.abs(m.pos.y - p.pos.y)
    if (m.entry > 0.14 || (!airborne && height > 2.15)) continue
    const to = m.pos.clone().sub(p.pos).setY(0)
    const d = to.length()
    const dot = facing.dot(to.normalize())
    if (d > range || (aimed && dot < -0.15)) continue
    const cost = d + height - dot * 1.45 - (m === p.victim && !aimed ? 2 : 0)
    if (preferCaster && m.kind === 1 && cost < casterScore) {
      caster = m
      casterScore = cost
    }
    if (cost < score) {
      score = cost
      nearest = m
    }
  }
  return caster || nearest
}

const cuts = ['cut1', 'cut2', 'spin']
const airCuts = ['air', 'air2', 'air3']
const attacks = {
  cut1: { impact: 0.06, length: 0.34, damage: 18 },
  cut2: { impact: 0.065, length: 0.35, damage: 20 },
  spin: { impact: 0.11, length: 0.55, damage: 44, name: 'Reaper' },
  rush: { impact: 0.06, length: 0.36, damage: 32, name: 'Rush' },
  riposte: { impact: 0.065, length: 0.43, damage: 64, name: 'Riposte' },
  lunge: { length: 0.58, damage: 16, name: 'Lunge' },
  rise: { impact: 0.085, length: 0.38, damage: 11, name: 'Rising Cut' },
  air: { impact: 0.05, length: 0.29, damage: 11 },
  air2: { impact: 0.06, length: 0.31, damage: 13, name: 'Sky Dance' },
  air3: { impact: 0.095, length: 0.46, damage: 32, name: 'Skyfall' },
  dive: { damage: 16 },
}

function resetCombo() {
  p.combo = p.chain = p.linkTime = p.liftTime = p.rushTime = p.riposteTime = p.gap = 0
  p.victim = null
  p.history.length = 0
  p.rank = 'C'
}

// Count each connected move once for style and charge, even if it hits a crowd.
function recordMove(family, name) {
  p.chain = 2.7
  const varied = p.history.length && p.history.at(-1) !== family
  p.history.push(family)
  if (p.history.length > 6) p.history.shift()
  p.rank = ['C', 'B', 'A', 'S', 'SS'][Math.min(4, new Set(p.history).size - 1)]
  const charge = family === 'burst' ? 0 : family === 'parry' ? (p.perfect ? 25 : 15) : varied ? 10 : 4
  p.energy = Math.min(100, p.energy + charge * p.charge)
  if (name) {
    p.link = name
    p.linkTime = 0.95
  }
}

// Return false only while an input can still be used in the next few frames.
function begin(type, direction) {
  const a = p.attack
  if (p.mage && type !== 'dash' && type !== 'jump') return beginSpell(type, direction)
  if (type === 'burst') {
    if (p.energy < 100) return true
    const victim = game.boss || target(direction, Infinity, true) || target(v(), Infinity, true)
    if (!victim) return false
    startUltimate(victim)
    return true
  }
  if (type === 'dash') {
    if (p.cooldown > 0) return p.cooldown > 0.15
    p.cooldown = p.delay
    p.attack = null
    if (p.mage) {
      cancelBlizzard()
      blink(direction)
      return true
    }
    if (p.parry) p.parryCooldown = p.parryDelay
    p.parry = p.counter = p.liftTime = p.gap = 0
    p.safe = Math.max(p.safe, 0.32)
    p.dash = dashTime
    p.rushTime = dashTime + 0.32
    p.vy = Math.max(p.vy, 0)
    p.dodge = direction.lengthSq() ? direction.clone().normalize() : forward(game.viewYaw - pi / 2)
    p.yaw = bearing(v(), p.dodge)
    fx.wake(p.pos, p.dodge, dashDistance)
    sound('dash')
    return true
  }
  if (type === 'parry') {
    if (p.parry) return true
    if (p.parryCooldown > 0) return p.parryCooldown > 0.12
    if (p.dash > 0.08) return false
    p.attack = p.casting = null
    p.dash = p.counter = p.liftTime = p.rushTime = p.riposteTime = p.gap = 0
    p.parry = guardTime
    const threat = mobs.reduce((first, m) => (m.wind && (!first || m.wind < first.wind) ? m : first), null)
    if (threat) p.yaw = bearing(p.pos, threat.pos)
    sound('guard')
    fx.ripple(p.pos, 1.24, 0xffdc5d, parryTime)
    return true
  }
  if (p.parry || p.counter > 0.17 || p.dash > (type === 'slash' ? 0.065 : 0)) return false
  if (a && !p.mage) {
    if (!a.connected || a.type === 'dive') return false
    // Lunge links into a slash, but a second lunge has to wait for recovery.
    if (a.type === 'lunge') {
      if (type !== 'slash' || a.age < a.impact + 0.08) return false
    } else {
      const follow = type === 'slash' ? (a.length - a.impact) * 0.61 : 0.065
      if (a.age < a.impact + follow) return false
    }
  }
  p.counter = 0
  const air = p.jumps > 0
  if (!air && p.liftTime && (type === 'jump' || type === 'launch')) type = 'rise'
  if (type === 'jump') {
    if (p.jumps >= 2) return true
    cancelBlizzard()
    p.jumps++
    p.gap = 0
    p.attack = null
    p.vy = p.jumps === 1 ? 9.8 : 8.6
    fx.ripple(p.pos, 1.03)
    sound('jump')
    return true
  }
  if (type === 'launch') {
    type = air ? 'dive' : 'lunge'
    if (air) p.vy = -24
  } else if (type === 'slash') {
    if (p.riposteTime) type = 'riposte'
    else if (p.rushTime) type = 'rush'
    else if (air) {
      if (p.airHits >= airCuts.length) return true
      type = airCuts[p.airHits]
    } else {
      if (!p.gap) p.stage = 0
      type = cuts[p.stage++ % cuts.length]
      p.gap = 0.82
    }
  }
  const grounded = cuts.includes(type)
  const aerial = airCuts.includes(type)
  if (!grounded) p.gap = 0
  const speed = grounded || aerial ? p.haste : 1
  const move = attacks[type]
  const lunge = type === 'lunge'
  let victim
  if (type !== 'dive') {
    victim = target(game.duel ? v() : direction, lunge ? 12 : 5.2 + p.reach)
    if (victim) p.yaw = bearing(p.pos, victim.pos)
    else if (direction.lengthSq()) p.yaw = bearing(v(), direction)
    sound('swing')
  }
  const perfect = type === 'riposte' && p.perfect
  const meteor = type === 'dive' ? p.airHits : 0
  const gap = victim ? distance(p.pos, victim.pos) - (game.duel ? 1.94 : 1.5) : 0
  const advance = victim ? clamp(gap, 0, lunge ? 10 : 2.4) : lunge ? 1.65 : 0
  const impact = type === 'dive' ? Math.max(0.01, p.pos.y / 24) :
    lunge ? 0.1 + advance * 0.022 : move.impact / speed
  if (advance > 2) fx.wake(p.pos, forward(p.yaw), advance)
  p.attack = {
    type,
    aerial,
    grounded,
    meteor,
    perfect,
    victim,
    name: meteor ? 'Meteor' : perfect ? 'Perfect Riposte' : move.name,
    age: 0,
    length: type === 'dive' ? impact + 0.29 : move.length / speed,
    impact,
    hit: false,
    advance,
  }
  p.liftTime = p.rushTime = p.riposteTime = 0
  return true
}

function attackPower() {
  return (1 + (p.level - 1) * 0.055) * p.power
}

// Three fighters orbit the same target. Use simulation time for sound, damage and poses.
const beats = [0.34, 0.62, 0.87, 1.09, 1.28, 1.44, 1.57, 2.19]
function startUltimate(m) {
  const axis = bearing(p.pos, m.pos)
  // The target camera uses yaw as an offset from the line of attack.
  if (!game.duel) game.yaw = game.pitch = game.manual = 0
  p.attack = { type: 'burst', victim: m, axis, start: p.pos.clone(), age: 0, impact: beats.at(-1), length: 2.72, beat: 0 }
  game.turn = null
  p.casting = p.victim = null
  p.hurt = p.gap = p.linkTime = p.rushTime = p.riposteTime = 0
  p.parry = p.counter = p.dash = p.energy = p.vy = p.jumps = p.liftTime = p.airHits = 0
  p.velocity.set(0, 0, 0)
  stun(m, 0.6)
  m.knock.set(0, 0, 0)
  m.shock = m.vy = 0
  clearShots()
  fx.sigil(m.pos, axis)
  sound('summon')
}

function ultimate(dt, a) {
  const m = a.victim
  const t = a.age += dt
  if (t < a.length - 0.22) input.queue.length = 0
  const rise = ease(t, 0.58, 1.84), plunge = ease(t, 1.94, a.impact)
  const angle = a.axis + 2 * pi * ease(t, 0.29, 1.89)
  a.radius = 2.16 + 0.88 * rise - plunge
  a.echo = ease(t, 0.19, 0.4) * (1 - ease(t, a.impact, a.impact + 0.21))
  p.yaw = angle
  p.pos.copy(m.pos).addScaledVector(forward(angle), -a.radius)
  p.pos.y = (3.4 * rise + 0.32 * Math.sin(pi * ease(t, 0.25, 0.93))) * (1 - plunge)
  p.pos.lerp(a.start, 1 - ease(t, 0, 0.33))
  p.vy = t < 1.84 ? 5 : -15
  m.pos.y = Math.max(0, m.pos.y - dt * 6)
  m.hurt = Math.max(0, m.hurt - dt)
  if (!a.hit && t >= beats[a.beat]) {
    a.beat++
    a.hit = a.beat === beats.length
    if (a.hit) {
      // Keep the wave attacks' area damage on the final beat.
      const radius = game.duel ? 8 : 8.6
      for (let i = mobs.length - 1; i >= 0; i--) {
        const other = mobs[i]
        if (other === m || other.entry > 0.14 || distance(m.pos, other.pos) > radius + other.size * 0.23) continue
        const crit = Math.random() < p.crit
        const force = 104 * attackPower() * (crit ? 1.8 : 1)
        stun(other, 0.36)
        other.knock.copy(other.pos).sub(m.pos).setY(0).normalize().multiplyScalar(19 / other.size)
        hitEnemy(other, Math.round(force), crit, true)
      }
      fx.fracture(m.pos, 8, 0xffc33f)
      fx.ripple(m.pos, radius, 0xffcd6f, 0.52)
      fx.scatter(m.pos, 100, 0xffc240, 2)
      shake = 0.38
      stopTime = 0.095
      p.landing = 1
      recordMove('burst', 'Solar Trinity')
      sound('burst')
    } else {
      fx.slash(m.pos, angle, 'spin', 3.2)
      shake = 0.073
    }
    hitSound('blade', a.hit)
    // Keep the target alive until the last hit.
    hitEnemy(m, a.hit ? 260 : Math.min(m.hp - 1, 18), a.hit, true)
  }
  if (t >= a.length) {
    p.attack = null
    p.vy = 0
    p.safe = 0.4
    p.landing = 0
    if (game.duel) m.wait = 0.8
    else {
      game.viewYaw += game.yaw
      game.yaw = game.viewYaw
      game.orbit = 0
    }
    constrain(p.pos)
  }
}

function hitEnemy(m, force, crit, guarded = false, ultimate = p.attack?.type === 'burst', guardDamage = force * 0.48) {
  if (m === game.boss) {
    if (!ultimate) {
      if (m.open) force = Math.round(force * 1.4)
      else if (!guardDamage) force = Math.round(force * 0.25)
      else {
        m.guard = Math.max(0, m.guard - (p.counter ? p.perfect ? 100 : 55 : guardDamage))
        if (!m.guard) {
          m.open = 2.35
          m.shock = 0
          stun(m, 1.15)
          fx.ripple(m.pos, 3.4, 0xffc457)
          sound('break')
          stopTime = 0.11
        } else force = Math.round(force * 0.62)
      }
    }
    const contact = m.pos.clone().lerp(p.pos, Math.min(0.43, 0.76 / distance(m.pos, p.pos)))
    contact.y = m.pos.y + 1.52
    fx.scatter(contact, crit || force >= 40 ? 30 : 14, p.mage ? 0xa581ff : 0xffae33, 1.2)
  }
  if (!ultimate && !p.mage) stopTime = Math.max(stopTime, force >= 30 ? 0.063 : 0.034)
  m.hp -= force
  // At half health, leave the first stagger before a single combo skips phase two.
  if (m === game.boss && game.stage.rage && m.hp > 0 && m.hp < m.max / 2 && m.hp + force >= m.max / 2) {
    if (m.open) recoverGuard(m, m.open)
    m.guard = 100
    message('Enraged', 0.9)
  }
  m.hurt = 0.16
  const at = m.pos.clone()
  at.y += m.size
  if (m !== game.boss && !ultimate && (crit || m === p.attack?.victim || !p.attack)) fx.number(at, force, crit)
  if (guarded || crit) fx.scatter(at, 8, 0xffb134, 0.78)
  if (!guarded && game.blood) fx.blood(at, p.pos, m.hp <= 0 || crit)
  p.chain = 2.7
  game.best = Math.max(game.best, ++p.combo)
  if (m.hp > 0) return
  if (m === game.boss) {
    m.hp = m.wind = m.shock = m.stun = m.guard = m.recovery = 0
    game.ending = 2.65
    p.attack = p.casting = null
    input.queue.length = 0
    stopTime = 0.155
    sound('break')
    return
  }
  p.xp += [5, 7, 14][m.kind]
  game.kills++
  game.defeated++
  mobs.splice(mobs.indexOf(m), 1)
  m.clear()
}

function stun(m, duration) {
  m.stun = Math.max(duration, m.frozen)
  m.wind = m.recovery = 0
  m.velocity.set(0, 0, 0)
}

function strike(a) {
  a.hit = true
  const { type, grounded, aerial, meteor, perfect } = a
  const lift = type === 'rise',
    spin = type === 'spin',
    slam = type === 'air3',
    dive = type === 'dive',
    riposte = type === 'riposte',
    sweep = spin || type === 'rush',
    light = (grounded && !spin) || type === 'lunge' || (dive && !meteor)
  let reach = (riposte ? 4.3 : sweep ? 3.55 : 2.73) + p.reach
  if (dive) reach = meteor ? 3.8 + meteor * 0.5 : 2.4
  if (dive) {
    fx.ripple(p.pos, reach, 0x9fcee0, 0.37)
    fx.scatter(p.pos, light ? 12 : 42, 0xffb56e, light ? 0.6 : 1.7)
    if (meteor) fx.slash(p.pos, p.yaw, 'spin', reach)
  } else fx.slash(p.pos, p.yaw, type, reach)
  const facing = forward(p.yaw)
  const power = attackPower() * (aerial || dive ? p.aerial : 1)
  const damage = meteor ? 48 + 12 * meteor : attacks[type].damage * (perfect ? 1.65 : 1)
  let blocked = false
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i]
    if (type === 'lunge' && m !== a.victim) continue
    const to = m.pos.clone().sub(p.pos).setY(0)
    if (m.entry > 0.15 || to.length() > reach + 0.23 * m.size) continue
    if (!dive && Math.abs(m.pos.y - p.pos.y) > 2.15) continue
    to.normalize()
    if (!dive && !sweep && to.dot(facing) < (grounded ? 0.1 : -0.12)) continue
    a.connected = true
    const crit = Math.random() < p.crit
    const guarded = m === game.boss ? !lift && !m.open && !m.recovery && (!m.pos.y || !!m.wind || m.retreat) :
      m.kind === 2 && !m.pos.y && !lift && !meteor && !riposte
    if (guarded) blocked = true
    const force = Math.round(damage * power * (crit ? 1.8 : 1) * (guarded && m !== game.boss ? 0.6 : 1))
    if (!guarded && (!light || !m.wind)) stun(m, lift ? 0.93 : light ? 0.14 : 0.36)
    if (lift && !guarded) m.vy = 10.6
    if (aerial && m.pos.y > 0) m.vy = slam ? -13 : 3.35
    if (dive) m.pos.y = m.vy = 0
    const push = guarded || m.wind ? 0 : spin || meteor ? 10 : aerial || lift ? 0.7 : 2
    if (!m.retreat) m.knock.copy(to).multiplyScalar(push / m.size)
    // Basic cuts punish recovery. A wind-up requires a dodge, parry or special attack.
    hitEnemy(m, force, crit, guarded, false, grounded && guarded ? 0 : undefined)
    if (m.hp > 0 && (m === a.victim || !p.victim || p.victim.hp <= 0)) p.victim = m
  }
  if (a.connected) {
    if (lift) {
      p.vy = 10.6
      p.jumps = 1
    } else if (aerial && p.jumps) {
      p.airHits++
      p.vy = slam ? 0.5 : 3.35
    }
    if (!p.jumps && (grounded || type === 'rush' || riposte) &&
      (!game.duel || game.boss.open || game.boss.recovery)) p.liftTime = 0.52
    recordMove(grounded ? 'cut' : aerial && !slam ? 'air' : type, a.name)
    const heavy = spin || slam || meteor || riposte
    shake = heavy ? 0.075 : 0.023
    hitSound(blocked ? 'metal' : 'blade', heavy)
  } else if (dive) sound('land')
}

function blink(direction) {
  const to = blinkPoint(p.pos, direction, game.viewYaw, mobs, game.duel ? 10.25 : 13.25, shots, boltSpeed)
  p.safe = Math.max(p.safe, blinkProtection)
  p.hunt = 2
  fx.blink(p.pos, to)
  p.pos.copy(to)
  p.velocity.set(0, 0, 0)
  focus.lerp(to, 0.85)
  sound('blink')
}

function cancelBlizzard() {
  if (!p.casting) return
  p.casting = null
  p.blizzard = 1.2
}

function beginSpell(id, direction) {
  if (p.casting) return id !== 'slash' || p.casting.progress < 0.75
  if (id === 'launch') {
    if (p.frost) return p.frost > 0.12
    p.frost = p.frostDelay
    const radius = spells.frost.radius + p.reach
    for (let i = shots.length - 1; i >= 0; i--) {
      const shot = shots[i]
      if (shot.returnDamage || distance(shot.pos, p.pos) > radius) continue
      fx.scatter(shot.pos, 14, spells.frost.color)
      scene.remove(shot.mesh)
      shots.splice(i, 1)
    }
    releaseSpell('frost')
  } else if (id === 'burst') {
    if (p.energy < 100) return true
    if (!target(v(), Infinity)) return false
    releaseSpell('tempest')
  } else if (id === 'parry') {
    if (p.jumps) return true
    if (p.blizzard) return p.blizzard > 0.12
    const chilled = !direction.lengthSq() && mobs.find(m => m.chill > 0)
    const victim = chilled || target(direction, Infinity, true, !direction.lengthSq()) || target(v(), Infinity)
    if (!victim) return false
    p.attack = null
    p.velocity.set(0, 0, 0)
    p.casting = { victim, progress: 0 }
    p.blizzard = spells.blizzard.cooldown
  } else {
    if (p.ray || p.attack) return false
    const victim = (p.shatter && (game.boss || mobs.find(m => m.frozen))) || target(v(), spells.ray.range, true, p.hunt > 0)
    if (!victim) return false
    p.yaw = bearing(p.pos, victim.pos)
    p.ray = spells.ray.interval / p.haste
    releaseSpell('ray', victim)
  }
  return true
}

function updateMagic(dt) {
  const c = p.casting
  if (c) {
    // Keep the last marked point if the target dies before the cast ends.
    p.yaw = bearing(p.pos, c.victim.pos)
    if ((c.progress += dt * p.haste / spells.blizzard.cast) >= 1) {
      p.casting = null
      p.storm = { center: c.victim.pos.clone().setY(0), pulses: 5, wait: 0, counted: false }
      sound('frost')
    }
  }
  const storm = p.storm
  if (storm && (storm.wait -= dt) <= 0) {
    spellHit('blizzard', storm.center, storm)
    storm.wait += 0.55
    if (!--storm.pulses) p.storm = null
  }
}

function releaseSpell(type, victim) {
  p.attack = { type, victim, age: 0, hit: true, impact: 0.04, length: 0.24 / p.haste }
  if (type === 'tempest') {
    p.energy = 0
    fx.fracture(p.pos, 9, spells.tempest.color)
    sound('burst')
  } else sound(type === 'ray' ? 'fire' : 'frost')
  spellHit(type, p.pos)
}

function spellHit(type, center, storm) {
  const spell = spells[type]
  const ray = type === 'ray', ultimate = type === 'tempest'
  const axis = ray && forward(p.yaw)
  const finisher = ray && p.shatter > 0
  const radius = ((spell.radius || 0) + p.reach) * (finisher ? 2 : 1)
  if (finisher) p.shatter = 0
  if (ray) fx.fireRay(center, axis, spell.range, radius)
  else if (!ultimate) fx.iceRing(center, radius, spell.color)
  let hits = 0, combo = false
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i]
    if (m.entry > 0.14) continue
    if (ray) {
      const dx = m.pos.x - center.x, dz = m.pos.z - center.z
      const along = dx * axis.x + dz * axis.z
      if (along < 0 || along > spell.range || Math.abs(dx * axis.z - dz * axis.x) > radius + m.size * 0.23) continue
    } else if (ultimate) fx.bolt(m.pos, true)
    else if (distance(center, m.pos) > radius + m.size * 0.23) continue
    const crit = Math.random() < p.crit
    // A guarded boss can be chilled, but cannot be immobilized.
    if (type === 'frost') m.chill = 2
    const surge = storm?.pulses === 5 && m.chill > 0
    if (surge) {
      m.chill = 0
      p.shatter = 2.5
      combo = true
    }
    if (finisher || surge) fx.scatter(m.pos, 22, spells.frost.color)
    const guarded = m === game.boss && !m.open
    if (!guarded && !ray) {
      if (spell.freeze) m.frozen = Math.max(m.frozen, spell.freeze)
      stun(m, 0.32)
      if (type === 'frost') m.knock.copy(m.pos).sub(p.pos).setY(0).normalize().multiplyScalar(15 / m.size)
    }
    const bonus = finisher ? 5 : surge || (ray && m.frozen) ? 2 : 1
    // Tempest has fixed boss damage, as does Solar Trinity.
    const power = ultimate && m === game.boss ? 1 : attackPower()
    const damage = spell.damage * power * (crit ? 1.8 : 1) * bonus
    const guardDamage = finisher ? 55 : ray ? 0 : surge ? 30 : storm ? 10 : 20
    hitEnemy(m, Math.round(damage), crit, guarded, ultimate, guardDamage)
    hits++
  }
  if (!hits) return
  hitSound(ray ? 'fire' : ultimate ? 'lightning' : 'ice', finisher || combo || ultimate)
  if (combo) message('Shatter ready', 0.8)
  if (finisher && game.message === 'Shatter ready') game.messageTime = 0
  if (!storm?.counted) recordMove(ultimate ? 'burst' : type, finisher ? 'Shatter' : spell.name)
  if (storm) storm.counted = true
  shake = ultimate ? 0.32 : ray && !finisher ? 0.012 : 0.035
}

const boltSpeed = 11
const boltLock = 0.36
const fanAngle = 0.26
function shoot(from, yaw, caster) {
  const dir = forward(yaw)
  const mesh = fx.projectile()
  const pos = mesh.position.copy(from).addScaledVector(dir, 0.55)
  pos.y += 1.05
  shots.push({ pos, dir, caster, mesh, life: 2.2, eta: Infinity })
}

function clearShots() {
  for (const s of shots) scene.remove(s.mesh)
  shots.length = 0
}

function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]
    const { caster, pos, dir, mesh } = s
    // Enemy shots keep their launch heading. A reflection follows its original caster.
    const hostile = !s.returnDamage
    if (!hostile && caster.hp > 0) {
      dir.copy(caster.pos).sub(pos)
      dir.y += caster.size
      dir.normalize()
    }
    pos.addScaledVector(dir, dt * (hostile ? boltSpeed : 26))
    mesh.rotation.set(Math.asin(clamp(dir.y, -1, 1)), Math.atan2(-dir.x, -dir.z), mesh.rotation.z + dt * 9, 'YXZ')
    s.life -= dt
    if (hostile) {
      const dx = p.pos.x - pos.x, dz = p.pos.z - pos.z
      const ahead = dx * dir.x + dz * dir.z
      const side = dx * dir.z - dz * dir.x
      const r = moves.bolt.radius
      const onPath = ahead > 0 && Math.abs(side) <= r && p.pos.y < 1.15
      s.eta = onPath ? (ahead - Math.sqrt(r * r - side * side)) / boltSpeed : Infinity
      if (s.eta <= parryTime && !s.warned) {
        s.warned = true
        sound('warning')
      }
      if (p.pos.y < 1.15 && dx * dx + dz * dz <= r * r) {
        damagePlayer(caster, s)
        if (!s.returnDamage) s.life = 0
      }
    } else {
      const hit = mobs.find(m => m.entry <= 0.14 && Math.abs(pos.y - m.pos.y - m.size) <= m.size &&
        distance(pos, m.pos) <= 0.55 * m.size + 0.26 &&
        (caster.hp <= 0 || m === caster))
      if (hit) {
        stun(hit, 0.9)
        hitEnemy(hit, s.returnDamage, s.perfect)
        fx.scatter(pos, 24, 0xffcb45)
        hitSound('lightning', s.perfect)
        s.life = 0
      }
    }
    if (s.life <= 0 || pos.x ** 2 + pos.z ** 2 > 16 ** 2) {
      scene.remove(mesh)
      shots.splice(i, 1)
    }
    if (game.screen || game.ending) return
  }
}

function playerUpdate(dt) {
  const dir = v(input.x, 0, input.z).clampLength(0, 1).applyAxisAngle(axisY, game.viewYaw)
  for (const key of [
    'gap',
    'cooldown',
    'hunt',
    'shatter',
    'safe',
    'chain',
    'linkTime',
    'rushTime',
    'riposteTime',
    'liftTime',
    'ray',
    'frost',
    'blizzard',
    'parryCooldown',
    'counter',
  ])
    p[key] = Math.max(0, p[key] - dt)
  if (p.parry) {
    p.parry = Math.max(0, p.parry - dt)
    if (!input.held.has('parry') && p.parry <= guardTime - parryTime) p.parry = 0
    if (!p.parry) p.parryCooldown = p.parryDelay
  }
  if (!p.chain && p.history.length) resetCombo()
  if (!p.gap && !p.liftTime && !p.jumps && !p.riposteTime) p.victim = null
  p.hurt = Math.max(0, p.hurt - dt * 3)
  p.landing = Math.max(0, p.landing - dt * 5)
  const command = input.queue[0]
  if (command) {
    command.wait -= dt
    if (command.wait <= 0 || begin(command.id, dir)) input.queue.shift()
  } else if (input.held.has('slash')) begin('slash', dir)
  if (p.attack?.type === 'burst') return
  if (p.mage && !game.ending) updateMagic(dt)
  if (game.ending) return

  const guarding = p.parry || p.counter
  if (!p.attack && !p.dash && !guarding && !p.casting && !(p.ray && input.held.has('slash'))) {
    if (game.duel && !dir.lengthSq()) p.yaw = bearing(p.pos, game.boss.pos)
    else if (dir.lengthSq()) p.yaw = bearing(v(), dir)
  }
  const response = p.dash || p.velocity.dot(dir) <= 0 ? 28 : p.pos.y ? 12 : 19
  const speed = p.casting ? 0 : guarding ? 1.25 : p.attack && !p.mage ? 3.5 : 6.5
  p.velocity.lerp(dir.multiplyScalar(speed), 1 - Math.exp(-response * dt))
  if (p.dash > 0) {
    const start = ease(p.dash, 0, dashTime)
    p.dash = Math.max(0, p.dash - dt)
    p.pos.addScaledVector(p.dodge, dashDistance * (start - ease(p.dash, 0, dashTime)))
    fx.scatter(p.pos.clone().add(v(0, 0.66, 0)), 2, 0xb9c4d2, 0.51)
  } else {
    p.pos.addScaledVector(p.velocity, dt)
    p.vy -= 24 * dt
    p.pos.y = Math.max(0, p.pos.y + p.vy * dt)
    if (!p.pos.y) {
      if (p.vy < -4) {
        p.landing = Math.min(1, -p.vy / 12)
        if (p.attack?.type !== 'dive') {
          fx.scatter(p.pos, 9, 0xcdf9ff, 0.37)
          sound('land')
        }
      }
      p.vy = p.jumps = p.airHits = 0
    }
  }
  const a = p.attack
  if (a) {
    a.age += dt
    if (a.advance && a.age - dt < a.impact) {
      const travel = ease(a.age, 0, a.impact) - ease(a.age - dt, 0, a.impact)
      p.pos.addScaledVector(forward(p.yaw), a.advance * travel)
    }
    if (!a.hit && (a.type === 'dive' ? !p.pos.y : a.age >= a.impact)) strike(a)
    if (a.age >= a.length && a.hit) p.attack = null
  }
  constrain(p.pos)
}

function damagePlayer(m, shot) {
  if (p.parry > 0 && (shot || !moves[m.move].zone)) {
    game.parries++
    p.perfect = p.parry >= guardTime - perfectTime
    p.parry = p.parryCooldown = 0
    p.safe = Math.max(p.safe, p.perfect ? 0.52 : 0.34)
    p.counter = counterTime
    p.yaw = bearing(p.pos, m.pos)
    p.riposteTime = 0.72
    p.victim = m
    shake = 0.09
    sound(p.perfect ? 'perfect' : 'parry')
    fx.reflect(p.pos, shot ? shot.pos.clone().setY(p.pos.y) : m.pos, shot?.mesh)
    recordMove('parry', p.perfect ? 'Perfect Reflect' : 'Reflect')
    const power = attackPower() * p.counterPower
    const damage = Math.round(moves[shot ? 'bolt' : m.move].reflect * power * (p.perfect ? 1.6 : 1))
    if (shot) {
      shot.returnDamage = damage
      shot.perfect = p.perfect
      shot.life = 1.6
      shot.dir.negate()
      return
    }
    stun(m, 0.92)
    m.shock = 0
    m.knock.copy(forward(p.yaw)).multiplyScalar(3 / m.size)
    hitEnemy(m, damage, p.perfect)
    return
  }
  if (p.safe > 0) return
  const move = shot ? 'bolt' : m.move
  const base = m === game.boss ? game.stage.damage : 74 + 6 * game.wave
  const damage = base * moves[move].power
  p.hp = Math.max(0, p.hp - Math.round(damage))
  p.safe = game.duel ? 1.4 : 1.1
  p.hurt = 1
  if (p.casting) {
    cancelBlizzard()
    message('Cast interrupted', 0.8)
  }
  if (game.duel) {
    stopTime = 0.085
    p.attack = null
    p.velocity.copy(shot ? shot.dir : forward(m.aim)).multiplyScalar(24)
    p.vy = 4
    p.jumps = 1
  }
  resetCombo()
  shake = 0.12
  sound('hurt')
  if (game.blood) fx.blood(p.pos.clone().add(v(0, 1, 0)), m.pos, true)
  if (!p.hp) {
    sound('death')
    ui.show('end')
  } else if (p.hp <= 300) message(p.hp + ' HP left', 1)
}
function pursue(m, dir, dist, dt, spread) {
  // Sprint from the rim, then weave in and out while another fighter attacks.
  const heavy = m.kind === 2
  const beat = Math.cos(clock * (heavy ? 2.8 : 4.5) + m.phase)
  const orbit = 1.85 * m.size + spread * (1 + Math.cos(clock * 2.1 + m.phase))
  const gap = m.kind === 1 || (m === game.boss && game.wave === 2) ? 8 : m.wait > 0 ? 3.6 : orbit
  const approach = clamp((dist - gap) * 0.8, -0.75, 1)
  const chase = ease(dist, gap + 0.25, gap + 2.6)
  const lead = (dir.x * p.velocity.z - dir.z * p.velocity.x) * 0.06
  const side = m.flank * (heavy ? 0.26 : 0.85 - 0.57 * chase) + lead * chase
  const pace = Math.min(9.4, m.speed * (1.26 + 0.62 * chase + 0.24 * beat))
  const blend = 1 - Math.exp(-dt * (heavy ? 8 : 15))
  m.velocity.x += ((dir.x * approach - dir.z * side) * pace - m.velocity.x) * blend
  m.velocity.z += ((dir.z * approach + dir.x * side) * pace - m.velocity.z) * blend
  m.pos.addScaledVector(m.velocity, dt)
}

const moves = {
  jab: { power: 1, name: 'Jab', range: 3.2, delay: 0.59, radius: 1.12, reflect: 32 },
  hook: { power: 1.3, name: 'Hook', range: 3.6, delay: 0.81, radius: 1.55, reflect: 42 },
  bolt: { power: 1, name: 'Arc Bolt', range: 14, delay: 0.82, radius: 0.69, reflect: 68 },
  veil: { power: 1.45, zone: true, name: 'Whiteout · Move inside', delay: 1.65, radius: 4.5 },
  nova: { power: 1.35, zone: true, name: 'Rupture · Move outside', delay: 1.2, radius: 6 },
  spell: { power: 1.25, name: 'Lightning', range: 11, delay: 0.99, radius: 1.85, reflect: 55 },
  smash: { power: 1.55, name: 'Slam', range: 5.8, delay: 1.05, radius: 1.5, reflect: 64 },
}

function prepareAttack(m, dist, facing) {
  if (m === game.boss) {
    const { fan, echo } = game.stage
    const rage = m.hp < m.max / 2
    if (rage && !m.enraged) {
      m.enraged = true
      m.sequence = 0
    }
    const pattern = rage && game.stage.rage ? game.stage.rage : game.stage.pattern
    let move = pattern[m.sequence % pattern.length]
    if (dist > 5.2 && (move === 'jab' || move === 'hook')) move = game.stage.summons ? 'spell' : 'smash'
    if (dist > 15 && move !== 'veil') return false
    m.sequence++
    m.move = move
    const attack = moves[move]
    if (attack.zone) {
      // Place the eye within running distance, including at the arena edge.
      if (move === 'veil') {
        const toward = p.pos.clone().setY(0)
        if (toward.length() <= 2) toward.copy(forward(facing))
        toward.normalize()
        const to = p.pos.clone().setY(0).addScaledVector(toward, -8.5)
        fx.blink(m.pos, to)
        m.pos.copy(to)
      }
      m.velocity.set(0, 0, 0)
      m.knock.set(0, 0, 0)
      m.aim = bearing(m.pos, p.pos)
      m.label = attack.name
      m.radius = attack.radius
      m.wind = m.delay = attack.delay * (rage ? 0.88 : 1)
      m.flight = 0
      m.circle.position.copy(m.pos).setY(0.027)
      m.circle.scale.setScalar(m.radius)
      sound('frost')
      return true
    }
    const slam = move === 'smash'
    m.echo = slam && echo && (!fan || rage)
    m.fan = (fan || 1) + (fan && rage ? 2 : 0)
    m.label = slam ? (m.echo ? 'Twin Quake' : 'Ashfall') : move === 'bolt' && fan ? 'Shard Fan' : moves[move].name
    const delay = slam ? 1.28 : move === 'hook' && echo ? 1.23 : moves[move].delay + 0.1
    m.wind = m.delay = delay * (rage ? 0.86 : 1)
    m.flight = move === 'bolt' ? dist / boltSpeed : 0
    m.radius = slam ? 1.6 : move === 'hook' ? 2.45 : move === 'spell' ? (rage ? 3.5 : 2.6) : 1.58
    m.aim = facing
    m.circle.position.set(p.pos.x, 0.027, p.pos.z)
    m.circle.scale.setScalar(m.radius)
    sound(slam ? 'leap' : 'swing')
    return true
  }
  let move = m.hook ? 'hook' : 'jab'
  if (m.kind === 2) move = 'smash'
  if (m.kind === 1) {
    if (dist < 4) return false
    move = game.wave >= 2 && m.move === 'bolt' ? 'spell' : 'bolt'
  }
  const { range, delay, radius } = moves[move]
  // Separate impacts so the player can read the next cue in a crowd.
  const spacing = 0.9 - game.wave * 0.08
  const impact = delay + (move === 'bolt' ? dist / boltSpeed : 0)
  if (dist > range || mobs.some(other => other.wind > 0 && Math.abs(other.wind + other.flight - impact) < spacing)) return false
  if (shots.some(s => s.caster && !s.returnDamage && Math.abs(s.eta - impact) < spacing)) return false
  m.move = move
  m.wind = m.delay = delay
  m.flight = impact - delay
  m.radius = radius
  m.aim = facing
  m.circle.position.set(p.pos.x, 0.027, p.pos.z)
  m.circle.scale.setScalar(radius)
  return true
}

function inDanger(m) {
  const gap = distance(p.pos, m.circle.position)
  return m.move === 'veil' ? gap > m.radius : gap <= m.radius
}

function enemyAttack(m, dt) {
  const goal = m.circle.position
  const before = m.wind
  const bolt = m.move === 'bolt',
    spell = m.move === 'spell',
    smash = m.move === 'smash'
  m.wind = Math.max(0, before - dt)
  if (moves[m.move].zone) {
    if (before > parryTime && m.wind <= parryTime && inDanger(m)) sound('warning')
    if (m.wind) return
    m.recovery = 1
    m.wait = m.move === 'veil' ? 0.36 : 1.05
    fx.iceRing(goal, m.radius, m.move === 'veil' ? 0x68eaff : 0xff5941)
    sound('smash')
    shake = 0.15
    if (inDanger(m)) damagePlayer(m)
    return
  }
  m.velocity.multiplyScalar(Math.exp(-dt * 20))
  m.pos.addScaledVector(m.velocity, dt)
  const leap = m === game.boss && smash
  if (leap) {
    const flight = ease(m.delay - m.wind, 0.16, m.delay)
    m.pos.y = 3.35 * 4 * flight * (1 - flight)
    if (m.wind > 0.6) {
      goal.set(p.pos.x, 0.027, p.pos.z)
      m.aim = bearing(m.pos, p.pos)
    }
  }
  if (bolt) {
    if (m.wind > boltLock) m.aim = bearing(m.pos, p.pos)
    if (!m.wind) {
      m.recovery = 1
      m.wait = m === game.boss ? (m.hp < m.max / 2 ? 0.62 : 0.98) : 2.45
      m.flank *= -1
      const half = ((m.fan || 1) - 1) / 2
      for (let i = -half; i <= half; i++) shoot(m.pos, m.aim + i * fanAngle, m)
      sound('bolt')
    }
    return
  }
  // Fighters track the player until the gold cue, then commit to the marked spot.
  if (spell ? m.wind > 0.46 : !smash && m.wind > parryTime && distance(m.pos, p.pos) < moves[m.move].range + 0.6) {
    goal.set(p.pos.x, 0.027, p.pos.z)
    m.aim = bearing(m.pos, p.pos)
  }
  if (before > parryTime && m.wind <= parryTime && distance(goal, p.pos) < m.radius + 0.6) sound('warning')
  const travelTime = leap ? 0.6 : 0.24
  if (!spell && m.wind < travelTime) {
    if (before >= travelTime) {
      m.aim = bearing(m.pos, goal)
      m.rush = Math.max(0, distance(m.pos, goal) - (smash ? 0.8 : 1.02) * m.size)
      fx.scatter(m.pos, 8, smash ? 0xff613d : 0xba6cff)
    }
    const travel = ease(before, 0, travelTime) - ease(m.wind, 0, travelTime)
    m.pos.addScaledVector(forward(m.aim), m.rush * travel)
  }
  if (m.wind) return
  m.recovery = 1
  m.wait = 0.95 + Math.random() * 0.48
  if (m === game.boss) {
    m.wait = (smash ? 1.65 : m.move === 'jab' ? 0.67 : 1.22) * (m.hp < m.max / 2 ? 0.82 : 1)
    if (smash) {
      fx.fracture(goal, 7, 0xff4b0d)
      shake = 0.2
    } else if (!spell) {
      fx.slash(m.pos, m.aim, m.move, m.radius + 1.5)
      sound('swing')
    }
  }
  m.flank *= -1
  if (spell) {
    if (m !== game.boss) m.wait = 2.25
    fx.bolt(goal)
  } else if (smash) {
    sound('smash')
    m.shock = m.radius
    m.passed = false
    fx.scatter(goal, 32, 0xff8544, 1.4)
    return
  } else {
    m.hook = !m.hook
    const fist = m.pos.clone().addScaledVector(forward(m.aim), 1.02 * m.size)
    fist.y += m.size
    fx.scatter(fist, 7, 0xff8a66, 0.48)
    if (p.pos.y > 1.1 || distance(p.pos, fist) > m.radius) return
  }
  if ((m === game.boss && !spell) || distance(goal, p.pos) <= m.radius) damagePlayer(m)
}

const shockSpeed = 8
function shockwave(m, dt) {
  m.shock += shockSpeed * dt
  if (!m.passed && distance(p.pos, m.circle.position) <= m.shock) {
    m.passed = true
    if (p.pos.y < 0.48) damagePlayer(m)
  }
  if (m.shock > 6.5) {
    m.shock = m.echo ? 0.1 : 0
    if (m.echo) {
      m.echo = m.passed = false
      fx.fracture(m.circle.position, 6, 0xffcb45)
      sound('smash')
    }
  }
}

function recoverGuard(m, dt) {
  if (!m.open) return
  m.open = Math.max(0, m.open - dt)
  if (m.open) return
  m.guard = 100
  // Spring away from a combo. Near the rim, step sideways into the arena.
  const away = m.pos.clone().sub(p.pos).setY(0).normalize()
  if (m.pos.lengthSq() > 36 && away.dot(m.pos) > 0) {
    away.applyAxisAngle(axisY, away.z * m.pos.x > away.x * m.pos.z ? -1.95 : 1.95)
  }
  m.knock.copy(away).multiplyScalar(44)
  m.retreat = m.wait = 0.58
  m.vy = 5.6
  m.stun = m.frozen = 0
  fx.scatter(m.pos, 22, 0xff7034)
  sound('dash')
}

function enemyUpdate(dt) {
  // Spread out around a stationary player. Close ranks when they run.
  const spread = Math.min(2.1, mobs.length * 0.07) * (1 - ease(p.velocity.lengthSq(), 9, 42))
  // A parry can remove the current attacker.
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i]
    if (m === game.boss) {
      m.retreat = Math.max(0, m.retreat - dt)
      recoverGuard(m, dt)
      if (game.stage.summons && m.summons < 2 && m.hp <= m.max * (0.75 - m.summons * 0.35)) {
        m.summons++
        message('Soul Call', 1)
        for (const side of [-1, 1]) {
          const at = m.pos.clone().addScaledVector(forward(bearing(m.pos, p.pos) + side * 1.8), 4)
          constrain(at, 10)
          spawn(at.x, at.z)
        }
      }
    }
    m.entry = Math.max(0, m.entry - dt)
    if (m.entry > 0) continue
    const x = m.pos.x,
      z = m.pos.z
    m.pos.addScaledVector(m.knock, dt)
    m.knock.multiplyScalar(Math.exp(-7 * dt))
    m.hurt = Math.max(0, m.hurt - dt)
    m.stun = Math.max(0, m.stun - dt)
    m.frozen = Math.max(0, m.frozen - dt)
    m.chill = Math.max(0, m.chill - dt)
    m.recovery = Math.max(0, m.recovery - dt / (m === game.boss && m.move === 'smash' ? 0.7 : 0.34))
    m.vy -= 24 * dt
    m.pos.y = Math.max(0, m.pos.y + m.vy * dt)
    if (!m.pos.y) m.vy = 0
    const dist = distance(m.pos, p.pos)
    const facing = bearing(m.pos, p.pos)
    const dir = forward(facing)
    m.wait -= dt
    if (m.wind > 0) enemyAttack(m, dt)
    else if (!m.shock && !m.open && !m.stun && !m.pos.y && !m.recovery && (m.wait > 0 || !prepareAttack(m, dist, facing))) {
      pursue(m, dir, dist, dt, spread)
    }
    if (m.shock) shockwave(m, dt)
    if (game.screen || game.ending) return
    if (m.hp <= 0) continue
    if (dist < 1.01 * m.size && !p.dash) {
      m.pos.addScaledVector(dir, -dt * (1.01 * m.size - dist) * 8)
      if (m === game.boss) {
        p.pos.addScaledVector(dir, dt * (1.01 * m.size - dist) * 15)
        constrain(p.pos)
      }
    }
    // Let runners pass around a planted attacker without moving the attack off its mark.
    for (const other of mobs) {
      if (m === other || other.entry) continue
      const dx = m.pos.x - other.pos.x,
        dz = m.pos.z - other.pos.z
      const d2 = dx * dx + dz * dz,
        gap = 0.7 * (m.size + other.size)
      if (d2 >= gap * gap || !d2 || Math.abs(m.pos.y - other.pos.y) > 1.4) continue
      const push = dt * (m.wind ? 2 : 18) * (gap / Math.sqrt(d2) - 1)
      m.pos.x += dx * push
      m.pos.z += dz * push
    }
    constrain(m.pos, 13.6)
    const bank = dir.z * m.velocity.x - dir.x * m.velocity.z
    const yaw = m.wind || m.recovery ? m.aim : facing + clamp(bank * 0.1, -0.6, 0.6)
    m.root.rotation.y += angleDelta(m.root.rotation.y, yaw) * (1 - Math.exp(-dt * 13))
    const dx = (m.pos.x - x) / dt,
      dz = (m.pos.z - z) / dt
    const sin = Math.sin(m.root.rotation.y),
      cos = Math.cos(m.root.rotation.y)
    m.forwardSpeed = -dx * sin - dz * cos
    m.sideSpeed = dx * cos - dz * sin
  }
}

function targetCamera(dt, m) {
  const d = distance(p.pos, m.pos)
  const a = p.attack
  const ultimate = a?.type === 'burst'
  const leap = m.move === 'smash' && m.wind > 0
  const close = 1 - ease(d, 2, 10)
  const narrow = Math.max(0, 1.45 - camera.aspect)
  const damp = (from, to, k) => game.active ? T.MathUtils.damp(from, to, k, dt) : to
  // Follow the line between the two fighters. Dragging orbits that line.
  const axis = ultimate ? a.axis : bearing(p.pos, m.pos)
  game.manual = Math.max(0, game.manual - dt)
  if (input.center) {
    game.manual = game.yaw = game.pitch = 0
    input.center = false
  }
  if (!game.manual) {
    game.yaw = damp(angleDelta(0, game.yaw), 0, 4)
    game.pitch = damp(game.pitch, 0, 4)
  }
  const angle = angleDelta(game.viewYaw, axis)
  game.viewYaw += clamp(angle * (1 - Math.exp(-dt * 10)), -dt * 5, dt * 5)
  game.viewPitch = damp(game.viewPitch, game.pitch, 28)
  const side = (1.09 + 0.22 * close) / (1 + narrow * 2.25)
  game.orbit = damp(game.orbit, ultimate ? 0.89 * ease(a.age, 0, 2) : 0, ultimate ? 18 : 4)
  const yaw = game.viewYaw + game.yaw + side - game.orbit
  const pulling = ultimate ? 3.4 + 5.2 * narrow : leap || (m.wind && moves[m.move].zone) ? 3.4 : p.dash || a?.type === 'lunge' ? 1.35 : 0
  wide = damp(wide, pulling, pulling > wide ? 11 : 4.8)
  const extra = game.duel && !ultimate ? (game.wave === 5 ? 1.65 : mobs.length > 1 ? 1.3 : 0) : 0
  const range = 4.15 + extra + 2.35 * close + wide + narrow * 4.5 - shake * 1.55
  const track = ultimate ? ease(a.age, 0, 0.35) * (1 - ease(a.age, a.impact, a.length)) : 0
  const aim = p.pos.clone().lerp(m.pos, 0.27 + 0.19 * close).lerp(m.pos, track * 0.8)
  aim.y = ultimate ? 2.05 : 1.04 + extra * 0.28 + 0.70 * close + Math.max(p.pos.y * 0.72, m.pos.y * 0.47)
  const anchor = p.pos.clone().lerp(m.pos, track)
  focus.x = damp(focus.x, anchor.x, 18)
  focus.z = damp(focus.z, anchor.z, 18)
  focus.y = damp(focus.y, aim.y - 1.4, 10)
  const pitch = game.viewPitch
  camera.position.copy(focus).addScaledVector(forward(yaw), -range * Math.cos(pitch))
  camera.position.y += 2.32 + close * 0.50 + wide * 0.65 + range * Math.sin(pitch) + narrow
  aim.y = focus.y + 1.4
  if (!game.duel) blendWaveView(aim, game.viewYaw + game.yaw, 1 - track)
  camera.lookAt(aim)
}

const projected = v(),
  heroCenter = v()
function updateCamera(dt) {
  const a = p.attack
  const ultimate = a?.type === 'burst'
  const rush = p.dash || (a?.type === 'lunge' && !a.hit) ||
    (ultimate && (a.age < 0.26 || (a.age > 1.97 && !a.hit)))
  game.rush = T.MathUtils.damp(game.rush, rush ? 1 : 0, rush ? 34 : 12, dt)
  const subject = game.boss || (ultimate && a.victim)
  if (subject) targetCamera(dt, subject)
  else waveCamera(dt)
  if (shake > 0.001) {
    camera.position.x += Math.sin(clock * 61) * shake * 0.35
    camera.position.y += Math.cos(clock * 73) * shake * 0.45
  }
  camera.updateMatrixWorld()
  shake *= Math.exp(-14 * dt)
}

function waveCamera(dt) {
  // Recover the view after clearing one side of the arena. Manual movement takes priority.
  const moving = input.x || input.z
  game.manual = Math.max(0, game.manual - dt)
  if (moving && game.auto) game.turn = null
  if (input.center || (game.outside > 0.8 && !moving && !game.manual && game.turn == null)) {
    const nearest = mobs.reduce(
      (best, m) => (!best || distance(p.pos, m.pos) < distance(p.pos, best.pos) ? m : best),
      null
    )
    game.auto = !input.center
    game.turn = bearing(p.pos, nearest?.pos || v())
    game.outside = 0
    game.pitch = 0
    input.center = false
  }
  if (game.turn != null) {
    const angle = angleDelta(game.yaw, game.turn)
    game.yaw += clamp(angle * (1 - Math.exp(-10 * dt)), -3.2 * dt, 3.2 * dt)
    if (Math.abs(angle) < 0.01) game.turn = null
  }
  const pulling = game.active ? 0.18 : 0
  game.tilt = T.MathUtils.damp(game.tilt ?? 0, pulling, 2.4, dt)
  if (!game.active) game.tilt = 0
  game.viewYaw = T.MathUtils.damp(game.viewYaw, game.yaw, 38, dt)
  game.viewPitch = T.MathUtils.damp(game.viewPitch, game.pitch, 38, dt)
  const crowd = game.active ? clamp(mobs.length * 0.115, 0, 2.05) : 0
  const pullback = p.dash ? 0.45 : p.velocity.length() * 0.025
  wide = T.MathUtils.damp(wide, pullback + crowd, 2.9, dt)
  focus.x = T.MathUtils.damp(focus.x, p.pos.x, 13, dt)
  focus.z = T.MathUtils.damp(focus.z, p.pos.z, 13, dt)
  focus.y = T.MathUtils.damp(focus.y, p.pos.y * 0.68, 9, dt)
  const aim = v()
  blendWaveView(aim, game.viewYaw, 1)
  camera.lookAt(aim)
}

function blendWaveView(aim, yaw, amount) {
  const dir = forward(yaw)
  const pitch = game.viewPitch + game.tilt
  const range = 7 + game.tilt * 4 + wide + Math.max(0, 1 - camera.aspect) * 4
  const eye = focus.clone().addScaledVector(dir, -range * Math.cos(pitch))
  eye.y += 3.8 + range * Math.sin(pitch) + wide * 0.48
  camera.position.lerp(eye, amount)
  const center = focus.clone().addScaledVector(dir, 3 - game.tilt * 7)
  center.y += 1.35 + game.tilt * 2.25
  aim.lerp(center, amount)
}

function renderEnemy(m, dt) {
  const ultimate = p.attack?.type === 'burst'
  if (ultimate) {
    m.tag.hidden = true
    m.circle.visible = false
    if (m.line) m.line.visible = false
    if (m !== p.attack.victim) return
  }
  if (!game.active) m.root.rotation.y = bearing(m.pos, p.pos)
  const height = m.animate(dt, clock, parryTime)
  const scale = m.size * (1 - m.entry / 0.61)
  m.ground.position.set(m.pos.x, 0.012, m.pos.z)
  m.ground.material.opacity = Math.min(1, scale) / (1.55 + m.pos.y * 2.8)
  if (ultimate) return
  const bolt = m.move === 'bolt'
  m.circle.visible = (!bolt && m.wind > 0) || m.shock > 0
  if (m.line) {
    m.line.visible = bolt && m.wind > 0
    if (m.line.visible) {
      m.line.position.set(m.pos.x, 0.032, m.pos.z)
      m.line.rotation.y = m.aim
      const locked = m.wind <= boltLock
      const count = m.fan || 1
      while (m.line.children.length < count - 1) m.line.add(m.line.clone(false))
      for (const [i, ray] of m.line.children.entries()) {
        ray.visible = i < count - 1
        ray.rotation.y = (i % 2 ? -1 : 1) * Math.ceil((i + 1) / 2) * fanAngle
      }
      m.line.scale.x = locked && count === 1 ? 2 : 1
      m.line.material.opacity = locked ? 0.96 : 0.48
    }
  }
  const gap = distance(p.pos, m.circle.position)
  const imminent = m.shock
    ? !m.passed && gap <= 6.5 && gap - m.shock <= shockSpeed * parryTime
    : !bolt && m.wind > 0 && m.wind <= parryTime && inDanger(m)
  if (m.circle.visible) {
    const precise = imminent && (m.shock ? (gap - m.shock) / shockSpeed : m.wind) <= perfectTime
    if (imminent) game.incoming = true
    if (precise) game.precise = true
    m.warn(imminent, precise, m.move === 'veil')
    m.circle.renderOrder = imminent ? 3 : 1
    m.tell.renderOrder = imminent ? 2 : 0
    m.tell.visible = !m.shock
    if (m.shock) m.circle.scale.setScalar(m.shock)
    else m.tell.scale.setScalar(moves[m.move].zone ? 1 : 1 - m.wind / m.delay)
  }
  const tag = m.tag
  if (m === game.boss) {
    tag.hidden = true
    return
  }
  const label = m.wind ? moves[m.move].name : m.shock && !m.passed ? 'Shockwave' : game.active && !m.kind ? '' : m.label
  if (tag.firstChild.textContent !== label) tag.firstChild.textContent = label
  projected.copy(m.pos)
  projected.y += height
  projected.project(camera)
  let x = projected.x,
    y = projected.y
  const off = Math.abs(x) > 0.96 || y < -0.94 || y > 0.96 || projected.z > 1
  m.offscreen = off
  tag.classList.toggle('away', off)
  tag.classList.toggle('incoming', imminent)
  const quiet = !m.wind && !imminent && m.hp === m.max && m.kind !== 2
  tag.hidden =
    m.entry > 0.26 ||
    (quiet && (game.active ? !off || (mobs.length > 10 && p.pos.distanceToSquared(m.pos) > 25) : !m.kind && m.pos.z < 0))
  if (tag.hidden) return
  let rot = 0,
    size = 1
  if (off) {
    const local = projected.copy(m.pos).sub(p.pos).applyAxisAngle(axisY, -game.viewYaw)
    x = local.x
    y = -local.z
    const factor = Math.max(Math.abs(x), Math.abs(y), 0.1)
    x *= 0.94 / factor
    y *= (y < 0 ? 0.69 : 0.79) / factor
    rot = Math.atan2(x, y)
  } else {
    size = clamp(1.21 - camera.position.distanceTo(m.pos) * 0.021, 0.76, 1)
    if (Math.abs(x - heroCenter.x) * innerWidth < 107 && Math.abs(y - heroCenter.y) < 0.22) {
      y = heroCenter.y + 0.24
    }
  }
  tag.lastChild.firstChild.style.width = (m.hp / m.max) * 100 + '%'
  tag.style.transform =
    'translate(' +
    Math.round(((1 + x) * innerWidth) / 2) +
    'px,' +
    Math.round(((1 - y) * innerHeight) / 2) +
    'px) translate(-50%,' +
    (off ? -50 : -100) +
    '%) rotate(' +
    rot +
    'rad) scale(' +
    size +
    ')'
}

function draw(dt) {
  updateCamera(dt)
  const a = p.attack
  // The blade crosses the target at 28% of the pose, independent of recovery time.
  const finale = a?.type === 'burst'
  const dive = finale && a.age > 1.82
  const progress = !a
    ? 0
    : dive ? ease(a.age, 1.82, a.length)
    : finale ? ease(a.age, 0, a.length)
    : a.age < a.impact
      ? (0.28 * a.age) / a.impact
      : 0.28 + (0.72 * (a.age - a.impact)) / (a.length - a.impact)
  hero.root.position.copy(p.pos)
  const diff = angleDelta(hero.root.rotation.y, p.yaw)
  const turn = diff * (game.active ? 1 - Math.exp(-dt * (a || p.dash || p.parry || p.counter ? 30 : 17)) : 1)
  hero.root.rotation.y = finale ? p.yaw : hero.root.rotation.y + turn
  hero.update(dt, {
    time: clock,
    speed: Math.min(1, p.velocity.length() / 6.5),
    turn: dt ? clamp(turn / (dt * 12), -1, 1) : 0,
    landing: p.landing,
    airborne: p.pos.y > 0.04,
    vy: p.vy,
    attack: dive ? 'dive' : a?.type || '',
    progress,
    dash: p.dash / dashTime,
    parry: Math.min(1, p.parry / parryTime),
    counter: p.counter / counterTime,
    hurt: p.hurt,
    casting: p.casting,
  })
  hero.echoes(finale ? a : null)
  for (const trail of trails) trail(clock, p.counter > 0.08 || p.dash > 0 || (a && progress < 0.89), p.mage)
  heroCenter.copy(p.pos)
  heroCenter.y += 1.02
  heroCenter.project(camera)
  floorShadow.position.set(p.pos.x, 0.016, p.pos.z)
  floorShadow.material.opacity = 1 / (1.45 + p.pos.y * 2.8)
  let eta = Infinity
  for (const shot of shots) if (shot.caster && !shot.returnDamage) eta = Math.min(eta, shot.eta)
  game.incoming = eta <= parryTime
  game.precise = eta <= perfectTime
  fx.castGuide(p, spells.blizzard)
  for (const m of mobs) renderEnemy(m, dt)
  fx.guard(p.pos, p.parry / guardTime, game.incoming && (!p.mage || !p.cooldown), game.precise)
  if (game.active && mobs.length && mobs.every(m => m.offscreen)) game.outside += dt
  else game.outside = 0
  garden(dt, clock, camera, game.realm)
  landscape.update(clock, game.tilt)
  fx.update(dt, camera, game.blood)
  ui.update()
  const fade = game.next > 0 ? 1 - ease(game.next, 0, 0.34) : ease(game.reveal, 0, 0.4)
  output.draw(dt, fade, game.rush)
}

function resize() {
  const w = innerWidth,
    h = innerHeight
  if (!game.active) spreadEnemies()
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  output.resize(w, h)
  draw(0)
}

function simulate(dt) {
  clock += dt
  if (!game.active) return
  const boss = game.boss
  if (game.ending) {
    if (!boss.fall) {
      clearShots()
      while (mobs.length > 1) mobs.pop().clear()
    }
    boss.fall = (boss.fall || 0) + dt
    boss.hurt = Math.max(0, boss.hurt - dt)
    boss.pos.y = Math.max(0, boss.pos.y - dt * 6)
    p.pos.y = Math.max(0, p.pos.y - dt * 6)
    p.landing = Math.max(0, p.landing - dt * 4)
    p.velocity.set(0, 0, 0)
    if (boss.fall - dt < 1.38 && boss.fall >= 1.38) {
      sound('smash')
      shake = 0.12
    }
    game.ending = Math.max(0, game.ending - dt)
    if (!game.ending) {
      if (game.wave < campaign.length) offerTalent()
      else ui.show('won')
    }
    return
  }
  game.elapsed += dt
  game.reveal = Math.max(0, game.reveal - dt)
  game.messageTime -= dt
  // Count down during the ultimate, but wait for it to finish before changing fights.
  if (game.remaining) game.remaining = game.remaining > dt + 1e-8 ? game.remaining - dt : 0
  if (p.attack?.type !== 'burst') playerUpdate(dt)
  if (p.attack?.type === 'burst') return ultimate(dt, p.attack)
  if (game.ending) return
  updateShots(dt)
  if (game.screen || game.ending) return
  enemyUpdate(dt)
  if (game.screen || boss) return
  while (p.xp >= p.need) levelUp()
  waveUpdate(dt)
}

let last = 0
function frame(now) {
  requestAnimationFrame(frame)
  const dt = clamp((now - last) / 1000, 0, 0.08)
  last = now
  if (game.screen && game.screen !== 'talents') return
  mixMusic(game, mobs)
  if (game.screen || !dt) return
  const steps = Math.ceil(dt * 110)
  let elapsed = 0
  for (let i = 0; i < steps && !game.screen; i++) {
    const hold = Math.min(stopTime, dt / steps)
    stopTime -= hold
    const step = dt / steps - hold
    if (step > 0) simulate(step)
    elapsed += step
  }
  if (elapsed) draw(elapsed)
}
reset()
await texturesReady
resize()
window.addEventListener('resize', resize)
document.querySelector('#loading').remove()
requestAnimationFrame(frame)
