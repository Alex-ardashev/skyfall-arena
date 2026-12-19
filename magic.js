import { Vector3 } from 'three'

export const spells = {
  ray: { name: 'Fire Ray', interval: 0.38, damage: 26, radius: 0.8, range: 28 },
  frost: { name: 'Frost Nova', damage: 20, radius: 6, color: 0x5ddcff, freeze: 1.65 },
  blizzard: { name: 'Blizzard', cast: 0.8, cooldown: 5, damage: 52, radius: 5.2, color: 0xb7faff, freeze: 0.65 },
  tempest: { name: 'Tempest', damage: 420, color: 0xb486ff },
}

const blinkRange = 7

// Respect a clear direction. At the rim, find a landing along the edge.
export function blinkPoint(pos, direction, yaw, mobs, limit, shots, boltSpeed) {
  const aimed = direction.lengthSq() > 0
  if (aimed) {
    const to = direction.clone().normalize().multiplyScalar(blinkRange).add(pos)
    if (Math.hypot(to.x, to.z) <= limit) return to
  }
  // The safe area for Whiteout is inside the ring.
  const eye = mobs.find(m => m.wind && m.move === 'veil')
  if (eye) {
    const delta = eye.circle.position.clone().sub(pos).setY(0)
    if (delta.length() > eye.radius) return pos.clone().add(delta.clampLength(0, blinkRange))
  }
  let best, score = -Infinity
  for (let i = 0; i < 32; i++) {
    const angle = yaw + i * Math.PI / 16
    const step = new Vector3(-Math.sin(angle), 0, -Math.cos(angle))
    const to = pos.clone().addScaledVector(step, blinkRange)
    const radius = Math.hypot(to.x, to.z)
    if (radius > limit) continue
    let gap = 10
    for (const m of mobs) {
      gap = Math.min(gap, Math.hypot(m.pos.x - to.x, m.pos.z - to.z) - m.size)
      if (m.shock || (m.wind && m.move !== 'bolt')) {
        const goal = m.circle.position
        const reach = m.shock || m.move === 'smash' ? 6.5 : m.radius
        gap = Math.min(gap, Math.hypot(goal.x - to.x, goal.z - to.z) - reach)
      }
    }
    // Check where each bolt will travel after Blink protection ends.
    for (const shot of shots) {
      if (shot.returnDamage || shot.life < blinkProtection) continue
      const dx = to.x - shot.pos.x, dz = to.z - shot.pos.z
      const d = Math.max(blinkProtection * boltSpeed,
        Math.min(dx * shot.dir.x + dz * shot.dir.z, Math.min(1, shot.life) * boltSpeed))
      gap = Math.min(gap, Math.hypot(dx - d * shot.dir.x, dz - d * shot.dir.z) - 0.7)
    }
    const value = gap + (aimed ? 9 * step.dot(direction) : 0) - Math.max(0, radius - limit + 2)
    if (value > score) {
      score = value
      best = to
    }
  }
  return best
}

export const blinkProtection = 0.32
