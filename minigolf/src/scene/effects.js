// Post-processing of the highest graphics level, loaded only when it is used.
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import { N8AOPass } from 'n8ao'

export function createComposer (renderer, scene, camera, w, h) {
  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(renderer.getPixelRatio())
  composer.setSize(w, h)
  const ao = new N8AOPass(scene, camera, w, h)
  Object.assign(ao.configuration, {
    aoRadius: 4,
    distanceFalloff: 0.6,
    intensity: 4.2,
    color: new THREE.Color('#0a0605'),
    gammaCorrection: false,
    transparencyAware: false
  })
  ao.setQualityMode('Medium')
  composer.addPass(ao)
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.5, 1.5))
  composer.addPass(new OutputPass())
  composer.addPass(new SMAAPass())
  composer.ao = ao
  return composer
}
