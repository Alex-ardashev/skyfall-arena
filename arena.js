import * as T from 'three'
import marble from './textures/marble.jpg'

// Paint the stone and inlay once. All distances on the canvas are in world units.
function stone() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 3072
  const c = canvas.getContext('2d')
  c.translate(1536, 1536)
  c.scale(3072 / 28, 3072 / 28)
  let seed = 41
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pi = Math.PI
  function polygon(fill, ...points) {
    c.fillStyle = fill
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.closePath()
    c.fill()
  }
  function ring(r, w, col) {
    c.strokeStyle = col
    c.lineWidth = w
    c.beginPath()
    c.arc(0, 0, r, 0, 2 * pi)
    c.stroke()
  }
  function repeat(n, f) {
    c.save()
    for (let i = 0; i < n; i++) {
      f(i)
      c.rotate((2 * pi) / n)
    }
    c.restore()
  }

  c.fillStyle = '#4d5364'
  c.fillRect(-15, -15, 30, 30)
  const radii = [0, 1.42, 2.95, 4.7, 6.6, 7.23, 9.12, 11, 12.85, 13.54, 14.05]
  for (let j = 1; j < radii.length; j++) {
    const a = radii[j - 1],
      b = radii[j]
    const n = [0, 6, 9, 14, 20, 28, 26, 32, 36, 48, 48][j],
      step = (2 * pi) / n
    c.save()
    c.rotate(step * rand())
    repeat(n, () => {
      c.save()
      c.beginPath()
      c.arc(0, 0, b - 0.009, 0, step)
      c.arc(0, 0, a + 0.009, step, 0, true)
      c.closePath()
      c.clip()
      const light = 57 + rand() * 13
      const grad = c.createLinearGradient(a, 0, b, b * step)
      grad.addColorStop(0, 'hsl(37,13%,' + (light + 4) + '%)')
      grad.addColorStop(1, 'hsl(213,17%,' + (light - 2) + '%)')
      c.fillStyle = grad
      c.fill()
      c.lineWidth = 0.075
      c.strokeStyle = '#7b829132'
      c.stroke()
      c.lineWidth = 0.033
      c.strokeStyle = '#ffffedb0'
      c.stroke()
      if (rand() < 0.46) {
        const x = a + (b - a) * rand(),
          sign = rand() > 0.5 ? 1 : -1
        polygon(
          '#78798461',
          x,
          0,
          x + 0.08 * sign,
          0.14,
          x + 0.05 * sign,
          0.2,
          x + 0.18 * sign,
          0.44,
          x + 0.025 * sign,
          0.21,
          x + 0.052 * sign,
          0.15,
          x - 0.035 * sign,
          0
        )
      }
      c.restore()
    })
    c.restore()
  }

  const brass = '#bd9251',
    light = '#ffe5a0',
    shade = '#8f7657',
    sea = '#4d9199'
  for (const r of [6.9, 13.18]) {
    ring(r, 0.56, '#676e77')
    ring(r, 0.48, '#678d9a')
    ring(r, 0.35, '#455e78')
    for (const d of [-1, 1]) {
      ring(r + d * 0.215, 0.073, brass)
      ring(r + d * 0.224, 0.024, light)
      ring(r + d * 0.36, 0.032, shade)
    }
    repeat(r < 7 ? 32 : 48, i => {
      const len = i % 2 ? 0.26 : 0.48
      polygon(brass, 0, r - len, 0.19, r, 0, r + len, -0.19, r)
      polygon(light, 0, r - len, 0.19, r, 0, r + len, 0.11, r)
      polygon('#85e7db', 0, r - len * 0.6, 0.09, r, 0, r + len * 0.6, -0.09, r)
      const mid = pi / (r < 7 ? 32 : 48)
      c.save()
      c.rotate(mid)
      polygon('#ebcc86', 0, r - 0.096, 0.47, r, 0, r + 0.096, -0.47, r)
      c.restore()
    })
  }
  ring(3.14, 0.085, brass)
  ring(3.26, 0.028, shade)
  ring(3.6, 0.02, brass)
  repeat(8, i => {
    const len = i % 2 ? 3.6 : 5.85
    polygon(shade, 0, len, 0.68, 1.14, 0, 0.62, -0.68, 1.14)
    polygon(light, 0, len - 0.12, 0.64, 1.18, 0, 0.66, -0.64, 1.18)
    polygon('#67abb0', 0, len - 0.47, 0.53, 1.24, 0, 0.78, -0.53, 1.24)
    polygon('#46768c', 0, len - 0.47, 0.53, 1.24, 0, 0.78)
    polygon('#cfaf6e', 0, len - 0.04, 0.085, 1.21, 0, 0.93, -0.085, 1.21)
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      polygon(brass, 0.48, 2.18, 0.74, 2.51, 0.91, 3.38, 0.66, 3.02)
      polygon(light, 0.56, 2.36, 0.71, 2.57, 0.82, 3.13, 0.7, 2.96)
      c.restore()
    }
    c.save()
    c.rotate(pi / 8)
    polygon(brass, 0, 6.82, 0.38, 6.25, 0, 5.08, -0.38, 6.25)
    polygon(light, 0, 6.7, 0.3, 6.24, 0, 5.32, -0.3, 6.24)
    polygon(sea, 0, 6.58, 0.22, 6.24, 0, 5.59, -0.22, 6.24)
    c.restore()
  })
  ring(1.13, 0.23, brass)
  ring(1.13, 0.13, light)
  ring(0.55, 1.02, '#3b6a84')
  repeat(8, () => polygon('#efdb9c', 0, 1.01, 0.26, 0.24, 0, 0, -0.26, 0.24))
  ring(0.25, 0.42, '#71d8cf')

  // Fine gold lines and petals lie on top of the paving.
  for (const r of [2.96, 4.7, 9.12, 12.85]) {
    ring(r, 0.043, '#4c4a4b')
    ring(r, 0.02, light)
  }
  for (let i = 0; i < 940; i++) {
    c.save()
    c.rotate(rand() * 2 * pi)
    c.translate(14 * Math.sqrt(rand()), 0)
    c.rotate(rand() * pi)
    c.scale(0.015 + rand() * 0.028, 0.035 + rand() * 0.045)
    polygon('#957e9455', -1, 0, 0, -1.2, 1, 0, 0, 1.1)
    polygon(rand() > 0.4 ? '#f7b6ce' : '#ffe6ed', -1, -0.38, 0, -1.52, 1, -0.38, 0.6, 0.35, -0.3, 0.85)
    c.restore()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function createArena(scene, reflection) {
  const tile = stone()
  const grain = new T.TextureLoader().load(marble)
  grain.colorSpace = T.SRGBColorSpace
  grain.wrapS = grain.wrapT = T.MirroredRepeatWrapping
  grain.anisotropy = 4
  const surface = new T.MeshStandardMaterial({ map: tile, bumpMap: tile, bumpScale: 0.075 })
  surface.userData.duel = { value: false }
  surface.onBeforeCompile = shader => {
    shader.uniforms.duel = surface.userData.duel
    shader.uniforms.grain = { value: grain }
    shader.uniforms.reflection = { value: reflection }
    shader.vertexShader =
      'varying vec3 clipPos;\n' +
      shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n clipPos = gl_Position.xyw;')
    shader.fragmentShader =
      `
      varying vec3 clipPos;
      uniform sampler2D grain, reflection;
      uniform bool duel;
    ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec3 stone = texture2D(grain, vMapUv*5.7).rgb;
        float brass = smoothstep(.115,.36,diffuseColor.r-diffuseColor.b);
        totalEmissiveRadiance *= brass;
        float enamel = smoothstep(.08,.31,diffuseColor.b-diffuseColor.r);
        vec3 mineral = vec3(.72,.79,.86)*(.19+stone*1.15);
        diffuseColor.rgb *= mix(mineral,vec3(1.3,1.08,.82),brass);
      `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        float roughnessFactor = clamp(.53 - stone.g*.26 - brass*.17 - enamel*.09,.24,.63);
      `
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .46*brass;')
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec2 relief = vec2(dFdx(stone.g), dFdy(stone.g))*.17;
        normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd()+relief, faceDirection);
      `
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec2 uvMirror = .5 + vec2(.5,-.5)*clipPos.xy/clipPos.z;
        uvMirror += .08*(normal.xy - nonPerturbedNormal.xy);
        vec3 image = textureLod(reflection,uvMirror,roughnessFactor*4.3).rgb;
        float edge = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
        float shine = .12 + .45*edge + .16*brass + .1*enamel;
        outgoingLight = mix(outgoingLight,image*mix(vec3(1.),vec3(1.32,.93,.49),brass),shine);
        if (duel) {
          vec3 slate = vec3(.21,.41,.69)*(.04+stone.g*.19);
          outgoingLight = outgoingLight*.38 + slate + image*.16;
        }
        #include <opaque_fragment>
      `
        )
  }
  const floor = new T.Mesh(new T.CircleGeometry(14, 160), surface)
  floor.receiveShadow = true
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)
  const rim = new T.Mesh(
    new T.CylinderGeometry(14, 14.08, 0.22, 160, 1, true),
    new T.MeshBasicMaterial({ color: 0x938872 })
  )
  rim.position.y = -0.11
  scene.add(rim)
  return floor
}

const shade = document.createElement('canvas')
shade.width = shade.height = 128
const ctx = shade.getContext('2d')
const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
fade.addColorStop(0, '#272346c9')
fade.addColorStop(0.64, '#3c3a6590')
fade.addColorStop(1, '#3c3a6500')
ctx.fillStyle = fade
ctx.fillRect(0, 0, 128, 128)
const shadowMap = new T.CanvasTexture(shade)
shadowMap.colorSpace = T.SRGBColorSpace
const plane = new T.PlaneGeometry(1, 1)
export function shadow(scene, size) {
  const m = new T.Mesh(plane, new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.scale.set(size, size * 0.85, 1)
  scene.add(m)
  return m
}
