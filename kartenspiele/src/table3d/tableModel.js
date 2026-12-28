// The live part of the scene: table, card racks, candle and lights.
import * as THREE from 'three'
import { texture } from './util.js'
import { wood, cloth, noise, blob } from './textures.js'

export const TABLE_R = 42

export function buildTable (level, layout, env) {
  const group = new THREE.Group()
  const lit = level.lit
  const material = (opts, physical = {}) => {
    if (!lit) {
      const known = ['map', 'color', 'side', 'emissive'].filter(k => opts[k] !== undefined)
      return new THREE.MeshLambertMaterial(Object.fromEntries(known.map(k => [k, opts[k]])))
    }
    const M = level.ao ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial
    return new M({ envMap: env, envMapIntensity: 0.8, ...opts, ...(level.ao ? physical : {}) })
  }
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = level.shadowLights > 0
    parent.add(m)
    return m
  }

  // Cloth
  const size = level.tableTexture
  const bump = lit ? texture(noise(256), { srgb: false, repeat: [14, 14] }) : null
  const clothMat = material(
    { map: texture(cloth(size), { anisotropy: 8 }), roughness: 0.96, ...(lit ? { bumpMap: bump, bumpScale: 0.6 } : {}) },
    { sheen: 0.2, sheenRoughness: 0.5, sheenColor: new THREE.Color('#7fd0b0') }
  )
  const top = add(new THREE.CircleGeometry(TABLE_R - 4, 96), clothMat)
  top.rotation.x = -Math.PI / 2
  top.castShadow = false

  // Rim: walnut profile turned around the axis, with a brass inlay
  const walnut = texture(wood(1024, 128, { seed: 4 }), { repeat: [6, 1], anisotropy: 8 })
  const profile = [[-4.1, -0.4], [-4.05, 0.15], [-3.7, 0.62], [-3, 0.82], [-1.4, 0.86], [-0.4, 0.6], [0.1, 0], [0.15, -1.2], [-0.4, -2.4], [-1.4, -3], [-2.6, -4.2], [-5, -4.6]]
  const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(TABLE_R + r, y, 0)))
  const rim = new THREE.LatheGeometry(curve.getPoints(40).map(p => new THREE.Vector2(p.x, p.y)).reverse(), 128)
  add(rim, material({ map: walnut, roughness: 0.42, side: THREE.DoubleSide }, { clearcoat: 0.7, clearcoatRoughness: 0.18 }))
  const brass = material({ color: '#c99a4b', roughness: 0.28, metalness: lit ? 1 : 0 })
  const inlay = add(new THREE.TorusGeometry(TABLE_R - 2.2, 0.16, 8, 128), brass, 0, 0.8, 0)
  inlay.rotation.x = Math.PI / 2
  inlay.scale.z = 0.7

  // Racks for the other hands
  const s = layout.rackScale
  const rackMat = material({ map: texture(wood(512, 128, { seed: 9, base: '#6a3c24' }), { repeat: [0.05, 0.05] }), roughness: 0.4 }, { clearcoat: 0.6, clearcoatRoughness: 0.2 })
  const arc = (r0, r1, h) => {
    const a = layout.rackArc
    const sh = new THREE.Shape()
    sh.absarc(0, 0, r1 * s, -Math.PI / 2 - a, -Math.PI / 2 + a, false)
    sh.absarc(0, 0, r0 * s, -Math.PI / 2 + a, -Math.PI / 2 - a, true)
    sh.closePath()
    const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 3, curveSegments: 28 })
    geo.rotateX(-Math.PI / 2)
    geo.scale(1, 1, -1) // back edge towards the middle of the table
    flip(geo)
    geo.computeVertexNormals()
    return geo
  }
  for (let seat = 1; seat < layout.players; seat++) {
    const rack = new THREE.Group()
    rack.position.copy(layout.seats[seat])
    rack.quaternion.copy(layout.seatQuaternion(seat))
    group.add(rack)
    // The arc's centre sits on the player's side, like the card arc.
    for (const [r0, r1, h] of [[44.35, 45.9, 1.5], [42.1, 43.65, 1.1], [42.1, 45.9, 0.3]]) {
      add(arc(r0, r1, h), rackMat, 0, 0.17, 44 * s, rack)
    }
    if (level.blobShadows) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(31 * s * layout.rackArc / 0.285, 9), blobMaterial())
      b.rotation.x = -Math.PI / 2
      b.position.set(0, 0.03, 0.8)
      rack.add(b)
    }
  }

  // Candle in the back, where no cards lie
  if (!layout.tall) {
    const c = new THREE.Group()
    c.position.copy(layout.candle)
    group.add(c)
    add(new THREE.LatheGeometry([[0, 0], [4, 0], [4.3, 0.5], [3.9, 0.7], [2, 0.6], [1.5, 1], [1.5, 2.2], [0, 2.2]].map(p => new THREE.Vector2(...p)), 40), brass, 0, 0.02, 0, c)
    const wax = material({ color: '#f1e4c6', roughness: 0.6, emissive: new THREE.Color('#5a2c08') })
    add(new THREE.CylinderGeometry(1.15, 1.2, 5.6, 24), wax, 0, 4.4, 0, c)
    const flame = add(new THREE.SphereGeometry(0.42, 14, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc368').multiplyScalar(level.bloom ? 5 : 1.5) }), 0, 8.2, 0, c)
    flame.scale.y = 2.3
    flame.castShadow = flame.receiveShadow = false
  }

  return { group, brass }
}

function flip (geo) {
  // Mirroring reversed the triangles; swap two corners of each.
  const p = geo.attributes.position, u = geo.attributes.uv
  for (const [attr, n] of [[p, 3], [u, 2]]) {
    const a = attr.array
    for (let i = 0; i < a.length; i += n * 3) {
      for (let k = 0; k < n; k++) {
        const t = a[i + n + k]
        a[i + n + k] = a[i + 2 * n + k]
        a[i + 2 * n + k] = t
      }
    }
  }
}


export function blobMaterial (opacity = 1) {

  return new THREE.MeshBasicMaterial({ map: texture(blob()), color: '#000000', opacity, side: THREE.DoubleSide, transparent: true, depthWrite: false })
}

/** Small set of glowing panels, used only for reflections. */
export function reflections (renderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1b211f')
  const panel = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  panel('#ffe0b0', 7, 5, 5, 0, 9, 1)
  panel('#ff8a3c', 5, 5, 3, -8, 0.5, -6)
  panel('#86aaff', 2.4, 4, 7, 8, 2, -7)
  panel('#ffe9cf', 0.8, 14, 6, 0, 5, 11)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(scene, 0.03)
  pmrem.dispose()
  scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose() })
  return target
}

