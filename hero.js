import * as THREE from 'three'
import {daylight, skylight} from './landscape.js'

const { sin, cos, PI, abs } = Math
const vector = (...xyz) => new THREE.Vector3(...xyz)
const ink = 0x15161e, navy = 0x202431, violet = 0x373951, blue = 0x67728b
const skin = 0xffcdb8, white = 0xe9e5d8, gold = 0xcc9557, light = 0xffe3ab
const red = 0xc71930, rose = 0xe33b4c, ruby = 0x791126, cyan = 0x7ab5cc
const hair = 0x211e2c, night = 0x181821, shine = 0x463d51
const steel = 0x85919c, leather = 0x2a2022, ice = 0xa2f9ff
const finish = new Map([
  [hair,1],[night,1],[shine,1], [gold,2],[light,2],[steel,2],
  [cyan,3], [skin,4], [ice,5], [leather,6], [red,7],[ruby,7],[rose,7],
])

const lunar = new Map([
  [hair,0xeee5ff],[night,0xb7a6df],[shine,0xfffcff],[0x1199bd,0x953bec],
  [red,0x9752eb],[rose,0xebbcff],[ruby,0x47206c],[white,0x533581],
  [navy,0x281945],[violet,0xa275de],[cyan,0xcd92ff],[steel,0xb7a2dc],
])

