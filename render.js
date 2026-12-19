import * as T from 'three'
import { createArena } from './arena.js'
import { daylight, skylight } from './landscape.js'

// Keep the HUD outside the linear light pass so the text and controls stay sharp.
function finish(buffer, sun, camera) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      defines: buffer.depthTexture ? { HAZE: 1 } : {},
      uniforms: {
        frame: { value: buffer.texture },
        fade: { value: 0 },
        rush: { value: 0 },
        haze: { value: new T.Color() },
        depth: { value: buffer.depthTexture },
        shadows: { value: null },
        lightView: { value: sun.shadow.matrix },
        eye: { value: camera.projectionMatrixInverse },
      },
      vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }`,
      fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame;
      uniform float fade, rush;
      uniform vec3 haze;
      #ifdef HAZE
        uniform sampler2D depth;
        uniform highp sampler2DShadow shadows;
        uniform mat4 lightView, eye;
        // Sample sunlight through the canopy up to the nearest visible surface.
        vec3 atmosphere(vec3 color) {
          vec4 p = eye * vec4(st*2.-1., texture2D(depth,st).r*2.-1.,1.);
          vec3 ray = p.xyz*mat3(viewMatrix)/p.w;
          float distance = min(length(ray),26.);
          vec3 dir = normalize(ray);
          vec3 start = (lightView*vec4(cameraPosition,1.)).xyz;
          vec3 delta = mat3(lightView)*dir*distance/8.;
          float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          float sun = 0.;
          for(int i=0;i<8;i++) sun += texture(shadows,start+(float(i)+noise)*delta);
          float forward = max(0.,dot(dir, normalize(vec3(-.64,.78,-.47))));
          float density = .000065*distance*distance;
          vec3 light = vec3(.24,.39,.61) + vec3(1.,.72,.45)*(.56+forward*1.52)*sun/8.;
          return mix(color, light*haze, density);
        }
      #endif
      void main() {
        vec3 base = textureLod(frame,st,0.).rgb;
        if (rush > .001) {
          vec2 offset = st-.5;
          float edge = smoothstep(.2,.62,length(offset));
          // Keep the center sharp. Stretch bright details out to the frame edges.
          vec3 blur = vec3(0.);
          for(int i=1;i<=5;i++)
            blur += textureLod(frame,st-offset*.018*float(i)*rush,0.).rgb;
          base = mix(base,blur*.2,.78*edge*rush);
          float angle = atan(offset.y,offset.x)*95.;
          float line = pow(abs(sin(angle)*sin(angle*2.37)),22.);
          base += vec3(.85,.76,.56)*line*edge*rush;
        }
        #ifdef HAZE
          base = atmosphere(base);
        #endif
        vec3 nearLight = textureLod(frame,st,2.).rgb;
        vec3 farLight = textureLod(frame,st,4.6).rgb;
        vec3 glow = max(nearLight-.68,0.)*.13 + max(farLight-.48,0.)*.12;
        // Keep cool shadows and warm glints on the metal.
        float luma = dot(base,vec3(.2126,.7152,.0722));
        vec3 c = mix(vec3(luma), base, .78);
        c *= mix(vec3(.86,.95,1.08),vec3(1.09,1.01,.92),smoothstep(.01,.65,luma));
        c = max(c*1.04-.009,0.)+glow;
        vec3 hi = max(c-.62,0.);
        c = min(c,vec3(.62))+hi/(1.+hi*2.52);
        gl_FragColor = vec4(mix(c,vec3(.008,.015,.04),fade),1.);
        #include <colorspace_fragment>
      }`,
    })
  )
  mesh.frustumCulled = false
  return mesh
}

export function createOutput(renderer, scene, camera) {
  const sun = new T.DirectionalLight()
  sun.position.set(-0.64, 0.78, -0.47).multiplyScalar(44)
  sun.castShadow = true
  const mobile = matchMedia('(pointer:coarse)').matches
  const size = mobile ? 1024 : 2048
  sun.shadow.mapSize.set(size, size)
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 5, far: 85 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00012
  sun.shadow.normalBias = 0.018
  sun.shadow.radius = mobile ? 1.5 : 2.4
  const ambient = new T.HemisphereLight()
  scene.add(sun, ambient)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const mip = { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }
  const reflection = new T.WebGLRenderTarget(1, 1, mip)
  const mirror = new T.PerspectiveCamera()
  const direction = new T.Vector3()
  const floor = createArena(scene, reflection.texture)
  const gl = renderer.getContext()
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const samples = gl.getInternalformatParameter(gl.RENDERBUFFER, hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES)
  const buffer = new T.WebGLRenderTarget(1, 1, {
    ...mip,
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(samples[0] || 0, 4),
    depthTexture: mobile ? null : new T.DepthTexture(1, 1),
    resolveDepthBuffer: !mobile,
  })
  const composite = finish(buffer, sun, camera)
  let quality = 1,
    elapsed = 0,
    frames = 0
  function resize(w, h) {
    const budget = mobile ? 1450000 : 2950000
    const ratio = Math.min(Math.max(mobile ? 1 : 1.5, devicePixelRatio), 2, Math.sqrt(budget / (w * h)))
    renderer.setPixelRatio(ratio * quality)
    renderer.setSize(w, h, false)
    buffer.setSize(renderer.domElement.width, renderer.domElement.height)
    const scale = mobile ? 0.32 : 0.45
    reflection.setSize(Math.ceil(buffer.width * scale), Math.ceil(buffer.height * scale))
    frames = elapsed = 0
  }
  function setLight(realm, duel) {
    floor.material.userData.duel.value = duel
    sun.color.setHex(duel ? 0xffb378 : realm.sun)
    sun.intensity = realm.power
    ambient.color.setHex(duel ? 0x9bb7ff : realm.sky)
    ambient.groundColor.setHex(realm.ground)
    ambient.intensity = realm.power < 2 ? 0.98 : 1.55
    daylight.value.copy(sun.color)
    skylight.value.copy(ambient.color)
    scene.fog.color.setHex(realm.mist)
    composite.material.uniforms.haze.value.copy(scene.fog.color).multiplyScalar(realm.power / 3)
    floor.material.emissive.setHex(duel ? 0x371904 : realm.inlay)
  }
  function draw(dt = 0, fade = 0, rush = 0) {
    composite.material.uniforms.fade.value = fade
    composite.material.uniforms.rush.value = rush
    // Drop resolution only after sustained slow frames. Leave the HUD at native resolution.
    if (dt && !document.hidden && quality > 0.7) {
      elapsed += dt
      frames++
      if (elapsed >= 2) {
        if (frames / elapsed < 44) {
          quality *= 0.82
          resize(innerWidth, innerHeight)
        }
        frames = elapsed = 0
      }
    }
    // The mirrored camera and the main camera share one moving shadow map.
    renderer.shadowMap.needsUpdate = true
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.position.copy(camera.position)
    mirror.position.y *= -1
    camera.getWorldDirection(direction)
    direction.y *= -1
    mirror.lookAt(direction.add(mirror.position))
    floor.visible = false
    renderer.setRenderTarget(reflection)
    renderer.render(scene, mirror)
    floor.visible = true
    renderer.setRenderTarget(buffer)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    composite.material.uniforms.shadows.value = sun.shadow.map.depthTexture
    renderer.render(composite, camera)
  }
  return { resize, draw, setLight }
}
