import * as T from 'three'
import {daylight, skylight} from './landscape.js'
import { shadow } from './arena.js'

const { sin, cos, PI, hypot } = Math
const { smoothstep, damp } = T.MathUtils
const magic = [0xff242e, 0x42caff, 0xff6532, 0xff650f, 0x69faff, 0x79ff93, 0xffd340, 0xff51da]

// One mesh per type. Each vertex moves with one joint, including the cloth panels.
// Profiles use centimeters, from the bottom up [height, width, depth, x, z].
function model(kind) {
  const mage = [1,4,5].includes(kind), heavy = !mage && kind >= 2
  const glow = magic[kind], gold = 0xb68b60, ink = 0x211e26, black = 0x12141a
  const armor = [0x34333f, 0x193251, 0x6a1a1f, 0x302d38, 0x274e81, 0x251733, 0x654120, 0x271836][kind]
  const cloth = [0x291e28, 0x203452, 0x491c22, 0x581222, 0x273f69, 0x38144f, 0x772611, 0x310943][kind]
  const silk = [0x7d1623, 0x24649a, 0xa92e26, 0xd52119, 0xbcefff, 0x6935a2, 0xff9126, 0xc01875][kind]
  const edge = [0xb7bac4, 0x86c4ef, 0xf29254, 0xffc478, 0xf4ffff, 0x97ffcd, 0xffef99, 0xffb0ef][kind]
  const steel = [0x6b6972, 0x34678f, 0x972d32, 0x73514b, 0x74b3dc, 0x397863, 0xd69537, 0x764694][kind]
  const white = 0xfff6d5, brass = 0x996238, leather = 0x42263b
  const joints = [], xyz = [], rgb = [], bones = [], indices = [], finish = []
  function joint(parent, x = 0, y = 0, z = 0) {
    return joints.push({ parent, x, y, z }) - 1
  }
  function loft(node, color, profile, n = 12) {
    const c = new T.Color(color)
    const light = color === glow || color === white
    const gloss = color === silk || color === cloth ? .05 : color === ink || color === leather ? .26
      : color === armor ? .68 : color === black ? .5 : .94
    let prev, count
    profile.forEach(([y, w, d = w, x = 0, z = 0, ao = 1], i) => {
      const start = bones.length, ring = w ? n : 1
      function vertex(j) {
        const a = 2 * PI * j / n
        xyz.push(x + w*sin(a), y, z - d*cos(a))
        rgb.push(c.r*ao,c.g*ao,c.b*ao,+light)
        bones.push(node)
        finish.push(gloss)
      }
      for (let j = 0; j < ring; j++) vertex(j)
      if (i) for (let j = 0; j < n; j++) {
        const p = prev+j%count, q = start+j%ring
        if (ring > 1) indices.push(p,q,start+(j+1)%ring)
        if (count > 1) indices.push(p,start+(j+1)%ring,prev+(j+1)%count)
      }
      // Separate end caps keep the side normals smooth across each curved plate.
      if (w && (!i || i === profile.length-1)) {
        const cap = bones.length
        for (let j = 0; j < n; j++) {
          vertex(j)
          if (j > 1) indices.push(cap,cap+j-(i ? 0 : 1),cap+j-(i ? 1 : 0))
        }
      }
      prev = start
      count = ring
    })
  }
  const gem = (node, color, x, y, z, w, h, d = 2) =>
    loft(node, color, [[y-h,0,0,x,z],[y,w,d,x,z],[y+h,0,0,x,z]], 4)
  const band = (node, color, y, w, d = w, h = 2) =>
    loft(node, color, [[y,w-.8,d-.8],[y+.5,w,d],[y+h,w-.3,d-.3]], 10)

  const hips = joint(null), chest = joint(hips), head = joint(chest, 0, 66, -3)
  const width = heavy ? 30 : mage ? 18 : 21
  const depth = heavy ? 19 : 14
  loft(hips, ink, [[-7,16,11],[3,18,12],[12,14,10]])
  loft(chest, ink, [[1,15,12],[15,14,11],[37,width,depth],[48,width,13],[57,8,8]])
  loft(chest, armor, [[20,17,13,0,0,.4],[35,width+2,depth+2],[42,width+4,depth+3],[48,width,15],[53,12,10,0,0,.45]])
  for (const y of [11,17,23]) {
    const w = 17 + (y-11)*.3
    loft(chest, armor, [[y,w-2,12],[y+2,w,14],[y+8,w,13,0,0,.28]], 10)
  }
  loft(chest, silk, [[1,19,14],[7,19,14],[13,17,13]])
  band(chest, leather, 3,20,15,6)
  band(chest, gold, 8,20,15.2,1.3)
  gem(chest, gold, 0, 6, -14, 6, 8)
  gem(chest, glow, 0, 6, -16, 3.6, 5)
  for (const s of [-1,1]) {
    const z = s * (depth + 3)
    gem(chest, brass, 0, 39, z, 12, 16, 4)
    gem(chest, black, 0, 39, z+s*2, 10.5, 14, 4)
    gem(chest, gold, 0, 39, z+s*4, 7, 11)
    gem(chest, glow, 0, 39, z+s*6, 5, 8)
    gem(chest, white, 0, 39, z+s*8, 1.6, 5)
  }
  loft(chest, ink, [[45,17,15],[51,21,19],[58,16,14]])
  loft(chest, silk, [[48,19,18,0,0,.5],[52,22,20],[56,20,19],[59,18,16,0,0,.6]])
  loft(chest, silk, [[50,17,16,0,-1],[51,22,19,1,-1,.52],[55,20,19,3,-2]])
  // Hood, dark faceplate, gold crest and luminous eye slits.
  loft(head, armor, [[-14,12,12],[-5,20,19],[8,20,20],[15,17,17,0,2],[21,10,12,0,4],[23,0,0,0,7]], 16)
  loft(head, black, [[-17,4,4,0,-10],[-8,13,11,0,-8],[2,17,14,0,-7],[10,16,13,0,-6],[15,10,9,0,-5]], 16)
  loft(head, steel, [[9,2,2,0,-19],[16,5,7,0,-12],[21,6,9,0,-4],[25,3,7,0,5],[26,0,0,0,15]], 8)
  gem(head, black, 0,-9,-18,8,10,4)
  gem(head, brass, 0,-10,-22,1.3,6,1)
  gem(head, gold, 0, 12, -20, 5, 10)
  gem(head, glow, 0, 12, -22, 3, 6)
  loft(head, ink, [[-7,19,19],[-5,21,21],[3,21,21],[4,20,20]], 16)
  gem(head, brass, 0,4,20,7,14,3)
  gem(head, steel, 0,4,22,5,11,3)
  gem(head, glow, 0,4,24,2,7)

  const limbs = [-1,1].map(s => {
    const x = n => s*n
    // Interlocking chest plates and the gold seams beside the central jewel.
    for (const j of [-1,1]) {
      const z = j * (depth+1)
      loft(chest, armor, [[23,0,0,x(5),j*13],[35,10,5,x(11),z],[45,12,6,x(12),z],[51,0,0,x(width),j*7]], 6)
      loft(chest, steel, [[32,0,0,x(10),z],[43,5,3,x(14),z+j*4],[50,0,0,x(width+3),j*9]], 5)
      loft(chest, gold, [[24,0,0,x(2),j*16],[35,1.4,1.3,x(9),z+j*5],[44,1,1,x(16),z+j*6],[50,0,0,x(width+4),z]], 5)
    }
    gem(chest, gold, x(11),6,-12,1.6,2.5)
    const tip = heavy ? 34 : mage ? 16 : 26, end = heavy ? 32 : tip+1
    loft(head, black, [[1,7,9,x(14),-6],[13,9,8,x(20),-4],[21,6,6,x(23),-2]], 10)
    loft(head, gold, [[12,8,8,x(19),-4],[14,9,9,x(21),-4],[17,8,8,x(22),-2]], 10)
    loft(head, steel, [[17,8,8,x(22),-2],[24,5,5,x(tip)],[29,3.8,4,x(tip+1),1],[heavy?34:38,0,0,x(end),3]], 8)
    loft(head, glow, [[17,3,3,x(22),-8],[24,4,3,x(tip),-4],[29,3.4,3,x(tip+1),-1],[heavy?34:38,0,0,x(end),3]], 6)
    loft(head, armor, [[-17,0,0,x(7),-15],[-6,6,6,x(15),-11],[8,7,9,x(16),-10],[19,0,0,x(22),-4]], 8)
    loft(head, steel, [[-16,0,0,x(6),-15],[-7,4,4,x(12),-16],[3,3,5,x(17),-13],[10,0,0,x(20),-12]], 6)
    loft(head, brass, [[-17,0,0,x(4),-16],[-6,1.2,2,x(10),-19],[2,0,0,x(18),-15]], 5)
    loft(head, steel, [[3,0,0,x(1),-21],[10,10,5,x(11),-17],[19,0,0,x(23),-10]], 6)
    loft(head, gold, [[4,0,0,x(2),-22],[9,1.7,1.5,x(12),-22],[17,0,0,x(22),-11]], 5)
    loft(head, glow, [[-4,0,0,x(2),-22],[0,7,3,x(8),-20],[7,0,0,x(16),-16]], 5)
    loft(head, white, [[-2.5,0,0,x(3),-23],[.5,4,1,x(8),-23],[4,0,0,x(13),-20]], 4)
    gem(head, glow, x(13), -7, -20, 1.3, 5)
    gem(head, edge, x(4), -10,-21,1,4,1)

    const thigh = joint(hips, x(heavy?12:9)), shin = joint(thigh,0,-38), foot = joint(shin,0,-38)
    const r = heavy ? 12 : 9
    loft(thigh, ink, [[-40,6],[-28,r],[-12,r+3],[0,r]])
    loft(thigh, armor, [[-25,r],[-18,r+2],[-11,r+4],[-4,r+2,r+2,0,0,.3]])
    band(thigh, leather, -27,r+1.6,r+1.6,4)
    band(thigh, brass, -25,r+2.5,r+2.5,1.1)
    gem(thigh, steel,x(r),-16,-5,3,11,5)
    loft(shin, leather, [[-41,7],[-31,6],[-13,r+1],[1,7]])
    loft(shin, armor, [[-34,7],[-20,r],[-10,r+3],[-3,r+1]])
    gem(shin, brass, 0,-11,-r,r+1,19,5)
    gem(shin, steel, 0,-10,-r-1,r,18,6)
    gem(shin, armor, 0,-3,-r-4,r-1,10,4)
    gem(shin, edge, 0,-6,-r-8,2,8)
    band(shin, brass,-33,8.7)
    gem(shin, ink,0,-13,r+1,6,14,3)
    gem(shin, steel,0,-13,r+3,4,11)
    loft(foot, ink, [[-8,8,15,0,-7],[-5,8,15,0,-7],[4,7,9,0,-1]])
    loft(foot, brass, [[-6,8,10,0,-14],[-4,8.5,10,0,-14]])
    loft(foot, armor, [[-5,8,9,0,-16],[-1,8,8,0,-14],[2,6,6,0,-10]])
    gem(foot, steel, 0,-1,-15,5,3,7)

    const arm = joint(chest, x(width+1), 44), fore = joint(arm,0,-31)
    const fist = joint(fore,0,-31)
    joints[fore].hand = joints[fist].hand = s
    const pad = heavy ? 23 : mage ? 11 : 13
    loft(arm, ink, [[-36,6],[-17,r],[-1,r+1]])
    band(arm, leather,-22,r+1,r+1,4)
    loft(arm, black, [[-15,pad-2],[-10,pad+2],[6,pad],[10,6]])
    band(arm, brass,-14,pad+1.6,pad+1.6,1.4)
    band(arm, gold,-10,pad+3.6)
    loft(arm, armor, [[-8,pad+4],[-5,pad+4],[4,pad+2],[9,pad-3],[12,6,8,x(3)]], 14)
    // Ridges on both sides of each shoulder, with a raised gilt crest on the outer face.
    for (const j of [-1,1]) {
      loft(arm, steel, [[-7,0,0,x(6),j*(pad+4)],[1,pad*.53,5,x(6),j*pad],[9,pad*.36,4,x(10),j*pad*.68],[heavy?24:16,0,0,x(pad+5),j*5]], 6)
      loft(arm, brass, [[-6,0,0,x(6),j*(pad+4)],[1,1.4,1.4,x(6),j*(pad+5)],[9,1,1,x(10),j*(pad*.68+4)],[heavy?24:16,0,0,x(pad+5),j*5]], 5)
    }
    gem(arm, brass,x(pad+2),1,0,5,11,9)
    gem(arm, armor,x(pad+4),1,0,4,9,7)
    gem(arm, edge,x(pad+7),1,0,2,5,3)
    if (heavy) {
      loft(arm, brass, [[-1,10,11,x(18)],[17,7,8,x(25)],[31,0,0,x(28)]], 8)
      loft(arm, gold, [[11,6,9,x(24)],[18,7,8,x(25)],[31,0,0,x(28)]], 8)
    }
    const cuff = heavy ? 19 : mage ? 14 : 11
    loft(fore, ink, [[-33,r],[-17,r],[-6,r+1],[5,6]])
    loft(fore, armor, [[-28,cuff-2],[-20,cuff+.5],[-4,cuff],[4,cuff-4]])
    band(fore, leather,-28,cuff+1,cuff+1,5)
    band(fore, gold,-26,cuff+2)
    band(fore, brass,-7,cuff+1.5,cuff+1.5,1.4)
    gem(fore, black,x(cuff),-11,0,5,15,cuff*.72)
    gem(fore, steel,x(cuff+2),-11,0,4,13,cuff*.57)
    gem(fore, gold,x(cuff+5),-11,0,2,8,2)
    gem(fore, steel, 0,-12,-cuff,cuff*.86,20,5)
    gem(fore, glow, 0,-12,-cuff-5,3,11)
    if (mage) {
      loft(fore, steel, [[-34,18,14],[-22,14,15],[-7,10,9]])
      loft(fore, gold, [[-35,19,15],[-32,18,15]])
      gem(fore, glow, 0,-25,-14,5,9)
    }
    // Pivot the glove at the wrist. The curled fingers face down in the rest pose.
    const w = heavy ? 18 : 12
    loft(fist, black, [[-14,w-1,8],[-8,w+1,11],[2,w-1,8]])
    loft(fist, armor, [[-12,w,6,0,-5],[-5,w+1,8,0,-5],[2,w,4,0,-4]])
    for (let i = 0; i < 4; i++) {
      const u = x((i-1.5)*w/2), h = -18+Math.abs(i-1)
      loft(fist, steel, [[h,w*.2,5,u,-2],[h+3,w*.26,9,u,-2],[-8,w*.24,9,u,-2]], 6)
      gem(fist, edge, u,h+3,-9,w*.2,3,2)
    }
    loft(fist, silk, [[-13,4,5,x(6),6],[-8,6,6,x(w-2),7],[0,4,4,x(w),3]], 6)
    gem(fist, brass, 0,-6,-12,8,7)
    gem(fist, glow, 0,-6,-14,5,5)

    const coat = joint(hips, x(12), 6, 5)
    const hem = mage ? -78 : heavy ? -53 : -34
    const flare = mage ? 27 : 13
    loft(coat, cloth, [[hem,0,0,x(flare+7),12],[hem+15,mage?22:14,13,x(flare),10],[-17,14,13,x(7),5],[1,8,10,0,0,.4]])
    loft(coat, steel, [[hem,0,0,x(flare+7),12],[hem+17,10,4,x(flare),-2],[0,2,2,x(6),-6]], 5)
    gem(coat, gold, x(flare),hem+18,-6,3,9)
    loft(coat, steel, [[hem,0,0,x(flare+7),12],[hem+15,10,3,x(flare),23],[-14,8,3,x(7),17],[0,2,1,x(1),10]], 6)
    loft(coat, brass, [[hem+2,0,0,x(flare+7),14],[hem+15,1.5,1.5,x(flare),26],[-14,1,1,x(7),20],[0,0,0,x(1),10]], 5)
    gem(coat, edge,x(flare),hem+15,27,3,7)
    if (mage) loft(coat, silk, [[-64,0,0,x(13),-1],[-45,11,4,x(13),-3],[-1,10,5,x(1),-10]], 6)
    const sash = joint(chest,x(11),52,12)
    if (kind === 4) {
      // A crown of ice and a mantle of hanging crystals.
      for (let j = 0; j < 4; j++) {
        gem(head, edge, x(5+j*8), 29, -9+j*4, 5, 37-j*6, 5)
        gem(chest, steel, x(44+j*12), 46+j*9, 20, 10, 38-j*3, 7)
        gem(chest, glow, x(44+j*12), 46+j*9, 13, 4, 26-j*3)
      }
    } else if (kind === 5) {
      // A high collar and branching antlers.
      loft(chest, silk, [[38,12,8,x(18),9],[65,14,7,x(33),12],[99,0,0,x(47),5]])
      loft(head, steel, [[9,8,7,x(16)],[39,7,5,x(47)],[56,4,4,x(64)],[89,0,0,x(56)]],7)
      for (let j = 0; j < 3; j++) {
        const u = x(33+j*13)
        loft(head, glow, [[24+j*11,5,4,u],[45+j*10,3,3,u-x(6)],[75+j*5,0,0,u+x(3)]],5)
      }
    } else if (kind === 6) {
      // Stepped solar pauldrons and oversized gauntlets.
      for (let j = 0; j < 3; j++) {
        const y = j*10
        loft(arm, steel, [[y,27,26,x(11)],[y+8,32,28,x(12)],[y+11,25,24,x(12)]],10)
        band(fore, j === 1 ? glow : gold, -33+y, 25, 24, 9)
      }
      gem(arm, glow, x(12), 15, -28, 10, 20, 4)
    } else if (kind === 7) {
      // Swept wings with luminous feather shafts.
      for (let j = 0; j < 5; j++) {
        const u = x(83+j*12), y = 9+j*31
        loft(sash, armor, [[-42,0,0,x(9),10],[y-41,22,7,u*.68,25],[y,0,0,u,43]],6)
        gem(sash, glow, u*.68,y-41,18,4,22,3)
      }
      loft(head, gold, [[12,8,7,x(18)],[46,7,6,x(34)],[73,0,0,x(13)]],7)
    } else if (kind === 3) {
      loft(head, gold, [[12,8,7,x(20)],[25,7,6,x(32)],[39,4,4,x(38),4],[59,0,0,x(31),8]], 7)
      loft(head, glow, [[22,4,4,x(31),-5],[38,3,3,x(37),0],[59,0,0,x(31),8]], 5)
      loft(sash, silk, [[-120,0,0,x(19),28],[-95,26,6,x(12),26],[-47,25,7,x(9),21],[0,16,6,x(3),6]], 8)
      loft(sash, gold, [[-120,0,0,x(19),28],[-95,2,2,x(36),26],[-47,2,2,x(34),20],[0,1,1,x(18),7]], 5)
      for (const y of [-20,-14]) band(fore,glow,y,cuff+1,cuff+1,2.4)
      for (let j = 0; j < 3; j++) {
        const u = x(16+j*6)
        loft(arm, armor, [[3,11,11,u,j*6],[17,8,7,u*1.35,j*9],[44-j*7,0,0,u*1.6,j*13]], 6)
        gem(arm, glow, u*1.35,16,j*9-6,2,12)
      }
    }
    loft(sash, silk, [[-66,0,0,x(20),14],[-48,8,2,x(16),14],[-22,6,2,x(5),6],[2,7,3,0,0,.6]], 6)
    loft(sash, gold, [[-66,0,0,x(20),14],[-48,1,1,x(23),14],[-22,1,1,x(10),6],[2,.7,1,x(6),0]], 5)
    gem(sash, brass,x(16),-47,16,4,13,1)
    gem(sash, edge,x(16),-47,17,2,8,1)
    return { s, thigh, shin, foot, arm, fore, fist, coat, sash }
  })
  const halo = joint(chest,0,55,26)
  if (mage || kind === 6) {
    for (let i = 0; i < 10; i++) {
      const a = PI*i/5, r = kind === 6 ? 74 : 49, x = r*sin(a), y = r*cos(a)
      gem(halo, gold, x,y,0,6,10,4)
      gem(halo, glow, x,y,-2,4,8,4)
      gem(halo, edge, x*1.22,y*1.22,0,1.8,3)
    }
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(xyz,3))
  mesh.setAttribute('color', new T.Float32BufferAttribute(rgb,4))
  mesh.setAttribute('joint', new T.Uint8BufferAttribute(bones,1))
  mesh.setAttribute('gloss', new T.Float32BufferAttribute(finish,1))
  mesh.setAttribute('hand', new T.Int8BufferAttribute(bones.map(i => joints[i].hand || 0),1))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0,90,0),150)
  return { mesh, joints, hips, chest, head, limbs, halo }
}

