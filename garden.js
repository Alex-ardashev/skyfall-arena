import * as THREE from 'three'

const vec = (x, y, z) => new THREE.Vector3(x, y, z)
const color = hex => new THREE.Color(hex)
const { cos, sin, PI, sqrt, max, min } = Math
const tau = PI * 2
const sun = vec(-.64,.78,-.47).normalize()

// One atlas holds a flowering twig and a leafy shoot. Tint and rotate each spray independently.
function foliage(random) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const c = canvas.getContext('2d')
  const ellipse = (x,y,w,h,a,fill) => {
    c.fillStyle = fill
    c.beginPath()
    c.ellipse(x,y,w,h,a,0,tau)
    c.fill()
  }
  for (const leaf of [false,true]) {
    const cx = leaf ? 768 : 256
    for (let i=0; i<32; i++) {
      const t = 2.4*i, r = 206*sqrt(random())
      const x = cx + r*cos(t), y = 256 + r*sin(t)
      c.strokeStyle = leaf ? '#787050' : '#a3787e'
      c.lineWidth = 1.65
      c.beginPath()
      c.moveTo(cx+random()*54-27,310+random()*40)
      c.quadraticCurveTo(cx + (x-cx)*.74,y+36,x,y)
      c.stroke()
      for (let j=0; j<18; j++) {
        const a = j*2.4, d = sqrt(random())*38
        const u = x + d*cos(a), v = y + d*sin(a)
        const light = 83 + 15*random() - 12*sin(a)
        const rot = a + random()
        ellipse(u,v,7,18,rot,'hsl(72 40% '+(light-35)+'%)')
        if (leaf) {
          ellipse(u-2,v-2,5,16,rot,'hsl(57 63% '+(light-7)+'%)')
          continue
        }
        const s = 4+random()*4
        for (let k=0;k<5;k++) {
          const b = a + k*tau/5
          ellipse(u+s*.82*cos(b),v+s*.82*sin(b),s,s*.73,b,'hsl(351 100% '+(light-4*sin(b))+'%)')
        }
        ellipse(u,v,3,2,0,'#e7656f')
        ellipse(u-1,v-.5,1.5,1,0,'#ffec9c')
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

// Mipmapped grain for stone and bark. Stretch it along the local growth axis of each branch.
function grain(random) {
  const b = new Uint8ClampedArray(256*256*4)
  for (let y=0;y<256;y++) for (let x=0;x<256;x++) {
    const i = (y*256+x)*4
    const u = x*tau/256, v = y*tau/256
    const f = sin(13*u+sin(4*v)+3*cos(5*u+v)) + cos(8*u+v+5*cos(6*v-u))
    const grain = 207 + 17*f + random()*64 - 115*random()**7
    b[i] = b[i+1] = b[i+2] = f<-.99 ? grain*.78 : grain
    b[i+3] = 255
  }
  const map = new THREE.DataTexture(new Uint8Array(b.buffer),256,256)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.generateMipmaps = map.needsUpdate = true
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  return map
}

// Soil, bark, ruins, trim, canopy, shrubs, grass, flowers, airborne particles.
// The original colors already encode sun direction and local occlusion.
const palettes = [
  null,
  [0x49323b,0x542a2f,0x483343,0xff5609,0,0x382339,0x492733,0xff6008,0xff7108],
  [0x418955,0xa06a44,0xfff7dc,0xdfa234,0x30ab67,0x3da66d,0x9ae367,0xff5448,0xff7959],
  [0x19304f,0x452a70,0x616d9c,0x52ceee,0x8460ec,0x2d739b,0x3179a3,0x39e8f5,0x84f8ff],
  [0xe8a256,0xae5a31,0xe89b66,0xffd355,0xffa523,0xc98236,0xe4be68,0xffdfa1,0xffcd6a],
  [0x8dbfe2,0x324267,0x6996ba,0x6eeddd,0x8dc0eb,0x6696be,0xb6e5fe,0xdbefff,0xe8ffff]
].map(row => row?.map((hex,i) => color(hex).multiplyScalar([4,1.3,1,1.6,1,2.2,1.1,1.55,1.8][i])))

// Scenery shares one wind field. The shadow pass expands petals in light space.
function batch(scene, time, map = null, crown = false) {
  const pos = [], colors = [], sway = [], indices = [], offsets = [], uv = []
  const sections = []
  const section = slot => sections.push([colors.length,slot])
  function point(p, c, movement = 0, u = p.x*.94 + p.z*.8 + p.y*.43, v = p.y*.65 + p.z*.9 + .04*sin(p.x*3.1)) {
    pos.push(p.x, p.y, p.z)
    colors.push(c.r, c.g, c.b)
    if (map) uv.push(u,v)
    return sway.push(movement) - 1
  }
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d)
  }
  function spray(p,w,h,shade,a,leaf=false) {
    const u = leaf ? .5 : 0
    const base = shade.clone().multiplyScalar(leaf ? .38 : .51)
    quad(point(p,base,.03,u,0),point(p,base,.03,u+.5,0),point(p,shade,.09,u+.5,1),point(p,shade,.09,u,1))
    const dx = w*cos(a), dy = w*sin(a), x = -h*sin(a), y = h*cos(a)
    offsets.push(-dx-x,-dy-y, dx-x,dy-y, dx+x,dy+y, -dx+x,-dy+y)
  }
  function finish() {
    const mesh = new THREE.BufferGeometry()
    const attr = (name, data, size) => mesh.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    attr('position', pos, 3)
    attr('color', colors, 3)
    attr('sway', sway, 1)
    if (crown) attr('offset', offsets, 2)
    if (map) attr('uv', uv, 2)
    mesh.setIndex(indices)
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, map, alphaTest: crown ? .32 : 0 })
    const obj = new THREE.Mesh(mesh,mat)
    obj.castShadow = !!map
    const animate = material => {
      if (crown) material.defines = { CROWN: 1 }
      material.onBeforeCompile = shader => {
        shader.uniforms.uTime = time
        shader.vertexShader = `
          uniform float uTime;
          attribute float sway;
          varying float fade;
          #ifdef CROWN
            attribute vec2 offset;
          #endif
        ` + shader.vertexShader.replace('#include <project_vertex>', `
          float t = position.x + 0.6 * position.z - 1.7 * uTime;
          vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
          fade = position.y < 0.8 ? 1. : smoothstep(4.7, 6.42, -mvPosition.z);
          mvPosition.xyz += modelViewMatrix[0].xyz * sway * (0.65 * sin(t) + 0.35 * sin(1.7*t - uTime));
          #ifdef CROWN
            mvPosition.xy += offset;
          #endif
          gl_Position = projectionMatrix * mvPosition;
        `)
        if (crown && material === mat) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          diffuseColor.rgb /= max(.42,diffuseColor.a);
        `)
        if (material === mat) shader.fragmentShader = 'varying float fade;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
          if (fade < 1. && fade <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837))))) discard;
        `)
      }
    }
    animate(mat)
    if (crown) {
      obj.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking})
      animate(obj.customDepthMaterial)
    }
    scene.add(obj)
    for (const data of [pos, colors, sway, indices, offsets, uv]) data.length = 0
    // Recolor only at a wave boundary. No new geometry or shader programs.
    if (!sections.length) {
      obj.visible = false
      return visible => obj.visible = visible
    }
    const tint = mesh.attributes.color, base = tint.array.slice()
    return (realm,visible=true) => {
      obj.visible = visible
      if (!visible) return
      tint.array.set(base)
      if (realm) sections.forEach(([start,slot],i) => {
        const end = sections[i+1]?.[0] ?? base.length, c = palettes[realm][slot]
        for (let k=start;k<end;k+=3) {
          const value = max(base[k],base[k+1],base[k+2])
          const glow = max(0,value-.38)**2
          tint.setXYZ(k/3,c.r*value + glow*(realm===2 ? .32 : .08), c.g*value + glow*.14, c.b*value + glow*(realm===4 ? .05 : .2))
        }
      })
      tint.needsUpdate = true
    }
  }
  return { point, quad, spray, section, tri: (a,b,c) => indices.push(a,b,c), finish }
}

