import * as THREE from 'three'
import citadel from './textures/citadel.jpg'
import peak from './textures/peak.jpg'
import viaduct from './textures/viaduct.jpg'
import abyss from './textures/abyss.jpg'
import lagoon from './textures/lagoon.jpg'
import moonwood from './textures/moonwood.jpg'
import solstice from './textures/solstice.jpg'
import frost from './textures/frost.jpg'

const { sin, cos } = Math
export const realms = [
  {
    name: 'Sky Citadel',
    image: citadel,
    sun: 0xffe6c6,
    sky: 0xc3deff,
    ground: 0xffd5bd,
    mist: 0xafe1f7,
    inlay: 0,
    power: 3.05,
  },
  {
    name: 'Underworld',
    image: abyss,
    sun: 0xff6a42,
    sky: 0x8179a0,
    ground: 0xff4514,
    mist: 0x79222d,
    inlay: 0x9d3611,
    power: 1.55,
  },
  {
    name: 'Jade Lagoon',
    image: lagoon,
    sun: 0xfff1cf,
    sky: 0x9ae5ff,
    ground: 0x57ffe3,
    mist: 0x92eef1,
    inlay: 0,
    power: 3.18,
  },
  {
    name: 'Moonveil',
    image: moonwood,
    sun: 0x96a6ff,
    sky: 0x8679c2,
    ground: 0x7142bf,
    mist: 0x6746bf,
    inlay: 0x564f9a,
    power: 1.43,
  },
  {
    name: 'Sunspire',
    image: solstice,
    sun: 0xffce8d,
    sky: 0xffdfcd,
    ground: 0xffad5f,
    mist: 0xffc58a,
    inlay: 0x401e03,
    power: 3.25,
  },
  {
    name: 'Frostfall',
    image: frost,
    sun: 0x89e2ff,
    sky: 0x608ebe,
    ground: 0x4fffe5,
    mist: 0x4788ad,
    inlay: 0x1d7f87,
    power: 1.8,
  },
]

// The fighters share the colors of the light over the arena.
export const daylight = { value: new THREE.Color() },
  skylight = { value: new THREE.Color() }

// Overlap three views to keep the horizon continuous during a full camera turn.
export function createLandscape(scene) {
  const loader = new THREE.TextureLoader()
  const load = url => Object.assign(loader.load(url), { colorSpace: THREE.SRGBColorSpace })
  const panels = realms.map(realm => load(realm.image))
  const uniforms = {
    west: { value: load(peak) },
    north: { value: null },
    east: { value: load(viaduct) },
    highlands: { value: true },
    lift: { value: 0 },
    mist: { value: scene.fog.color },
  }
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(290, 72, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 ray;
      uniform sampler2D west, north, east;
      uniform bool highlands;
      uniform float lift;
      uniform vec3 mist;
      vec3 viewAt(sampler2D image, float a, float h) {
        float period = highlands ? 3. : 2.;
        float angle = mod(a + .5*period, period) - .5*period;
        float w = 1.-smoothstep(.45,.55,abs(angle));
        float u = .5 + (highlands ? angle*(1.09-.60*min(angle*angle,.32)) : atan(6.*angle)*.39);
        // Ease into the top of the panorama as the camera follows an air combo.
        float v = h < .88 ? h : 1.-.12*exp(-8.333*(h-.88));
        return texture2D(image,vec2(u,v)).rgb*w;
      }
      void main() {
        vec3 direction = normalize(ray);
        float a = atan(direction.x,-direction.z)*.15915494;
        float h = (highlands ? .565 : .665) + lift*.235 + asin(direction.y)*(1.62+lift*.62);
        vec3 color;
        if(highlands) {
          a *= 3.;
          color = viewAt(west,a+1.,h) + viewAt(north,a,h) + viewAt(east,a-1.,h);
          float sun = max(0.,dot(direction,normalize(vec3(-.86,.19,-.49))));
          color += vec3(1.,.61,.26)*(.25*pow(sun,9.)+1.4*pow(sun,110.));
        } else {
          color = viewAt(north,a*2.,h)+viewAt(north,a*2.+1.,h-.055);
        }
        color = mix(color,mist*vec3(.11,.29,.55),smoothstep(.95,1.31,h));
        color = mix(mist,color,smoothstep(-.15,.38,h));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    })
  )
  sky.renderOrder = 20
  scene.add(sky)
  // One moving mesh carries the distant flocks.
  const birds = new THREE.BufferGeometry()
  const wings = new THREE.BufferAttribute(new Float32Array(20 * 18 * 3), 3)
  birds.setAttribute('position', wings)
  const flock = new THREE.Mesh(birds, new THREE.MeshBasicMaterial({ color: 0x30517d, side: THREE.DoubleSide }))
  flock.frustumCulled = false
  scene.add(flock)
  function set(index, yaw) {
    uniforms.north.value = panels[index]
    uniforms.highlands.value = index === 0
    sky.rotation.y = yaw + (index === 1 || index === 3 ? 0.045 : 0)
    flock.visible = index % 2 === 0
  }
  function update(time, tilt) {
    uniforms.lift.value = tilt / 0.18
    if (!flock.visible) return
    let v = 0
    for (let i = 0; i < 20; i++) {
      const a = Math.floor(i / 5) * 1.57 + (i % 5) * 0.022 - 0.05 + 0.048 * time
      const y = 8.3 + sin(i * 6.9 + time * 0.64) * 1.3 + 0.53 * sin(i * 14.7)
      const r = 43 + 4 * sin(11 * i)
      for (const side of [-1, 1]) {
        const point = (t, h) => wings.setXYZ(v++, r * sin(a) + t * side * cos(a), y + h, -r * cos(a) + t * side * sin(a))
        const lift = 0.09 * cos(5 * time + i * 7.2)
        point(0, 0)
        point(0.21, 0.09 + lift)
        point(0.18, 0.16 + lift)
        point(0, 0)
        point(0.18, 0.16 + lift)
        point(0, 0.09)
        point(0.21, 0.09 + lift)
        point(0.18, 0.16 + lift)
        point(0.43, 0.11 + 2 * lift)
      }
    }
    wings.needsUpdate = true
  }
  return { set, update }
}