// One surface per joint, including the trim and gems.
export function createHero(mage = false) {
  const root = new THREE.Group()
  const buffers = new Map()
  function joint(parent, x = 0, y = 0, z = 0) {
    const node = new THREE.Group()
    parent.add(node)
    node.position.set(x, y, z)
    return node
  }

  function surface(node, color, rings, edge) {
    if (!buffers.has(node)) buffers.set(node, { xyz: [], rgb: [], detail: [], fiber: [], indices: [] })
    const { xyz, rgb, detail, fiber, indices } = buffers.get(node)
    const n = rings[0].length, start = xyz.length/3, end = rings.length-1
    const c = new THREE.Color(mage ? lunar.get(color) ?? color : color)
    const kind = finish.get(color) || 0
    const tangent = vector(), prev = vector()
    rings.forEach((row, i) => row.forEach(([x, y, z], j) => {
      xyz.push(x, y, z)
      rgb.push(c.r, c.g, c.b)
      detail.push(kind,i/end,sin(j*2*PI/n),edge)
      tangent.fromArray(rings[Math.min(end,i+1)][j]).sub(prev.fromArray(rings[Math.max(0,i-1)][j])).normalize()
      fiber.push(tangent.x,tangent.y,tangent.z)
      const a = start + i * n + j, b = start + i * n + (j + 1) % n
      if (i) indices.push(a - n, a, b, a - n, b, b - n)
    }))
    // Split the end caps to keep their flat normals off the curved walls.
    for (const i of [0,end]) {
      if (rings[i][0].every((v,k)=>abs(v-rings[i][1][k])<1e-5)) continue
      const base = xyz.length/3, from = start + i*n
      for (const data of [xyz,rgb,fiber]) data.push(...data.slice(from*3,(from+n)*3))
      detail.push(...detail.slice(from*4,(from+n)*4))
      for (let j=2;j<n;j++) {
        if (i) indices.push(base+j,base+j-1,base)
        else indices.push(base,base+j-1,base+j)
      }
    }
  }
  function loft(node, color, profile, n = 18, shape, edge = .35) {
    surface(node, color, profile.map(([y, w, d = w, x = 0, z = 0], i) =>
      Array.from({ length:n }, (_, j) => {
        const a = j * 2 * PI / n
        const p = [x + w * sin(a), y, z - d * cos(a)]
        return shape ? shape(p, a, i) : p
      })), edge)
  }
  function oval(node, color, x, y, z, w, h = w, d = w, edge = .2) {
    loft(node, color, Array.from({ length:11 }, (_, i) => {
      const t = i * PI / 10
      return [y - h * cos(t), w * sin(t), d * sin(t), x, z]
    }), 18, null, edge)
  }

  // Sweep a tapered, flattened section along a lock, ribbon or seam.
  function strand(node, color, path, axis = [1,0,0], edge = .18, n = 8) {
    if (path.length >= 4) {
      const samples = n >= 10 ? 3 : 2
      path = path.map(([x,y,z,w,d=w])=>[x,y,z,w,d]).flatMap((b,i,points)=>{
        const a = points[i-1] || b, c = points[i+1], d = points[i+2] || c
        if (!c) return [b]
        return Array.from({length:samples},(_,k)=>{
          const u = k/samples
          return b.map((v,j)=>v+.5*u*(c[j]-a[j]+u*(2*a[j]-5*v+4*c[j]-d[j]+u*(3*(v-c[j])+d[j]-a[j]))))
        })
      })
    }
    surface(node, color, path.map(([x, y, z, w, d = w], i) => {
      const next = path[Math.min(i + 1, path.length - 1)], prev = path[Math.max(0, i - 1)]
      const t = vector().fromArray(next).sub(vector().fromArray(prev)).normalize()
      const v = vector(...axis).cross(t)
      if (v.lengthSq() < 1e-6) v.set(0, 0, 1)
      v.normalize()
      const u = vector().crossVectors(t, v)
      return Array.from({ length:n }, (_, j) => {
        const a = j * 2 * PI / n
        return vector(x, y, z).addScaledVector(u, w * sin(a)).addScaledVector(v, -d * cos(a)).toArray()
      })
    }), edge)
  }
  function gem(node, x, y, z, w, h, color = cyan) {
    const s = Math.sign(z), center = z+s
    loft(node, gold, [[y-h,0,0,x,center],[y,w,1.3,x,center],[y+h,0,0,x,center]], 4, null, .07)
    loft(node, color, [[y-h*.72,0,0,x,center+s*.6],[y,w*.68,1.65,x,center+s],[y+h*.72,0,0,x,center+s*.6]], 4, null, .07)
  }

  // All model dimensions below are in centimeters.
  const pose = joint(root)
  pose.scale.setScalar(.01)
  const body = joint(pose), head = joint(body, 0, 49), skirt = joint(pose)
  const pony = joint(head, 0, 35, 10)
  const sides = [-1,1]
  const limbs = []

  head.scale.setScalar(.8)
  loft(head, skin, [[4.8,1.3,1.4,0,-6.8],[5.3,3.8,4,0,-5.7],[7,7.1,8.7,0,-2.1],
    [10,10,11.45],[13,11.6,11.9],[16,12.3,12.15],[19,12.5,12.42],[24,12.4,12],
    [30,10.9,10],[34,8,7],[37,1]], 36, ([x,y,z]) => [x,y,z<0?z*.69-3.85:z])
  loft(head,skin,[[13.2,.3,.2,0,-12],[14,.78,.8,0,-12.15],[15,.46,.54,0,-12.05],[18,.05,.01,0,-12]])
  strand(head, 0xb24e65, [[-1.9,10.54,-11.8,0],[0,10.32,-12,.18],[1.9,10.54,-11.8,0]], [0,1,0], 0)
  strand(head, 0xffaaa0, [[-1,10.1,-11.9,0],[0,10,-11.97,.2],[1,10.1,-11.9,0]], [0,1,0], 0)
  for (const s of sides) {
    oval(head, skin, s*12.3, 14.5, 0, 2.2, 3.4, 1.8)
    oval(head, gold, s*13.4, 12, -.3, 1.1)
    gem(head, s*13.4, 8.6, -.35, 1.25, 2.7)
    // Eyes and lashes
    oval(head, white, s*5.15, 17.7, -11.58, 4, 2.89, 1.22, 0)
    oval(head, ink, s*5.1, 17.9, -12.4, 2.43, 2.76, .64, 0)
    oval(head, 0x1199bd, s*5.1, 17.45, -12.57, 2.09, 2.12, .6, 0)
    oval(head, navy, s*5.1, 18.2, -12.82, 1.38, 1.78, .47, 0)
    oval(head, ink, s*5.1, 18.1, -13, .76, 1.36, .34, 0)
    oval(head, 0xf0ffff, s*5.1-.93, 18.97, -13.35, .63, .67, .2, 0)
    oval(head, 0xabffff, s*5.1+.88, 16.35, -13.15, .41, .32, .15, 0)
    strand(head, ink, [[s*6,15.2,-12,.08],[s*7.9,15.8,-12,.2],[s*9,16.9,-11.8,0]], [0,1,0], 0)
    strand(head, ink, [[s*8,19.5,-12.39,.4],[s*9.3,19.8,-12,.23],[s*10.4,20.2,-11.6,0]], [0,1,0], 0)
    strand(head, ink, [[s*1.35,18.3,-12.7,.1],[s*3.4,19.86,-12.84,.68],[s*6,20.3,-12.77,.87],
      [s*8.15,20,-12.38,.9],[s*10.4,21,-11,.05]], [0,1,0], .04)
    strand(head, ink, [[s*1.8,22.64,-12.7,.14],[s*5.7,23.9,-12,.55],[s*9.7,23.8,-10,.12]], [0,1,0], .02)
  }

  // Scalp, fringe and temple locks.
  loft(head, hair, [[8,12.2,12,0,2],[16,14.2,14,0,1.5],[26,15,14.8,0,1],[32,13.6,13.8],
    [37,9.1,10],[39.5,4,5],[40,0]], 32, ([x,y,z],a,i) =>
      [x,y+(i<2?(i?12:18)*Math.max(0,cos(a))**.45:0),z])
  for (const s of sides) {
    for (let i=0; i<5; i++) {
      const a = (.37 + i*.27)
      strand(head, i%2?night:hair, [[0,38,5,4,2],[s*11*sin(a),36,-11*cos(a),5,2.4],
        [s*15*sin(a),28,-15*cos(a),3.7,2.6],[s*13.2*sin(a+.24),20-i*.85,-14*cos(a+.18),1.2,1.1],
        [s*12*sin(a+.24),16-i,-13*cos(a+.14),0,0]])
      strand(head, shine, [[s*7*sin(a),37,-9*cos(a),0],[s*15*sin(a),31,-16*cos(a),.48,.26],
        [s*16*sin(a),27,-17*cos(a),.23,.18],[s*14*sin(a+.24),19-i,-14*cos(a+.18),0,0]], [cos(a),0,s*sin(a)],0)
    }
    strand(head, hair, [[s*9,33,-7,4,2],[s*13,23,-7.5,4,3.8],[s*12,13,-8,3.4,2.2],
      [s*13,3,-8,2.6,1.5],[s*16,-9,-12,1.4,.85],[s*13,-14,-15,0,0]])
    strand(head, shine, [[s*14,28,-10.6,0],[s*12,23,-11.4,1.4,.5],[s*12,14,-10,.5],[s*14,3,-8,0]])
    strand(head, night, [[s*11,29,2,5,5],[s*13,18,4,4,3],[s*14,9,5,3],[s*19,3,8,0]])
    strand(head, hair, [[s*9,34,-6,1],[s*16,24,-6,1.2],[s*15,11,-7,.45],[s*17,2,-9,.52],[s*20,-8,-10,0]])
    strand(head, shine, [[s*14,19,-6,.25],[s*16,7,-8,.42],[s*15,-2,-12,.29],[s*12,-8,-15,0]])
    strand(head, gold, [[s*9,30,-12,.44],[s*14,24,-10,.84],[s*17,20,-7,0]])
    gem(head, s*13.8,25,-10,2,3.9)
  }
  strand(head, hair, [[5,37,-7,4,2],[1,32,-14,5,2.2],[-1.2,26,-15,3.7,2],[.4,17,-14,0]])
  strand(head, shine, [[3,36,-11,0],[1,32,-16,2,.56],[-1,27,-17,0]])
  strand(head, hair, [[2,38,-3,1.8],[-1,42,-7,1.25],[-7,44,-7,.6],[-11,43,-5,0]])

  // Curved overlapping locks and fine loose strands along the silhouette.
  for (let i=-4;i<=4;i++) {
    const f=i/4, d=abs(f), curl=sin(i*4.3), end=-73+15*d+9*f+6*curl
    const lock=[[0,-2,-1,3,3],[f*4,2,7,4,3.8],[f*7-1,3-d,13,4.7,4],
      [f*11-1,-1-d*2,20-d*4,5,4.6],[f*12-1,-8,24-d*4,5.1,4.4],
      [f*13-4,-21+d*3,27-d*6+curl*2,5,4],[f*15-13,-34+d*7,31-d*6+curl*3,4.7,4],
      [f*16-26,end*.63-2,36-d*6+curl*3,4.3,3.4],[f*15-36,end*.79,41+4*curl-d*7,3.1,2.4],
      [f*16-41,end*.92,46+4*curl-d*7,1.55,1.25],[f*18-43+curl*4,end,49-d*10,0,0]]
    if (mage) {
      for (const point of lock) {
        const k = Math.max(0, -point[1]/73)
        point[0] = f*(11+15*k) + 6*sin(k*5+i) * k
        point[1] = point[1]*1.36 - 9
        point[2] *= .65
      }
    }
    strand(pony,i%2?night:hair,lock,[1,0,0],.22,12)
    if (d>=.5) strand(pony,i%2?shine:night,lock.slice(2).map(([x,y,z,w],j)=>
      [x+f*(1+.8*j),y-j*.35,z+2*cos(j),j?w*.21:0]),[0,0,1],0,10)
  }
  if (mage) {
    strand(head,light,[[16,32,-8,0],[12,32,-11,1],[9,27,-12,1.8],[11,22,-13,1.6],[17,22,-10,0]], [0,0,1])
    gem(head,13,18,-11,1.8,4)
  } else gem(head,0,42,20,3.8,5.4)
  for(const s of sides) {
    if (!mage) {
      strand(head,ruby,[[0,38,13,3,3],[s*12,40,13,6,3],[s*18,42,12,5,2],[s*19,46,10,0]], [0,1,0])
      strand(head,red,[[0,41,16,3,3],[s*9,43,17,5,2],[s*16,45,15,6,2],[s*18,48,13,3,2],[s*18,51,12,0,0]], [0,1,0])
      strand(head,rose,[[0,41,20,0],[s*9,45,19,1.8,1],[s*16,49,17,0]], [0,1,0])
      strand(head,gold,[[s*13,39,17,.47],[s*15,44,17,.8],[s*16,50,14,.32]])
      strand(head,gold,[[s*7,34,11,1.4],[s*19,36,9,1.3],[s*23,36,6,0]])
    }
    const ribbon = joint(head, s*6,mage ? 27 : 39,13)
    const ribbonPath = [[0,0,0,3,1],[s*10,-3,6,4.3,1],[s*15,-10,12,3.8,1],[s*16,-21,16,3.4,.8],
      [s*20,-30,20,3.6,.7],[s*29,-36,25,3.6,.6],[s*35,-42,27,3,.65],[s*35,-49+s*4,24,0,0]]
    if (s<0) for(const p of ribbonPath) p[0] += .28*p[1]
    strand(ribbon,red,ribbonPath,[1,0,0],.25,10)
    strand(ribbon,gold,ribbonPath.map(([x,y,z,w])=>[x+s*w*.64,y,z+.7,.43,.36]),[1,0,0],0)

    // Rear panels of the coat.
    const tail = joint(skirt, s*10, 11, 8)
    if (mage) tail.scale.set(1.38,1.1,1.1)
    const panels=[[0,0,0,5,2],[s*4,-12,8,7.3,2],[s*9,-28,16,10.5,2],
      [s*17,-44,24,11.9,1.8],[s*23,-57,30,9,1.4],[s*23,-67,34,6.6,1],[s*17,-78,38,0,0]]
    strand(tail,white,panels,[1,0,0],.48,12)
    strand(tail,violet,panels.map(([x,y,z,w,d],j)=>[x,y,z+d-.2,w*(j===3 ? .47 : .63),w ? .64 : 0]),[1,0,0],.1,12)
    for(const dir of sides) {
      strand(tail,gold,panels.map(([x,y,z,w,d])=>
        [x+dir*w*.69,y,z+d*.68,w*.054,w*.048]),[1,0,0],0)
      strand(tail,light,[[s*16,-44,27,0],[s*21+dir*3,-54,31,.46],
        [s*23+dir*4.8,-61,34.4,.62],[s*22+dir*2.7,-67,36,.44],[s*19,-73,38,0]])
    }
    gem(tail,s*22,-62,33,3.5,7)
    const sash = [[0,1,3,4.3,2],[s*2,-8,12,4.6,1.4],[s*4,-22,19,3.9,1.3],
      [s*4,-35,26,3.1,1.2],[s*2,-45,29,2.3,.7],[s*8,-59,33,0,0]]
    strand(tail,red,sash,[1,0,0],.21,10)
    strand(tail,ruby,sash.map(([x,y,z,w,d])=>[x-s*w*.52,y,z+d*.79,w*.27,d*.24]))
    strand(tail,light,sash.map(([x,y,z,w,d])=>[x-s*w*.36,y,z+d*1.04,w*.09,d*.18]))

    const thigh = joint(pose,s*8,-1)
    const shin = joint(thigh,0,-41)
    const foot = joint(shin,0,-41)
    const upper = joint(body,s*18,40)
    const lower = joint(upper,0,-28)
    const hand = joint(body)
    const tip = mage ? joint(hand) : joint(hand,7,119)
    limbs.push({s, ribbon, tail, thigh, shin, foot, upper, lower, hand, tip})
  }

  // Wrapped ivory jacket over a high dark collar.
  loft(body,skin,[[40,6.8],[45,5.1],[56,5.5]])
  loft(body,white,[[-4,16,11],[6,14,9],[14,12.2,8.8],[17,13.5,9.7],[19,12.9,9.5],
    [22,13.9,10],[26,15,11.8,0,-1],[30,16.6,13,0,-1.7],[33,17.1,12.7,0,-1.8],
    [36,17.7,10.6,0,-.8],[39,18.3,9],[42,16,8.8],[45,6.4,6.4]],32,
    ([x,y,z],a)=>[x,y+(y<22 ? .8*sin(a*3) : 0),z+.34*cos(a*8)*sin(y*.22)])
  loft(body,navy,[[42.3,13,9.3],[44,10,8.8],[50.3,9.5,8.1]])
  loft(body,gold,[[48.9,9.6,8.3],[49.6,9.9,8.8],[50.6,9.6,8.4]],24,null,.08)
  for(const s of sides) {
    for(const dir of sides) {
      const lapel=[[s*9,44,dir*5.7,3.8,1.8],[s*9,39,dir*9.5,4,1.9],
        [s*6,33,dir>0?10:-14,3.5,1.6],[s*2,27,dir>0?10:-13.6,3,1.2],[-s*9,14,dir*7,2,1.4]]
      strand(body,leather,lapel)
      strand(body,steel,lapel.map(([x,y,z,w,d])=>[x-s*w*.48,y,z+dir*d*.86,.34]),[1,0,0],.06)
      strand(body,gold,lapel.map(([x,y,z,w,d])=>[x+s*w*.64,y,z+dir*d*.73,.57]),[1,0,0],.06)
    }
  }
  gem(body,0,39,-10,3.8,6)
  gem(body,0,34,11,5.2,8)
  for(const s of sides) {
    strand(body,gold,[[0,31,12,0],[s*6,36,12,.72],[s*11,39,10,.56],[s*15,39,7,0]])
    strand(body,navy,[[s*16,37,5,0],[s*13,29,6,2.1,1],[s*10,21,6,2.4,1],[s*8,15,7,1.1,.8]])
    strand(body,gold,[[s*16,37,6,0],[s*13,29,7,.38],[s*10,21,7,.43],[s*8,15,8,0]])
  }
  loft(skirt,navy,[[-23,31,26],[-20,29.8,25.6],[-15,26.8,23.5],[-8,22.6,20],
    [-2,20,16.4],[4,17.9,13.6],[11,13,10]],90,pleats)
  function pleats([x,y,z],a) {
    const k=1+cos(a*15)*Math.max(0,8-y)*.00245
    return [x*k,y+Math.max(0,-y)*(.15*cos(a)-.046*cos(5*a)+.027*cos(15*a)),z*k]
  }
  loft(skirt,violet,[[-22,31.2,26.5],[-19,29.8,25.6],[-15.3,27.6,24.3]],90,pleats,.1)
  loft(skirt,gold,[[-22.3,31.6,26.9],[-21.6,31.6,26.9],[-20.9,31.1,26.6]],90,pleats,.07)
  loft(skirt,steel,[[-16.1,28.5,24.9],[-15.4,28,24.7]],90,pleats,.05)
  for(let i=0;i<15;i++) {
    const a=2*PI*i/15
    strand(skirt,gold,[[23*sin(a),-5,-19*cos(a),0],[29.5*sin(a),-15+2*cos(a),-26*cos(a),1.5,.75],
      [32*sin(a),-19+2.6*cos(a),-28*cos(a),0]], [cos(a),0,sin(a)], .02)
  }
  loft(skirt,ruby,[[5.5,17,13],[15,13,10]])
  loft(skirt,red,[[8,16.3,12.7],[13.2,14.4,11.5]])
  loft(skirt,leather,[[6,17.3,13.8],[10,16.1,13.6]],24,([x,y,z],a)=>[x,y+1.6*sin(a),z])
  loft(skirt,gold,[[11,15.8,12.8],[12.5,15,12.4]],24,null,.08)
  for (const dir of sides) gem(skirt,0,11,13*dir,5.9,5.9)
  for(const { s, thigh, shin, foot, upper, lower, hand } of limbs) {
    // Tapered leather boots with layered greaves and raised heel guards.
    loft(thigh,navy,[[-44,5.1],[-40,5.9,6.1],[-34,6.3,6.8],[-23,7.8,8.4],[-14,8.4,9.3],[2,8,9.2]])
    loft(thigh,leather,[[-41,5.9,6.2],[-34,6.4,7],[-24,7.8,8.6],[-19,8.3,9]])
    loft(thigh,gold,[[-21,8.2,9],[-19.8,8.4,9.4],[-19,8.3,9.2]])
    strand(thigh,violet,[[s*6,-37,0,0],[s*7.9,-24,0,2.1,1],[s*8.6,-17,0,0]],[0,0,1])
    loft(shin,leather,[[-43,3.8,4.4],[-37,4.1,4.9],[-34,3.7,4.1],[-29,3.9,4.8,0,.4],
      [-23,5.2,5.6,0,1.1],[-16,6.3,6.8,0,1.3],[-11,6.5,6.8,0,.9],[-6,6.2,6.4],[0,6,6.1],[3,4]])
    loft(shin,steel,[[-9,6.8,7.2,0,.7],[-7,6.7,7,0,.6],[-3,6.3,6.6]],20)
    loft(shin,gold,[[-9.8,6.7,7.1,0,.8],[-9,6.97,7.4,0,.8],[-8.3,6.8,7.2,0,.7]])
    strand(shin,violet,[[0,-35,-4,0],[0,-19,-5.7,3.6,1],[0,-7,-6.2,5.3,1.5],[0,4,-6,0]])
    gem(shin,0,-3,-6,3.5,6)
    for (const d of sides) {
      strand(shin,gold,[[d*3,-31,2,0],[d*4.4,-20,5,.36],[d*4,-14,6.4,.51],[0,-10,8,.35]])
      strand(shin,steel,[[d*2.7,-34,3,0],[d*3,-28,3,.56],[0,-23,7,.28]])
    }
    strand(shin,blue,[[0,-34,4,0],[0,-18,8,1.15,.62],[0,-10,8,0]])
    gem(shin,0,-13,7.7,2.5,4.7)
    loft(shin,gold,[[-38.8,4.3,5],[-37.8,4.7,5.4],[-37.1,4.4,5.2]])
    loft(foot,ink,[[-10.5,2.8,2.8,0,2],[-6,3.2,4,0,2],[-4,3.8,4,0,2]])
    loft(foot,leather,[[-10.6,4.7,6.6,0,-10],[-9,5,9,0,-8],[-8,5.1,10.6,0,-6],[-5,4.9,11.4,0,-6],
      [-3,4.7,9,0,-3.4],[0,4.3,7,0,-1.4],[4,4,4.6]])
    loft(foot,gold,[[-8.6,5.2,10.6,0,-6],[-7.6,5.3,11.5,0,-6]],18,null,.04)
    strand(foot,steel,[[0,2,5,0],[0,-4,5.5,3.2,.65],[0,-8,5.1,1.4,.62],[0,-10,4.8,0]])
    gem(foot,0,-2,-10,2.6,2.5)

    // Fluted shoulder plates over gathered sleeves.
    loft(upper,skin,[[-30,3.7],[-27,4.1],[-22,4.45],[-19,4.95],[-13,5.2],[1,5.5]])
    loft(upper,white,[[-16,5.8],[-12,7],[-8,7.8],[-5,7.4],[1,7.6],[3,5.6],[4,3]],24,
      ([x,y,z],a)=>[x,y+sin(5*a),z+.42*sin(8*a)])
    loft(upper,navy,[[-16,6.1],[-12,7.3]])
    loft(upper,gold,[[-15.7,6.35],[-14.9,6.7],[-14.2,6.6]],18,null,.12)
    const crest = ([x,y,z],a)=>[x+s*1.3,y+Math.min(1,(5-y)*.15)*(1.1*s*sin(a)+1.35*cos(2*a)),z]
    loft(upper,steel,[[-9.7,9.6,9.3],[-6.3,9.9,9.2],[-3,8.7,8.6]],24,crest)
    loft(upper,gold,[[-10,9.7,9.4],[-9.4,10,9.7],[-8.5,9.8,9.5]],24,crest)
    loft(upper,navy,[[-6.3,10.3,9.8],[-3,10,9.5],[1,9.1,8.8],[3.6,6.9,6.9],[5,3.6,4],[5.3,.1]],24,crest)
    loft(upper,light,[[-7,10.3,9.8],[-6.5,10.6,10.2],[-5.7,10.3,9.9]],24,crest)
    strand(upper,gold,[[s*10,-3,-6,.62],[s*11,1,-2,.75],[s*9,3,5,.92],[s*5,1,8,.76],[s*1,-3,10,.5]])
    strand(upper,ruby,[[s*9,1,3,0],[s*11,-5,4,2.1,.9],[s*10,-11,6,1.6,.6],[s*13,-20,9,0]])
    gem(upper,s*2,-4,9.8,3.4,4.2,red)
    gem(upper,s*2,-4,-9.6,3,4.1)
    loft(lower,leather,[[-27,3],[-22,3.4],[-12,4.4],[-7,5],[-2,4.4],[2,4.1],[5,4.6]])
    loft(lower,white,[[-17,4.7],[-10,5.8],[-5,6.1],[-2,6.3]])
    loft(lower,gold,[[-4,6.3],[-2.7,6.9],[-2,6.3]])
    for (const d of sides) {
      strand(lower,steel,[[0,1,d*4,0],[0,-4,d*6,4.1,.9],[0,-12,d*5.3,3.6,1],[0,-22,d*3.4,0]])
      strand(lower,navy,[[0,-2,d*6.4,0],[0,-9,d*6.1,2.7,.9],[0,-20,d*4.4,0]])
      gem(lower,0,-8,d*6,1.9,3.8)
    }
    loft(lower,gold,[[-24,3.8],[-23,4.2],[-21,3.9]])

    // Glove, fingers and the two winged hilts.
    oval(hand,leather,0,0,0,4.2,5.1,3.8)
    for (let j=-3;j<=3;j+=2) {
      strand(hand,leather,[[2,j,-2.5,.75],[3.6,j,-1,1.14],[3.6,j,1.7,1.08],[1.2,j,3.5,.92],
        [-1,j,3.4,.74]],[0,1,0])
    }
    strand(hand,navy,[[-3,3,1,1.5],[-2,2,3,1.5],[1,1,3.8,1.1]],[0,1,0])
    if (mage) {
      loft(lower,navy,[[-24,11,10],[-21,10,9],[-8,6],[-2,6]])
      loft(lower,light,[[-25,12,11],[-23,11,10],[-22,11,10]],24)
      loft(lower,violet,[[-21,10,9],[-19,10,9]],24)
      continue
    }
    loft(hand,ruby,[[-14,1.4],[12,1.4]],8)
    loft(hand,gold,[[-17,0],[-13.5,2.6],[-11,1.9]])
    loft(hand,gold,[[6,2.2],[9,4.9],[14,2]])
    for (const d of sides) {
      strand(hand,gold,[[0,8,0,3,3],[d*6,10,0,2.6,2.3],[d*10,13,0,2,1.5],
        [d*13,18,0,1.25,1.1],[d*17,22,0,0,0]],[0,1,0])
      strand(hand,steel,[[d*3,11,0,1.9],[d*8,15,0,1.2],[d*10,21,0,0]],[0,1,0])
      strand(hand,light,[[d*3,8,0,1],[d*10,10,0,1.3],[d*15,14,0,0]],[0,1,0])
      gem(hand,0,10,d*3.4,4.3,5.7)
    }
    // A continuous luminous bevel surrounds a curved blue and silver spine.
    const blade = [[13,3.6,1,0],[20,5.6,1.6,0],[32,5,1.5,.3],[53,4.4,1.3,.5],
      [76,4,1,1],[92,3.6,.9,1.8],[107,2.55,.65,4.4],[119,0,0,7]]
    loft(hand,ice,blade,4,null,0)
    loft(hand,steel,blade.map(([y,w,d,x])=>[y,w*.7,d*1.7,x+w*.09]),4,null,.06)
    loft(hand,0x153366,blade.map(([y,w,d,x])=>[y,w*.5,d*1.98,x+w*.1]),4,null,.06)
    loft(hand,gold,[[14,5,2.6],[18,4,3.6],[24,3,3.7],[33,.1,2.4]],4,null,.12)
    loft(hand,navy,[[15,2.7,3.1],[22,2.2,4.2],[30,.1,2.9]],4,null,.05)
    for (const d of sides) {
      gem(hand,0,20,d*2.9,1.91,4.4)
      strand(hand,ice,blade.slice(2).map(([y,w,l,x],j)=>[x+w*.1,y,d*l*1.96,j ? w*.095 : 0,j&&w ? .14 : 0]),[1,0,0],0)
      for (const y of [34,42]) strand(hand,light,[[.8,y-3,d*2.9,0],[.8,y,d*2.9,1,.46],[.8,y+3,d*2.9,0]])
    }
  }

  const flash = { value:0 }, time = { value:0 }
  const paint = new THREE.ShaderMaterial({
    uniforms:{ flash,time, daylight, skylight },
    vertexColors:true,
    vertexShader:`
      attribute vec4 detail;
      attribute vec3 fiber;
      varying vec3 tint, n, view, axis, local;
      varying vec4 info;
      void main() {
        vec4 p = modelMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * viewMatrix * p;
        tint = color;
        n = mat3(modelMatrix)*normal;
        axis = mat3(modelMatrix)*fiber;
        view = cameraPosition-p.xyz;
        local = position;
        info = detail;
      }`,
    fragmentShader:`
      varying vec3 tint, n, view, axis, local;
      varying vec4 info;
      uniform vec3 daylight, skylight;
      uniform float flash, time;
      void main() {
        vec3 N = normalize(n), V = normalize(view);
        vec3 L = normalize(vec3(-.64,.78,-.47)), H = normalize(L+V);
        vec3 R = reflect(-V,N);
        vec3 sun = daylight, sky = mix(skylight, vec3(.51,.68,1.), .4);
        float nl = dot(N,L), nv = clamp(dot(N,V),0.,1.);
        float edge = pow(1.-nv,3.);
        float gloss = max(0.,dot(H,N));
        float wrap = max(0.,.24+.76*nl);
        float hem = clamp(.5+.5*N.y,0.,1.);
        vec3 indirect = mix(vec3(.32,.23,.27),sky*.84,hem);
        vec3 lit = indirect+sun*.86*wrap;
        vec3 col = tint*lit;
        float id = floor(info.x+.5), lengthwise = info.y;
        vec3 rim = mix(sky*.19,sun*.8,smoothstep(-.4,.45,nl));
        if (id == 1.) {
          // A pair of narrow, offset reflections following the hair fibers.
          vec3 T = normalize(axis);
          float angle = dot(T,H);
          float fiber = info.z*6.+.9*sin(lengthwise*9.);
          float stripe = (sin(fiber*2.7)+.4*sin(fiber*5.2))*(1.-smoothstep(.2,.8,fwidth(fiber)));
          float band = angle+.12+.025*stripe;
          float sheen = exp(-30.*band*band)+.22*exp(-190.*(band-.24)*(band-.24));
          col = tint*(.85*lit+.13)*(.86+.11*stripe+.36*lengthwise);
          float silk = dot(T,V)-.21+.04*stripe;
          col += vec3(.13,.12,.17)*(sheen*(.22+.78*wrap)+.3*exp(-48.*silk*silk))*(.62+.38*nv);
          rim *= .63;
        } else if (id == 2. || id == 6.) {
          // Sun, sky, courtyard and a soft reflection of the bright horizon.
          vec3 env = mix(vec3(.32,.18,.16),sky*1.7,smoothstep(-.24,.32,R.y));
          env += vec3(1.25,1.08,.82)*exp(-45.*R.y*R.y);
          vec3 reflection = tint*(env+.29*lit)+sun*pow(gloss,62.)*2.;
          col = id == 2. ? reflection : mix(col,reflection,.19)+.05*sky*pow(gloss,20.);
          rim *= id == 2. ? 1.22 : .8;
        } else if (id == 3. || id == 5.) {
          float glint = exp(-.014*pow(abs(local.y-mod(time*67.,190.)),2.));
          col = id == 5. ? vec3(.79,1.55,1.92)+vec3(1.38,.55,.44)*glint :
            tint*(.38+.96*hem)+vec3(.09,.24,.46)*edge+vec3(.7,.94,1.)*pow(gloss,8.);
        } else if (id == 4.) {
          vec2 cheek = (vec2(abs(local.x),local.y)-vec2(7.5,14.))/vec2(4.,2.);
          float blush = exp(-dot(cheek,cheek))*smoothstep(8.,11.,-local.z);
          col = tint*(.43+.64*lit)*mix(vec3(1.),vec3(1.,.58,.59),blush);
          col += vec3(.33,.061,.03)*edge;
          rim *= .42;
        } else {
          if (tint.g > .97 && tint.b > .97) col = tint;
          col += (id == 7. ? tint*.31+.035 : vec3(.025))*pow(gloss,16.);
          rim *= .59;
        }
        col = col*(1.-edge*info.w*.53)+rim*edge;
        gl_FragColor = vec4(mix(col,vec3(1.,.35,.34),.65*flash),1.);
        #include <colorspace_fragment>
      }`
  })
  for (const [node, {xyz,rgb,detail,fiber,indices}] of buffers) {
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
    geom.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
    geom.setAttribute('detail',new THREE.Float32BufferAttribute(detail,4))
    geom.setAttribute('fiber',new THREE.Float32BufferAttribute(fiber,3))
    geom.setIndex(indices)
    geom.computeVertexNormals()
    const mesh = new THREE.Mesh(geom,paint)
    mesh.castShadow = true
    node.add(mesh)
  }
  buffers.clear()

  const aura = new THREE.ShaderMaterial({
    side:THREE.DoubleSide, transparent:true, depthWrite:false,
    uniforms:{ time },
    vertexShader:`
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float time;
      void main() {
        float u = p.y / 126.;
        float x = abs(p.x-.8*u-6.*pow(max(0.,u-.54)*2.,2.));
        float glow = exp(-.19*x)*smoothstep(.09,.22,u)*smoothstep(0.,.09,1.-u)*smoothstep(0.,.22,1.-x/27.);
        float shine = exp(-.45*abs(p.y-mod(time*64.,180.))-.045*x);
        gl_FragColor = vec4(mix(vec3(.52,.92,1.35),vec3(1.3,2.4,3.),shine),glow*.18+shine*.35);
        #include <colorspace_fragment>
      }`
  })
  aura.forceSinglePass = true
  const halo = new THREE.PlaneGeometry(56,115).translate(2,68,0)
  for (const {hand, tip, s} of limbs) {
    if (!mage) {
      hand.add(new THREE.Mesh(halo,aura))
      continue
    }
    const tint = new THREE.Color(s > 0 ? 0xff671e : 0x4abaff).multiplyScalar(2.4)
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(8), new THREE.MeshBasicMaterial({ color:tint }))
    crystal.scale.y = 1.45
    tip.add(crystal)
    const orbit = new THREE.TorusGeometry(13,.68,5,32)
    for (const tilt of [-.9,.9]) {
      const loop = new THREE.Mesh(orbit, new THREE.MeshBasicMaterial({color:0xffe6af}))
      loop.rotation.x = tilt
      tip.add(loop)
    }
  }

  let stride = 0, lift = 0, bank = 0, impact = 0, wind = 0, sway = 0
  let lastAction = '', lastP = 0, recovery = 1, remaining = 0, brace = 0
  const { lerp:mix, damp, clamp, smoothstep } = THREE.MathUtils
  const offset = vector(), lastPosition = vector()
  const joints = [pose, body, skirt, head, ...limbs.flatMap(
    ({thigh,shin,foot,upper,lower,hand})=>[thigh,shin,foot,upper,lower,hand])]
  const previous = joints.map(node=>node.quaternion.clone())
  function update(dt, {time:t=0, speed=0, airborne=false, vy=0, attack='', progress:p=0,
    dash=0, hurt=0, turn=0, landing=0, parry=0, counter=0, casting=null}) {
    // Keep the cross through impact, then open both arms on a successful parry.
    brace = attack || dash ? 0 : Math.min(brace+dt*17,1,Math.max(parry/.43,counter/.4))
    const guard = smoothstep(brace,0,1)
    const rebound = counter ? smoothstep(1-counter,.12,.58) : 0
    const action = attack || (dash ? 'dash' : guard ? 'guard' : '')
    const phase = dash ? 1-dash : p
    if (action !== lastAction || phase < lastP) {
      recovery = 0
      remaining = 1
    }
    lastAction = action
    lastP = phase
    recovery += dt
    // Blend from the last rendered frame so a turning wrist never flips at 180°.
    const fade = 1 - smoothstep(Math.max(recovery/(action ? .065 : .11),p/.25),0,1)
    const carry = remaining ? fade/remaining : 0
    remaining = fade
    if (carry) {
      joints.forEach((node,i)=>previous[i].copy(node.quaternion))
      lastPosition.copy(pose.position)
    }
    const burst = attack === 'burst'
    const spin = attack === 'spin' || (burst && !mage)
    const rush = attack === 'rush', riposte = attack === 'riposte'
    const reverse = attack === 'air2', uppercut = attack === 'rise'
    const lunge = attack === 'lunge', slam = attack === 'air3'
    const cross = lunge || attack === 'air' || riposte || reverse
    const dive = attack === 'dive'
    const slash = attack && !mage ? 1-.72*smoothstep(p,spin ? .74 : .58,1) : 0
    const cast = mage && attack ? sin(PI*smoothstep(p,0,1)) : 0
    const fire = attack === 'ray'
    const arc = spin ? smoothstep(p,.13,.86) : uppercut ? smoothstep(p,.095,.60) : smoothstep(p,.02,.52)
    // Cross in front at contact. The second air cut closes the first cut's open stance.
    const split = reverse ? 1-smoothstep(p,.025,.42) : smoothstep(p,.17,.52)
    const dir = attack === 'cut2' || reverse ? -1 : 1
    const dodge = smoothstep(1-dash,0,.24)*smoothstep(dash,0,.49)
    lift = damp(lift, Number(airborne), airborne ? 21 : 46, dt)
    bank = damp(bank,turn,20,dt)
    impact = damp(impact,landing,35,dt)
    const rise = clamp(vy*.1,-1,1)
    const compression = impact + 3*lift*(1-lift)*Math.max(0,rise)
    const run = speed * (1-lift) * (1-slash) * (1-dodge)
    const cadence = 8 + 6.7*speed
    stride += dt * cadence * (1-lift) * (1-dodge)
    const step = cos(stride), support = sin(stride)
    // Flatten the speed curve during contact. The rig uses centimeters.
    const reach = 650/cadence * (step + .23*step**3*(1-step**4))
    const bob = sin(2.4*t)
    const waist = 89.2 + bob*.52 - run*(4-3.6*cos(stride*2)) - 15*dodge - 12*compression
      - slash*(uppercut ? 17*(1-arc) : rush ? 17-6*arc : 8) - hurt*5 - guard*(9-10*rebound)
    flash.value = hurt
    time.value = t
    const hover = mage ? .09+.045*sin(t*3) : 0
    pose.position.set(-.019*support*run,waist*.01+hover+(burst ? .32*sin(PI*arc) : 0),0).lerp(lastPosition,carry)
    pose.rotation.set(0,spin ? arc*(burst?4:2)*PI : 0,0)
    const twist = mix(-.38*(1-run) + run*.18*step,.16*rebound,guard)
    const lean = -.065 - .32*run - .77*dodge - .12*lift - .25*compression + hurt*.32
      + guard*(.23*rebound-.08+.25*run)
    const swingYaw = spin ? .36 : uppercut ? .92*(arc-.33) : cross||dive||slam ? dir*.26*(arc-.5) : dir*(arc*1.61-.74)
    const pitch = slam ? .34-arc*1.09 : uppercut ? .66*arc-.31 : dive ? .36*smoothstep(p,.25,.5)-.59 : rush||lunge ? -.49+.23*arc : -.21
    body.rotation.set(lean + slash*pitch,
      mix(twist,swingYaw,slash), -.044+.03*bob-.09*slash*dir+.28*bank+.05*run*support,'YXZ')
    if (mage) body.rotation.y += cast * (fire ? .8 : -.33)
    skirt.rotation.set(-run*.08,-twist*.33+body.rotation.y*.16,.11*bank)
    head.rotation.set(-lean*.67+.036*bob,-body.rotation.y*.75+.16*bank,.05-.14*bank)
    wind = damp(wind,run*.54+dodge*.95+lift*(.31-.29*rise)+.21*slash+.2*impact+.28*guard*rebound,17,dt)
    sway = damp(sway,.5*bank+.42*slash*dir,15,dt)
    const flutter = run*.085*sin(2*stride-.7)
    pony.rotation.set(-.04-wind*.76+.06*sin(t*4)+flutter,-.11+.16*sin(t*2.7)-sway,.07*cos(t*3))
    for (const {s, ribbon, tail, thigh, shin, foot, upper, lower, hand, tip} of limbs) {
      ribbon.rotation.set(-.13-wind*.72+.14*cos(t*4+s)+flutter,sin(t*3+s)*.12-sway,-.03*s+.135*sin(3*t+s))
      tail.rotation.set(-wind+.08*sin(t*3+s)+.11*run*s*step,-.15*s+.14*sin(t*2+s)-sway,
        .18*s+.07*sin(t*3)+.8*abs(sway)*s)

      // Move the supporting foot back at ground speed, then fold the heel under the hip.
      const heel = smoothstep(support*s,-.74,.81)
      const x = s*(14+slash*9-8*run-7*lift+guard*5*(1-run))
      const z = mix(18*s,reach*s+18*heel**3,run) + s*(lift*18+dodge*18+(rush||lunge ? 16*slash : 0))
      const h = waist-11.5-run*heel*(30+7*step*s)-lift*(s<0?34+10*rise:20-4*rise)
      const knee = Math.acos(clamp(Math.hypot(x,h,z)/82,0,.998))
      thigh.rotation.set(knee-Math.atan2(z,Math.hypot(h,x)),0,Math.atan2(x,h),'ZXY')
      shin.rotation.x = -knee*2
      foot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert()
      foot.rotateY(s*(-.31+.22*run))
      foot.rotateX(-lift*.76-run*heel*(.71+.45*step*s))

      if (mage) {
        const charge = casting ? casting.progress : 0
        const reach = fire && s < 0 ? 0 : cast
        upper.rotation.set(.16+.96*reach+.71*guard+.42*charge,0,s*(.63+.06*bob+.6*charge+(fire ? 0 : .9*cast)-.45*guard))
        lower.rotation.set(1.17-.84*reach+.63*guard, s*.24,0)
        hand.rotation.set(0,0,0)
        tip.position.set(6*s,16+3*sin(t*3+s),-4)
        tip.rotation.set(.28*sin(3*t),s*3*t,t)
        tip.scale.setScalar(1+charge*1.35+.4*reach)
        continue
      }
      // The arms lead the slash. The blade follows a wider arc.
      const active = s===dir || spin || dive || uppercut || cross || slam
      const swing = guard || slash*(active ? 1 : .22)
      const travel = guard ? .16+.34*rebound : spin ? .41 : dive ? 1.17 : uppercut||slam ? 1.38 :
        cross ? 2.32-2.67*split : arc*1.96+.48
      const raise = guard ? .96+.26*rebound : spin ? 1.29 : dive ? 1.42-.5*arc :
        uppercut ? .54+1.52*arc+.28*s : slam ? 2.73-1.95*arc : 1.31+.11*s
      const rest = .29+.08*s + .04*bob + run*.09 + lift*.54
      upper.rotation.set(mix(-.29+.17*s-run*(.58-.44*s*step)-dodge*.73,guard ? 1.05-.43*rebound : .02,swing),
        mix(.06*s,travel*s,swing),s*mix(rest,raise,swing),'YXZ')
      lower.rotation.set(mix(.36+.09*s+run*.12,guard ? 1.58-1.16*rebound : .2,swing),0,s*mix(.19,.23,swing))
      const ready = s > 0 ? 1-run : 0
      const restPitch = mix(-.23+.39*s-.36*ready + .04*sin(t*2+s)+.21*lift,-.5+.09*s,run+dodge)-.43*dodge
      const sweepPitch = guard ? .95-.7*rebound : spin ? -.17*s : uppercut ? .09+arc*1.37 :
        slam ? 1.35-2.52*arc :
        dive ? .8-arc*.84 : rush ? .36-arc*.19 : riposte ? .22+s*(.28-split) :
        cross ? s*(.28-split*.61) : .97-arc*1.38
      const yaw = mix(-.13+1.42*ready-.83*run-1.11*dodge-.39*lift,guard ? 2.78-1.99*rebound : travel+.52*(arc-.5),swing)
      hand.rotation.set(0,(s<0?PI:0)+s*yaw,mix(restPitch,sweepPitch,swing)-PI/2,'YZX')
    }
    if (carry) joints.forEach((node,i)=>node.quaternion.slerp(previous[i],carry))
    for (const {upper,lower,hand} of limbs) {
      hand.position.copy(lower.position)
        .add(offset.set(0,-26,0).applyQuaternion(lower.quaternion))
        .applyQuaternion(upper.quaternion).add(upper.position)
    }
  }
  // The two echoes share the fighter's geometry. Copy only local joint transforms.
  let orbit
  const mirrors = []
  function echoes(a) {
    if (!a?.echo) {
      if (orbit) orbit.visible = false
      return
    }
    if (!orbit) {
      orbit = joint(root)
      const shade = new THREE.ShaderMaterial({
        transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
        uniforms:{ strength:{value:1}, tint:{value:new THREE.Color(mage ? 0x9652ff : 0xff950e)} },
        vertexShader:`
          varying float edge;
          void main(){
            vec4 p=modelViewMatrix*vec4(position,1.);
            edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
            gl_Position=projectionMatrix*p;
          }`,
        fragmentShader:`
          varying float edge;
          uniform vec3 tint;
          uniform float strength;
          void main(){ gl_FragColor=vec4((tint+.1)*(.35+edge*1.6),strength); }`
      })
      const sources = []
      pose.traverse(node=>sources.push(node))
      for (const sign of [-1,1]) {
        const pivot = joint(orbit)
        pivot.rotation.y = sign*2*PI/3
        let i = 0
        const copy = pose.clone()
        copy.traverse(node=>{
          mirrors.push([node,sources[i++]])
          if (node.isMesh) {
            node.visible = !node.material.transparent
            node.material = shade
            node.castShadow = false
          }
        })
        joint(pivot).add(copy)
      }
      orbit.userData.shade = shade
    }
    orbit.visible = true
    orbit.userData.shade.uniforms.strength.value = a.echo*.72
    orbit.position.z = -a.radius
    for (const pivot of orbit.children) pivot.children[0].position.z = a.radius
    for (const [node,source] of mirrors) {
      node.position.copy(source.position)
      node.quaternion.copy(source.quaternion)
    }
  }
  update(0,{})
  return {root,update,echoes,tips:limbs.map(arm=>arm.tip)}
}