const models = magic.map((_, kind) => model(kind))
const skinning = `
  attribute float joint;
  uniform mat4 pose[${models[0].joints.length}];
`
const material = {
  vertexColors: true,
  vertexShader: `
    ${skinning}
    attribute float hand, gloss;
    uniform vec2 warning;
    varying vec4 tint;
    varying vec3 n, view, surface;
    void main() {
      mat4 bone=pose[int(joint)];
      vec4 local=bone*vec4(position,1.);
      vec4 p=modelMatrix*local;
      gl_Position=projectionMatrix*viewMatrix*p;
      tint=color;
      float heat=hand<0. ? warning.x : hand>0. ? warning.y : 0.;
      surface=vec3(gloss,heat,smoothstep(0.,75.,local.y));
      n=normalize(mat3(modelMatrix)*(mat3(bone)*normal));
      view=cameraPosition-p.xyz;
    }`,
  fragmentShader: `
    varying vec4 tint;
    varying vec3 n, view, surface;
    uniform vec3 daylight, skylight, aura;
    uniform float flash, charge;
    void main() {
      vec3 N=normalize(n), V=normalize(view), R=reflect(-V,N);
      vec3 L=normalize(vec3(-.64,.78,-.47));
      float gloss=surface.x, metal=smoothstep(.3,.88,gloss);
      float rim=1.-clamp(dot(N,V),0.,1.);
      float sun=clamp(dot(N,L)*.82+.18,0.,1.);
      vec3 sky=mix(skylight,vec3(.48,.65,1.),.4)*(.44+.36*N.y);
      vec3 floorLight=vec3(.36,.3,.28)*(.3-.26*N.y);
      vec3 warm=daylight;
      vec3 base=tint.rgb;
      vec3 paint=base*(sky+floorLight+warm*sun*1.14);
      // Broad sky and horizon reflections on curved lacquer, sharp highlights on metal.
      float fresnel=pow(rim,4.);
      float strip=exp(-13.*abs(R.y-.2));
      vec3 env=mix(vec3(.08,.06,.09),sky,smoothstep(-.18,.54,R.y));
      env+=vec3(.46,.51,.64)*strip+warm*.27*max(0.,-R.y);
      vec3 reflectance=mix(vec3(.04),sqrt(base),metal);
      float spec=pow(max(0.,dot(normalize(L+V),N)),mix(9.,96.,gloss));
      paint+=reflectance*(gloss*gloss*env+warm*spec*(.5+1.72*metal));
      paint+=fresnel*(vec3(.15,.23,.39)+warm*sun*.68)*(.34+.66*gloss);
      paint+=base*.52*rim*rim*(1.-smoothstep(.05,.2,gloss));
      paint*=.65+.35*surface.z;
      paint=mix(paint,base*(1.45+charge)+base*spec,tint.a);
      paint+=vec3(1.7,.58,.09)*surface.y;
      paint+=aura*charge*(.07+rim*rim);
      vec3 impact = flash < 0. ? vec3(.14,.66,1.) : vec3(.6,.11,.07);
      gl_FragColor=vec4(paint+impact*abs(flash)*(.3+rim+sun),1.);
      #include <colorspace_fragment>
    }`,
}