export function buildLights (level) {
  const group = new THREE.Group()
  const n = level.shadowLights
  // The lamp over the table. On the highest level it is made of several
  // lights side by side: their shadows overlap into a soft edge that gets
  // wider with distance, like under a real lampshade.
  const spots = n > 1 ? [[-3, -1.7], [3, -1.7], [0, 3.4]] : [[0, 0]]
  for (const [dx, dz] of spots) {
    const l = new THREE.SpotLight('#ffe3bb', (level.lit ? 3.3 : 3.6) / spots.length, 0, 0.72, 0.75, 0)
    l.position.set(-22 + dx, 70, -12 + dz)
    l.target.position.set(0, 0, -2)
    if (n) {
      l.castShadow = true
      l.shadow.mapSize.set(level.shadowMap, level.shadowMap)
      l.shadow.camera.near = 25
      l.shadow.camera.far = 100
      l.shadow.bias = -0.0004
      l.shadow.normalBias = 0.02
      l.shadow.radius = n > 1 ? 3.5 : 4
    }
    group.add(l, l.target)
  }
  // From behind the player, so the cards in the hand stay easy to read.
  const front = new THREE.DirectionalLight('#fff9f0', level.lit ? 1.75 : 2.1)
  front.position.set(12, 24, 90)
  group.add(front)
  group.add(new THREE.HemisphereLight('#b9c8d8', '#4a3424', level.lit ? 0.5 : 0.9))
  const fire = new THREE.PointLight('#ff7f35', 0.8, 0, 0)
  fire.position.set(-95, 14, -110)
  group.add(fire)
  const moon = new THREE.DirectionalLight('#7fa6ff', 0.35)
  moon.position.set(90, 40, -110)
  group.add(moon)
  return { group, fire }
}