export function createGarden(scene) {
  let seed = 9246
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const rand = (low, high) => low + (high - low) * random()
  const pick = arr => arr[Math.floor(random() * arr.length)]
  const time = { value: 0 }
  const texture = grain(random)
  const solid = batch(scene,time,texture)
  const barkMesh = batch(scene,time,texture)
  const sprigs = foliage(random)
  const flowers = batch(scene,time,sprigs,true)
  const { point, quad, tri } = solid
  const trees = [
    [-13.55,-11.4, 1.04, .63], [13.7,-8.8, 1.02, 2.57], [16.4,3.8, .73, 1.25],
    [6.8,15.8, 1.1, 3], [-9.2,14.2, .9, -.68], [-16.6,2.1, .83, 1.12]
  ]
  const ruins = [
    [-8.1,-15.7,2.6], [-6.6,-16.2,.9], [9,-15,5.25], [10.8,-13.6,1.3],
    [16,-2.5,2.5], [12.4,10.6,4.6], [14,8.5,1.1], [1,16.9,2.4], [-2.4,16.5,5],
    [-13.7,9.3,2], [-15.6,6.8,1.05], [-15.4,-5.7,5], [-14.6,-8,3.9]
  ]
  const ground = (x,z) => -.035 + max(0, Math.hypot(x,z) - 14.15) *
    (.104 + .039 * sin(x * 1.9 + z) + .038 * sin(z * 1.2 - x))
  const shadows = [...trees.map(([x,z]) => [x,z,.075]), ...ruins.map(([x,z]) => [x,z,.35])]
  function lightAt(x,z) {
    let light = 1
    for (const [px,pz,k] of shadows) {
      light = min(light, ((x-px)**2 + (z-pz)**2) * k)
      if (k<.1) light = min(light,.14+.038*((x-px-3.1)**2+(z-pz-2.2)**2))
    }
    return max(.16,.29 + .69*light + .19*sin(2*x+z) + .18*cos(x-1.6*z)+.08*cos(4*z+8.7*x))
  }

  // The meadow rolls up from the paving, then drops away to exposed rock.
  solid.section(0)
  const sides = 160
  for (let i = 0; i < sides; ++i) {
    const angle = tau * i / sides
    const edge = 21 + sin(9*angle) * .44 + random()
    for (let j = 0; j < 15; ++j) {
      const r = 13.45 + (edge - 13.45) * min(j/12, 1) - (j === 14 ? rand(1,4) : 0)
      const x = r*cos(angle), z = r*sin(angle)
      const y = j <= 12 ? ground(x,z) : j === 13 ? -.6 : rand(-12,-7)
      const c = j <= 12 ? color(0x799139).multiplyScalar(lightAt(x,z)) : color(j===13 ? 0x658977 : 0x6786ab)
      const k = point(vec(x,y,z), c), l = ((i+1) % sides)*15 + j
      if (j) quad(k-1,k,l,l-1)
    }
  }

  // Follow each axis with a parallel frame so the bark and flutes turn with it.
  function tube(path,n,dark,lit,kind='') {
    const bark = kind === 'bark', gold = kind === 'gold'
    const {point,quad,tri} = bark ? barkMesh : solid
    if (!bark) solid.section(gold ? 3 : 2)
    const brown = color(dark), cream = color(lit)
    let prev, side, length=0
    for (let i=0;i<path.length;i++) {
      const [p,r] = path[i]
      const [a,ra] = path[max(i-1,0)], [b,rb] = path[min(i+1,path.length-1)]
      const axis = b.clone().sub(a).normalize()
      if (i) length += p.distanceTo(a)
      if (!side) side = Math.abs(axis.x) < .9 ? vec(1,0,0) : vec(0,1,0)
      const other = axis.clone().cross(side).normalize()
      side = other.clone().cross(axis).normalize()
      const ring = []
      const tilt = (ra-rb)/max(.001,a.distanceTo(b))
      for (let j=0;j<n;j++) {
        const a = j*tau/n
        const norm = side.clone().multiplyScalar(cos(a)).addScaledVector(other,sin(a))
        const groove = j%4
        const cut = kind === 'flutes' || kind === 'broken'
        const ridge = bark ? .965 + .066*cos(a*7+length*.48)+rand(-.024,.024) : cut && groove===2 ? .91 : 1
        const v = p.clone().addScaledVector(norm,r*ridge)
        if (kind === 'broken' && i === path.length-1) v.y += .14*sin(2*a) + .09*cos(3*a)+rand(-.055,.055)
        const light = norm.addScaledVector(axis,tilt).normalize().dot(sun)
        const c = brown.clone().lerp(cream, max(0,light*.87+.13))
        if (bark) {
          c.multiplyScalar((1+.32*sin(9*a+length*.2))*min(1,.51+v.y*.49))
          ring.push(point(v,c,0,cos(a+.5)*.81+.018*sin(length*6),length*.14))
        } else {
          if (cut) c.multiplyScalar([1.13,.91,.69,1.05][groove]*(.74+.26*min(1,length)))
          if (gold) c.lerp(color(0xffedb5),.75*max(0,sin(3*a+.6))**4)
          if (tilt<-.55) c.multiplyScalar(.45)
          ring.push(point(v,c))
        }
      }
      if (prev) for (let j=0;j<n;j++) {
        const k=(j+1)%n
        quad(prev[j],prev[k],ring[k],ring[j])
      }
      prev = ring
    }
    if (!bark || path.at(-1)[1] > .01) for (let i=1;i<n-1;i++) tri(prev[0],prev[i],prev[i+1])
  }

  function sakura(x,z,s,angle) {
    const local = (u,v,w) => vec(x + s*(cos(angle)*u + sin(angle)*w), s*v, z + s*(cos(angle)*w - sin(angle)*u))
    function branch(...path) {
      const points = path.map(([u,v,w,r])=>[local(u,v,w),r*s])
      const r = path[0][3]
      if (r>.28) {
        const curve = new THREE.CatmullRomCurve3(points.map(([p])=>p))
        for (let i=points.length-1;i>0;i--) {
          points.splice(i,0,[curve.getPoint((i-.5)/(path.length-1)),(path[i][3]+path[i-1][3])*.5*s])
        }
      }
      tube(points, r>.28?14:r>.09?7:3, 0x47343c,0xcc8660,'bark')
    }
    for (let i=0; i<8; ++i) {
      const a = i*tau/8, u = cos(a), w = sin(a)
      branch([-.32,rand(1.05,1.44),0,.14],[u*.68,.46,w*.68,.22],[1.56*u,.24,1.67*w,.11],[2.5*u,-.15,2.1*w,0])
    }
    branch([0,-.3,0,.86],[-.05,.8,0,.48],[-.47,1.48,.06,.42],[-.64,1.94,.07,.39],[-.45,2.6,.1,.4],[.46,3.65,0,.32],
      [.63,4.6,.23,.26],[.4,5.2,.16,.17],[.8,6.3,0,.08])
    branch([-.56,1.7,0,.3],[-1.28,2.74,.35,.3],[-2.8,3.65,.23,.21],[-3.4,4.7,-.3,.14],[-4.7,5,-.4,.08])
    branch([-.5,2.47,0,.3],[.67,2.94,-.29,.22],[1.68,3,-.24,.19],[2.5,3.62,-.13,.14],[4.3,4,.28,.05])
    branch([.53,4.37,.17,.22],[-.16,4.85,.54,.19],[-1.54,5.3,.62,.16],[-2.1,6.2,.5,.1])
    // Lower branches bend under the weight of the flowers.
    for (const dir of [-1,1]) {
      const w = dir > 0 ? -.21 : .28, h = dir > 0 ? 2.97 : 2.92
      branch([1.54*dir,h,w,.116],[2.17*dir,h-.29,w+.23,.08],[3.56*dir,h-.49,w+.47,.019],[4.01*dir,h-.26,w+.82,0])
      for (let i=0;i<5;i++) {
        const d = 2.27+i*.32, y = h-.27-.14*sin(i*.88)
        const offset = w+.29+i*.083
        branch([dir*d,y,offset,.036],[dir*(d+.19),y+.08,offset+.38,.019],[dir*(d+.41),y-.07,offset+.57,0])
        const p = local(dir*(d+.33),y-.04,offset+.41)
        flowers.spray(p,.46*s,.23*s,color(i%2?0xffb3bc:0xf3789e),-.43*dir)
      }
    }
    const clumps = [
      [-3.35,4.6,-.3, -4.8,5.1,-.4,1.6],[-2.8,3.65,.23, -3.2,4.1,1.73,1.5],
      [-1.29,2.74,.35, -1.7,4.36,-1.7,1.9],[-1.54,5.3,.62, -2.2,6.2,.5,2],
      [-1.54,5.3,.62, -1.1,5.88,2.35,1.85],[.4,5.2,.16, 0,6.9,-.6,2.24],
      [.4,5.2,.16, 1.82,6.55,.42,1.75],[.56,4.47,.2, 2.6,5.33,-1.12,1.83],
      [.53,4.14,.11, 1.5,4.98,2.1,1.35],[2.5,3.62,-.13, 4.2,4.35,.27,1.63],
      [1.68,3,-.24, 2.9,3.47,1.76,1.17],[2.5,3.62,-.13, 3.64,4.16,-1.5,1.33]
    ]
    for (const [a,b,c,u,v,w,r] of clumps) {
      const elbow = [(a+u)/2+rand(-.2,.2), (b+v)/2+rand(-.3,.1), (c+w)/2]
      branch([a,b,c,.13],[...elbow,.088],[u,v,w,.02])
      const bloom = (dx,dy,dz,size) => {
        const p = local(u+r*dx,v+r*dy,w+r*dz)
        const l = p.clone().sub(local(u,v,w)).multiplyScalar(1/r).dot(sun)
        const light = THREE.MathUtils.clamp(.56 + .5*l + .42*dy + rand(-.22,.19),0,1)
        const col = color(0xa94372).lerp(color(0xffabd1),min(1,light*1.72))
          .lerp(color(0xffefdf),max(0,light*2.35-1.35)).multiplyScalar(.82+light*.61)
        flowers.spray(p,size*s,size*s*rand(.56,.85),col,rand(-.76,.76))
      }
      // Sparse secondary forks under the outer blossom sprays.
      for (let k=0;k<4;k++) {
        const t=k*2.4+rand(-.36,.36)
        const dx = cos(t)*rand(.91,1.39), dz = sin(t)*rand(.92,1.29), dy = rand(-.57,.32)
        const tip = (d,h,l,radius) => [u+r*(dx*d+l*dz),v+r*(dy*d+h),w+r*(dz*d-l*dx),radius]
        const mid = tip(.52,-.13,0,.043)
        branch([...elbow,.063],mid,tip(.85,.06,.02,.025),tip(1,.11,.08,.008))
        branch([...mid.slice(0,3),.032],tip(.75,-.21,.17,.019),tip(.85,-.37,.24,0))
        bloom(dx,dy+.09,dz,rand(.34,.62))
        bloom(dx*.85+dz*.24,dy*.85-.32,dz*.85-dx*.24,rand(.27,.44))
      }
      for (let k=0;k<28;k++) {
        const t = k*2.4, h = rand(-1,1), d = sqrt(1-h*h) * rand(.68,1.08)
        bloom(d*cos(t),h*.43,d*sin(t),r*rand(.21,.49))
      }
    }
  }
  barkMesh.section(1)
  flowers.section(4)
  trees.forEach(t => sakura(...t))
  flowers.section(5)

  // Fluted white marble with worn bronze collars, inset stones and broken tips.
  for (const [x,z,height] of ruins) {
    const rim = (kind,...rows) => {
      const gold = kind==='gold'
      tube(rows.map(([y,r])=>[vec(x,y,z),r]),kind==='flutes'||kind==='broken'?40:16,
        gold?0x9c5d31:0x9da2b6,gold?0xffdb76:0xfff1de,kind)
    }
    const tall = height>=3, h=height
    rim('stone',[-.22,.93],[.34,.93],[.39,.95],[.42,.90],[.53,.81],[.55,.73],[.68,.64])
    rim('gold',[.38,.95],[.43,.95],[.45,.9])
    rim('gold',[.59,.77],[.65,.78],[.72,.69],[.75,.65])
    rim(tall?'flutes':'broken',[.7,.61],[tall?h-.25:h,.53])
    if (h>1.3) {
      rim('stone',[.72,.64],[.79,.67],[.91,.66],[.94,.62])
      rim('gold',[.92,.66],[.99,.64],[1.04,.59])
      rim('gold',[1.12,.622],[1.15,.622])
    }
    if (!tall) continue
    rim('gold',[h-.62,.564],[h-.57,.564])
    rim('gold',[h-.48,.55],[h-.41,.64],[h-.29,.64],[h-.25,.57])
    rim('stone',[h-.29,.57],[h-.17,.59],[h-.06,.82],[h,.88],[h+.08,.89])
    rim('gold',[h+.08,.91],[h+.17,.96],[h+.2,.93])
    rim('stone',[h+.19,.92],[h+.31,.93],[h+.36,.87],[h+.38,.73],[h+.46,.7])
    for (let j=0;j<5;j++) {
      const a=j*tau/5
      const jewel = (w,y,r,c) => point(vec(x+cos(a)*r-sin(a)*w,h-.94+y,z+sin(a)*r+cos(a)*w),color(c))
      const mount = (w,top,bottom,r,hue,gleam) => {
        const north=jewel(0,top,r,hue), south=jewel(0,bottom,r,hue)
        const left=jewel(-w,0,r,hue), right=jewel(w,0,r,hue), center=jewel(0,0,r+.1,gleam)
        tri(north,left,center)
        tri(left,south,center)
        tri(south,right,center)
        tri(right,north,center)
      }
      mount(.174,.54,-.48,.555,0xa35d21,0xffebb2)
      mount(.102,.31,-.26,.62,0x098796,0xbdfffa)
      for (const dir of [-1,1]) {
        tri(jewel(.09*dir,-.22,.578,0xd18c28),jewel(0,-.4,.58,0xffec9c),
          jewel(.019*dir,-1.62,.602,0xf1ba4d))
      }
    }
    solid.section(5)
    for (let j=0;j<15;j++) {
      const a = j*.44, length = rand(.39,2.4)
      let prev
      for (let v=0;v<length;v+=rand(.07,.16)) {
        const r = .61 + .335*min(1,max(0,1.56-v*1.36)) +.036*sin(v*4+a)
        const t = a+.18*sin(3*v+a)
        const p = vec(x+r*cos(t),h+.46-v,z+r*sin(t))
        const l = max(0,sin(t)*sun.z+cos(t)*sun.x)
        const c = color(pick([0x3c663c,0x586938,0x7d8932])).lerp(color(0xc8cd48),l)
        if (prev) quad(point(prev,c),point(p,c),point(p.clone().add(vec(.014,0,.012)),c),
          point(prev.clone().add(vec(.014,0,.012)),c))
        const w = rand(.043,.124), dx = w*cos(20*v), dz = w*sin(20*v)
        quad(point(p,c),point(p.clone().add(vec(dx,-.07,dz)),c),point(p.clone().add(vec(dx*.6,-.19,dz*.6)),c),
          point(p.clone().add(vec(-dx,-.08,-dz)),c))
        prev = p
      }
      if (j%2) flowers.spray(vec(x+.62*cos(a),h+.41,z+.62*sin(a)),.52,.23,color(0xb5c955),sin(a)*.5,true)
    }
  }

  // Group undergrowth around trunks and boulders. Keep the distant valley visible.
  function shrub(x,z,size) {
    const light = lightAt(x,z)
    if (z < -15 && Math.abs(x) < 9) size *= .62
    const col = color(0x397863).lerp(color(0xacc448),light*.64)
    for (let j=0; j<11; j++) {
      const a = j*2.4, r = sqrt(random())*size
      const u = x+r*cos(a), v = z+r*sin(a)
      const h = ground(u,v)+.34*(size-r)
      const shade = col.clone().multiplyScalar(rand(.42,1.55))
      flowers.spray(vec(u,h,v),(.54+.24*sin(a))*size,(.56-.17*cos(a))*size,shade,sin(a),true)
    }
  }
  for (let i=0;i<94;i++) {
    const a=random()*tau, d=rand(16,20)
    shrub(d*cos(a),d*sin(a),rand(.48,1.26))
  }
  solid.section(0)
  for (let i=0; i<46; ++i) {
    const a = random()*tau, d = rand(15.6,19.5), w = rand(.35,1.36)
    const x = d*cos(a), z = d*sin(a), y = ground(x,z)
    const h = w*rand(.3,.72)
    shrub(x-w*.85,z-w*.36,w*.67+.23)
    const top = point(vec(x,y+h*1.1,z),color(0x9aac4d))
    for (let j=0; j<7; ++j) {
      const t = a+j*tau/7, u = w*cos(t), v = w*sin(t)
      const r = rand(.54,.89), light = .81 + .31*sin(t-.76)
      const k = point(vec(x+u,-.1,z+v),color(0x393042))
      point(vec(x+r*u,y+h*rand(.57,.84),z+r*v),color(0x8c827e).multiplyScalar(light))
      point(vec(x+r*u,y+h*rand(.7,.87),z+r*v),color(0x659443).multiplyScalar(light))
      point(vec(x+.78*r*u,y+h*rand(.88,1.05),z+.78*r*v),color(0xa2af55).multiplyScalar(light))
      const l = top+1+(j+1)%7*4
      quad(k,k+1,l+1,l)
      quad(k+1,k+2,l+2,l+1)
      quad(k+2,k+3,l+3,l+2)
      tri(k+3,top,l+3)
    }
  }

  // Grass and wildflowers share a wind field with the blossoms.
  const meadow = batch(scene,time)
  meadow.section(6)
  for (let i=0; i<6300; ++i) {
    const a = random()*tau, d = rand(13.78,19.5)
    const x = d*cos(a), z = d*sin(a)
    const y = ground(x,z), light = lightAt(x,z)
    const size = rand(.16,.62) * min(1,d - 13.45)
    const tip = color(pick([0xb6ce65,0xe6d97d,0xc9c362,0xa3ca75])).multiplyScalar(light)
    const base = color(0x294e44).multiplyScalar(light)
    for (let j=0; j<5; ++j) {
      const t = random()*tau, dx = rand(-.17,.17), dz = rand(-.17,.17)
      const w = size * rand(.033,.098)
      meadow.tri(meadow.point(vec(x+dx-w*cos(t),y-.07,z+dz-w*sin(t)),base), meadow.point(vec(x+dx+w*cos(t),y-.07,z+dz+w*sin(t)),base),
        meadow.point(vec(x+dx*2+.05,y+size*rand(.6,1.14),z+dz*2),tip,size*.24))
    }
  }
  meadow.section(7)
  for (let i=0; i<124; ++i) {
    const a = random()*tau, d = rand(14.03,16.9)
    const c = color(pick([0xffffef,0xffd546,0xfffadc,0xb7b4ff,0xffb5c8]))
    for (let j=0; j<9; ++j) {
      const x = d*cos(a)+rand(-.48,.48), z = d*sin(a)+rand(-.48,.48)
      const y = ground(x,z), p = vec(x,y+rand(.24,.57),z)
      const stem = color(0x4e9856)
      const center = meadow.point(p,color(0xff9f28),.1)
      meadow.tri(center,meadow.point(vec(x-.016,y,z),stem),meadow.point(vec(x+.016,y,z),stem))
      const size = rand(.032,.081), tilt = random()*2
      for (let k=0; k<5; ++k) {
        const edge = angle => meadow.point(p.clone().add(vec(size*cos(angle),size*(.6+sin(angle+tilt)),size*sin(angle))),c,.1)
        meadow.tri(center,edge(k*tau/5),edge(k*tau/5+1.05))
      }
    }
  }
  const field = meadow.finish(), ruinsAndGround = solid.finish()
  const leaves = flowers.finish(), wood = barkMesh.finish()

  const pinks = [0xff94be,0xffc5d2,0xffe6f4]
  const petal = new THREE.InstancedMesh(new THREE.CircleGeometry(1,5),new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),160)
  const dummy = new THREE.Object3D()
  const drift = Array.from({length:petal.count}, (_,i) => {
    petal.setColorAt(i,color(pick(pinks)))
    return { x:rand(-20,20), y:random()*9, z:rand(-17,17), s:rand(.021,.065), v:rand(.65,1.25) }
  })
  petal.frustumCulled = false
  scene.add(petal)
  // Angular basalt and molten seams along the rim.
  const lava = batch(scene,time,texture)
  const hot = color(0xff5504).multiplyScalar(5), coal = color(0x261621)
  for (let j=0;j<320;j++) {
    const a=rand(0,tau), d=rand(14.55,20), w=rand(.07,.55), h=rand(.16,1.58)*min(1,(d-14)/4)
    const x=d*cos(a), z=d*sin(a), y=ground(x,z), tilt=h*rand(-.4,.4)
    const top=lava.point(vec(x+tilt,y+h,z),color(0x613037))
    for (let i=0;i<5;i++) {
      const t=a+tau*i/5, u=w*cos(t), v=w*sin(t)
      const k=lava.point(vec(x+u,y-.18,z+v),random()<.23 ? hot : coal)
      lava.point(vec(x+tilt*.6+u*.72,y+h*rand(.32,.85),z+v*.72),color(i%2 ? 0x341e28 : 0x593139))
      const next = top+1+(i+1)%5*2
      lava.quad(k,k+1,next+1,next)
      lava.tri(k+1,top,next+1)
    }
    if (j%3) continue
    let r=d
    for (let i=0;i<12;i++) {
      const t=a+i*.019
      r=max(14.35,r+rand(-.37,.37))
      for (const b of [r,r+rand(.025,.19)]) {
        const u=b*cos(t),v=b*sin(t)
        const k=lava.point(vec(u,ground(u,v)+.035,v),b===r ? hot : color(0xb01205))
        if (i && b!==r) lava.quad(k-3,k-2,k,k-1)
      }
    }
  }
  const fire = lava.finish()
  // Flames above the ruined columns also appear in the floor reflection.
  const flames = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2,3.8),
    new THREE.ShaderMaterial({
      uniforms:{ time }, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader:`
        varying vec2 p;
        varying float phase;
        void main(){
          vec4 base=modelViewMatrix*instanceMatrix[3];
          phase=instanceMatrix[3].x;
          p=position.xy;
          base.xy+=position.xy;
          gl_Position=projectionMatrix*base;
        }`,
      fragmentShader:`
        uniform float time;
        varying float phase;
        varying vec2 p;
        void main(){
          float t=time*6.+phase, y=p.y;
          float x=p.x+.095*y*sin(6.*y-t)+.05*sin(11.*y-2.*t);
          float flicker=.12*sin(16.*x+t)+.1*sin(27.*x-4.*y+t)+.07*sin(46.*x+11.*y-2.*t);
          float core=1.-smoothstep(.21,.76,abs(x)+(.4+.1*sin(t))*y+flicker);
          core*=smoothstep(-.1,.12,y)*(1.-smoothstep(1.,1.89,y));
          float glow=exp(-3.6*length(p-vec2(0.,.26)));
          gl_FragColor=vec4(vec3(3.,.43,.03)*(glow+core)+vec3(2.,1.3,.24)*core*core*core,1.);
        }`
    }), ruins.length)
  ruins.forEach(([x,z,h],i) => flames.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x,h + (h >= 3 ? .45 : 0),z)))
  scene.add(flames)
  // Overlapping tiers of snow-covered boughs replace the flowering canopy.
  const fir = batch(scene,time,sprigs,true)
  for (const [x,z,s] of trees) for (let i=-2;i<=2;i++) {
    const h=(i ? rand(2.4,5.6) : 7.8)*s
    const u=x+i*z*.076, v=z-i*x*.076
    for (let j=0;j<88;j++) {
      const a=j*2.4, y=j/88, r=h*(.04+.14*(1-y))*rand(.66,1)
      const p=vec(u+r*cos(a),ground(u,v)+h*y,v+r*sin(a))
      const snow = sin(j*.91) > .21
      const frost = snow ? color(0x95e1ff).multiplyScalar(.48+y*.77) : color(0x0d446b).multiplyScalar(.6+1.5*y)
      fir.spray(p,r*1.14,r*.63,frost,-.43*cos(a),!snow)
    }
  }
  const ice = fir.finish()
  let previous = 0
  return (dt,t,camera,realm=0) => {
    time.value = t
    if (previous !== realm) {
      previous = realm
      fire(realm===1)
      flames.visible = realm===1
      ice(realm===5)
      ruinsAndGround(realm)
      wood(realm,realm!==5)
      field(realm,realm!==1)
      leaves(realm,realm!==1 && realm!==5)
      drift.forEach((_,i) => petal.setColorAt(i,realm ? palettes[realm][8] : color(pinks[i%3])))
      petal.instanceColor.needsUpdate = true
    }
    drift.forEach(({x,y,z,s,v},i) => {
      const b = t*v
      const height = realm===1 ? (y+1.5*b)%9 : realm===3 ? y*.55+.45*sin(i+b) : 9-(y+b*.64)%9
      dummy.position.set((x+20+b*1.35)%40-20, height, z+.6*sin(b+i))
      dummy.rotation.set(2*b+i, b, 3*b)
      const size = camera ? s * THREE.MathUtils.smoothstep(camera.position.distanceTo(dummy.position),1,2.4) : s
      if (camera && (realm===3 || realm===5)) dummy.quaternion.copy(camera.quaternion)
      const w = realm===3 ? .28+.2*sin(i+b*3) : realm===5 ? .47 : 1
      dummy.scale.set(size*w*(realm===1 ? .35 : .62),size*w,1)
      dummy.updateMatrix()
      petal.setMatrixAt(i,dummy.matrix)
    })
    petal.instanceMatrix.needsUpdate = true
  }
}