const telegraph = new T.RingGeometry(0.94, 1, 64)
const path = new T.PlaneGeometry(.105, 16).rotateX(-PI/2).translate(0,0,-8)
const disk = new T.CircleGeometry(1, 64)
const outside = new T.RingGeometry(1, 6, 96)
const safeEdge = new T.MeshBasicMaterial({ color: 0x42ecff, transparent: true, depthWrite: false })
const red = new T.MeshBasicMaterial({ color: 0xff3345, transparent: true, opacity: 0.94, depthWrite: false })
const mist = new T.MeshBasicMaterial({ color: 0xfd2449, transparent: true, opacity: 0.2, depthWrite: false })
const goldEdge = new T.MeshBasicMaterial({ color: 0xffea65, transparent: true, depthWrite: false })
const whiteEdge = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })
const goldFill = new T.MeshBasicMaterial({ color: 0xffbd20, transparent: true, opacity: 0.33, depthWrite: false })

const gleam = new T.PlaneGeometry(72,40)
const eyes = magic.map(color => new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, forceSinglePass: true,
  uniforms: { tint: {value:new T.Color(color)} },
  vertexShader: `
    varying vec2 p;
    void main() {
      p=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    varying vec2 p;
    uniform vec3 tint;
    void main() {
      vec2 d=vec2(abs(p.x)-8.,p.y);
      gl_FragColor=vec4(tint,.88*exp(-.19*length(vec2(d.x,1.7*d.y-d.x*.66))));
    }`,
}))

