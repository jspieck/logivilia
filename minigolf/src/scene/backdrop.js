// The garden never moves, so it is lit and rendered once per course and view,
// with real depth of field, and then shown as a picture behind the live course.
// That makes a detailed garden cost next to nothing, also on the lowest
// graphics level. Moving closer enlarges a part of the same picture. Adapted
// from ../fussball.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { disposeTree } from './util.js'
import { buildGarden } from './garden.js'

const plain = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'

const blurMaterial = () => new THREE.ShaderMaterial({
  uniforms: {
    tColor: { value: null }, tDepth: { value: null }, near: { value: 1 }, far: { value: 1 },
    focus: { value: 90 }, strength: { value: 0.02 }, aspect: { value: 1 }
  },
  vertexShader: plain,
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tColor, tDepth;
    uniform float near, far, focus, strength, aspect;
    float dist(vec2 p) { float z = textureLod(tDepth, p, 0.).x; return near * far / (far - z * (far - near)); }
    float coc(float d) { return strength * clamp((d - focus) / d, 0., 1.); }
    void main() {
      float here = dist(vUv), radius = coc(here);
      vec3 sum = vec3(0.); float weight = 0.;
      // Golden-angle disc. A sample counts if its own blur reaches this pixel.
      for (int i = 0; i < 180; i++) {
        float r = sqrt((float(i) + .5) / 180.), a = float(i) * 2.399963;
        vec2 p = clamp(vUv + vec2(cos(a), sin(a) * aspect) * r * strength, 0., 1.);
        float d = dist(p), c = d > here ? min(coc(d), max(radius, .0008)) : coc(d);
        float w = smoothstep(r * strength - .0012, r * strength + .0012, c) / max(c * c * 1e4, .02);
        sum += min(textureLod(tColor, p, 0.).rgb, vec3(6.)) * w; weight += w;
      }
      gl_FragColor = vec4(weight > 0. ? sum / weight : textureLod(tColor, vUv, 0.).rgb, 1.);
    }`,
  depthTest: false,
  depthWrite: false
})

export class Backdrop {
  constructor () {
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
    this.material = new THREE.ShaderMaterial({
      uniforms: { tRoom: { value: this.target.texture }, part: { value: new THREE.Vector4(0, 0, 1, 1) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `uniform sampler2D tRoom; uniform vec4 part; varying vec2 vUv;
        void main() { gl_FragColor = vec4(texture2D(tRoom, part.xy + vUv * part.zw).rgb, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest: false,
      depthWrite: false
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -1000
  }

  /** Shows only a part of the picture: left, bottom, width, height from 0 to 1. */
  crop (x, y, w, h) { this.material.uniforms.part.value.set(x, y, w, h) }

  /** Renders the garden for this camera and size. Takes a moment, runs once per view. */
  bake (renderer, camera, width, height, { most, tall, focus, ...place }) {
    const scale = Math.min(renderer.getPixelRatio() * 1.25, most / Math.max(width, height))
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale))
    const scene = buildGarden({ tall, shadow: most > 1500 ? 4096 : 2048, ...place })
    const cam = camera.clone()
    cam.clearViewOffset()
    cam.near = 15
    cam.far = 900
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const sharp = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h) })
    const blur = blurMaterial(), u = blur.uniforms
    u.tColor.value = sharp.texture
    u.tDepth.value = sharp.depthTexture
    u.near.value = cam.near
    u.far.value = cam.far
    u.focus.value = focus
    u.aspect.value = w / h
    u.strength.value = 0.0075 * Math.min(1, h / w) + 0.001
    const quad = new FullScreenQuad(blur)
    const before = { target: renderer.getRenderTarget(), auto: renderer.shadowMap.autoUpdate, tone: renderer.toneMapping }
    renderer.shadowMap.autoUpdate = true
    renderer.toneMapping = THREE.NoToneMapping
    renderer.setRenderTarget(sharp)
    renderer.clear()
    renderer.render(scene, cam)
    this.target.setSize(w, h)
    renderer.setRenderTarget(this.target)
    quad.render(renderer)
    renderer.setRenderTarget(before.target)
    renderer.shadowMap.autoUpdate = before.auto
    renderer.toneMapping = before.tone
    quad.dispose()
    blur.dispose()
    sharp.depthTexture.dispose()
    sharp.dispose()
    if (place.course) scene.remove(place.course) // still needed on the stage
    disposeTree(scene)
  }

  dispose () {
    this.target.dispose()
    this.material.dispose()
    this.mesh.geometry.dispose()
  }
}