export function enemy(scene, kind, lord = 0) {
  const id = lord ? lord + 2 : kind
  const size = [1,.94,1.52,1.74,1.63,1.68,1.93,1.78][id]
  const mage = [1,4,5].includes(id), heavy = !mage && kind === 2
  const { mesh, joints, hips, chest, head, limbs, halo } = models[id]
  const rig = []
  for (const { parent, x, y, z } of joints) {
    const node = new T.Object3D()
    node.position.set(x,y,z)
    if (parent !== null) rig[parent].add(node)
    rig.push(node)
  }
  rig[head].scale.setScalar(heavy ? .82 : .68)
  for (const { fist } of limbs) rig[fist].scale.setScalar(heavy ? .91 : .75)
  const flash = { value:0 }, charge = { value:0 }, warning = { value:new T.Vector2() }
  const pose = { value:rig.map(node => node.matrixWorld) }
  const root = new T.Group()
  const aura = { value:new T.Color(magic[id]).multiplyScalar(.62) }
  const body = new T.Mesh(mesh, new T.ShaderMaterial({ ...material, uniforms:{ aura, pose, flash, charge, warning, daylight, skylight } }))
  body.castShadow = true
  body.customDepthMaterial = new T.MeshDepthMaterial()
  body.customDepthMaterial.onBeforeCompile = shader => {
    shader.uniforms.pose = pose
    shader.vertexShader = skinning + shader.vertexShader.replace(
      '#include <begin_vertex>', 'vec3 transformed = (pose[int(joint)]*vec4(position,1.)).xyz;'
    )
  }
  const light = new T.Mesh(gleam, eyes[id])
  light.matrixAutoUpdate = false
  body.add(light)
  const ground = shadow(scene, 1.5 * size)
  const circle = new T.Mesh(telegraph, red)
  const tell = new T.Mesh(disk, mist)
  circle.rotation.x = -PI/2
  circle.add(tell)
  root.add(body)
  scene.add(root, circle)
  let line
  if (mage || lord === 5) {
    line = new T.Mesh(path, new T.MeshBasicMaterial({ color:0x52deff, transparent:true, depthWrite:false }))
    line.visible = false
    scene.add(line)
  }
  const tag = document.createElement('div')
  tag.className = 'tag'
  tag.innerHTML = '<span></span><i><b></b></i>'
  document.querySelector('#markers').append(tag)
  let stride = 0, forward = 0, side = 0, recoil = 0
  return {
    root, body, ground, circle, tell, line, size, tag, kind,
    warn(gold, perfect, veil) {
      tell.geometry = veil ? outside : disk
      circle.material = veil ? safeEdge : perfect ? whiteEdge : gold ? goldEdge : red
      tell.material = gold ? goldFill : mist
    },
    animate(dt, clock, parryTime) {
      const t = clock*3 + this.phase, breath = sin(t)
      const entry = smoothstep(this.entry,0,.58)
      const hurt = this.hurt/.16, air = smoothstep(root.position.y,0,.65)
      const tumble = air*Math.tanh(this.vy*.14)
      const stunned = smoothstep(this.stun,0,.24)
      recoil = damp(recoil, .55*stunned + .45*hurt, 20, dt)
      const casting = ['spell', 'bolt', 'veil', 'nova'].includes(this.move)
      const smash = this.move === 'smash' || (heavy && !lord)
      const hook = this.move === 'hook'
      const both = smash || casting
      const ready = this.wind > 0 ? smoothstep(this.delay-this.wind,0,this.delay-.24) : 0
      const rush = 1-smoothstep(this.wind,0,.24)
      const strike = this.wind > 0 ? (both || hook ? rush : rush*rush) : smoothstep(this.recovery,0,1)
      const draw = ready*(1-strike)
      const impact = draw+strike
      const heat = this.wind > 0 && this.wind <= parryTime ? .36 + .23*rush : 0
      warning.value.set(both || hook ? heat : 0, both || !hook ? heat : 0)
      charge.value = impact + (lord && this.hp > 0 ? (this.hp < this.max*.5 ? 1.45 : .48) : 0)
      flash.value = this.frozen ? -.84*smoothstep(this.frozen,0,.2) : .78*hurt*hurt
      body.scale.set(heavy ? 1 : .9,1.12,1).multiplyScalar(.01*size*(1-.98*entry))

      // Ease into a run, then plant the feet to wind up a strike.
      const moving = this.wind <= 0 && !stunned && !this.recovery && !this.retreat && !this.fall
      forward = damp(forward, moving ? this.forwardSpeed/size : 0, 15,dt)
      side = damp(side, moving ? this.sideSpeed/size : 0, 15,dt)
      const speed = hypot(side,forward), run = smoothstep(speed,0,3.8)
      const sprint = smoothstep(speed,3.8,7.6)
      const cycle = Math.min(18, 5+speed*1.72)
      stride += cycle*dt
      const phase = stride + this.phase
      const swing = sin(phase)*run, bank = side/Math.max(4,speed)
      const bounce = -cos(phase*2)*run
      const crouch = (smash ? 23 : 8)*strike + (casting ? -2 : 8)*draw + 10*entry
      const lift = smash && !lord ? 14*sin(PI*strike)*ready : 0
      const fall = smoothstep(this.fall || 0,0,.82)
      const down = smoothstep(this.fall || 0,.72,1.48)
      const height = 78 + 1.2*breath + 3*bounce - run*3 - crouch - 5*recoil - 38*fall - 20*down
      const turn = both ? 0 : hook ? .72*draw-.85*strike : .48*strike-.43*draw
      rig[hips].position.set(1.7*swing, height+lift,0)
      rig[hips].rotation.x = -1.42*down
      const lean = -.15 - (.32+.1*sprint)*forward/Math.max(4,speed) + .43*draw - (smash ? 1.09 : hook ? .29 : .2)*strike + .67*recoil + .48*tumble
      const flinch = hurt*sin(this.phase*4)
      const yaw = (mage ? .08 : .2)*(1-impact) + .22*swing + turn + .46*flinch
      rig[chest].rotation.set(lean, yaw, -.19*bank-.28*flinch, 'ZXY')
      rig[chest].rotation.x -= .53*fall*(1-down)
      rig[head].rotation.set(-lean*.72-.08+.28*hurt,-yaw*.73,.04*cos(t))
      rig[halo].rotation.z = clock*.92+1.6*impact

      for (const { s, thigh, shin, foot, arm, fore, fist, coat, sash } of limbs) {
        // Solve two equal leg segments to the animated foot target.
        const reach = (29+11*sprint)/Math.max(4,speed) * sin(phase) * s
        const rise = smoothstep(cos(phase)*s,-.26*sprint,1)*run
        const x = s*Math.max(1,(heavy ? 16 : 10) + .57*reach*side*s)
        const z = s*(10*(1-run)+17*strike) + reach*forward - s*15*air
        const y = height - 8 - (21+11*sprint)*rise - (15+s*10)*air + 56*down
        const bend = Math.acos(Math.min(1,hypot(x,y,z)/76))
        const hip = bend+Math.atan2(z,hypot(x,y)), roll = Math.atan2(x,y)
        rig[thigh].rotation.set(hip,0,roll,'ZXY')
        rig[shin].rotation.x = -2*bend
        rig[foot].rotation.set(2*bend-hip-.41*(rise+air),-.15*s,-roll)
        const base = 1-impact
        let pitch = (-.18+s*.24-(.78+.18*sprint)*s*swing+.09*breath)*base
        let spread = ((mage ? .9 : .39)+.08*s+.08*cos(t))*base
        let elbow = ((heavy ? .84 : 1.49)+.25*run)*base
        let twist = .15*s*base, curl = -.17*s*base
        if (smash) {
          pitch += 2.64*draw+1.66*strike
          spread += .48*draw
          elbow += .33*draw+.14*strike
          curl -= s*.14*strike
        } else if (casting) {
          pitch += (.97+s*.24)*impact
          spread += 1.62*draw+.31*strike
          elbow += 1.35*draw+.53*strike
        } else if (s === (hook ? -1 : 1)) {
          pitch += (hook ? .33 : -.44)*draw + (hook ? 1.92 : 1.77)*strike
          spread += (hook ? 1.08 : .21)*draw + (hook ? .93 : .03)*strike
          elbow += 1.65*draw + .18*strike
          twist += (hook ? .53 : -.19)*strike
          curl += (hook ? 1.42 : 0)*strike
        } else {
          pitch += .48*draw-.55*strike
          spread += .25*impact
          elbow += 1.94*impact
        }
        rig[arm].rotation.set(pitch-.85*recoil-.55*tumble,twist,s*(spread+.46*recoil),'YXZ')
        rig[fore].rotation.set(elbow-.38*recoil,.26*s*base,curl)
        rig[fist].rotation.set(-.14*draw,.48*s*base,hook ? -.24*strike : 0)
        rig[coat].rotation.set(-.18-.48*run-.17*s*swing-.43*air,0,.064*s*sin(t)-.21*bank)
        rig[sash].rotation.set(-.47-.66*run+(smash ? .35 : -.67)*strike-.18*sin(2*t+s),0,.28*s-.43*bank+.12*cos(t+s))
        if (lord) rig[sash].rotation.x = (1-down)*(rig[sash].rotation.x-.45*air) + .4*down - lean
      }
      rig[hips].updateMatrixWorld()
      light.matrix.copy(rig[head].matrixWorld).multiply(eyeOffset)
      return (rig[head].matrixWorld.elements[13]+36)*body.scale.y
    },
    clear() {
      if (line) {
        scene.remove(line)
        line.material.dispose()
      }
      scene.remove(root, circle, ground)
      tag.remove()
      body.material.dispose()
      body.customDepthMaterial.dispose()
      ground.material.dispose()
    },
  }
}
const eyeOffset = new T.Matrix4().makeTranslation(0,0,-24)
