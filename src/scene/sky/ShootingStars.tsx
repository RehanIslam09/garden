import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { gardenAudio } from '../../audio/GardenAudio'

const POOL_SIZE = 3
const SKY_R = 340

interface Shooter {
  mesh: THREE.Mesh
  mat: THREE.ShaderMaterial
  active: boolean
  age: number
  duration: number
  wait: number
  start: THREE.Vector3
  end: THREE.Vector3
}

/**
 * Pooled shooting stars with luminous fading trails appearing at randomized intervals.
 */
export default function ShootingStars() {
  const { shooters, group } = useMemo(() => {
    const grp = new THREE.Group()
    const list: Shooter[] = []
    // Unit ribbon along -Z (tail at z = 0, head at z = 1)
    const geo = new THREE.PlaneGeometry(0.95, 1, 1, 12)
    geo.translate(0, 0.5, 0)

    for (let i = 0; i < POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uOpacity: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
            across = pow(clamp(across, 0.0, 1.0), 2.2);
            // Bright leading head at vUv.y = 1.0 tapering smoothly toward tail vUv.y = 0.0
            float tail = pow(vUv.y, 2.4);
            float head = smoothstep(0.9, 1.0, vUv.y) * 0.85;
            float a = (tail * 0.75 + head) * across * uOpacity;
            vec3 col = mix(vec3(0.58, 0.76, 1.0), vec3(1.0, 0.96, 0.92), vUv.y);
            gl_FragColor = vec4(col * 1.65 * a, a);
          }
        `,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.visible = false
      mesh.frustumCulled = false
      mesh.renderOrder = -6
      grp.add(mesh)
      list.push({
        mesh,
        mat,
        active: false,
        age: 0,
        duration: 1.2,
        wait: i === 0 ? 4.5 : 10 + i * 7 + Math.random() * 5,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
      })
    }
    return { shooters: list, group: grp }
  }, [])

  useEffect(() => {
    return () => {
      shooters[0]?.mesh.geometry.dispose()
      shooters.forEach((s) => s.mat.dispose())
    }
  }, [shooters])

  const curPos = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const quat = useMemo(() => new THREE.Quaternion(), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    for (const s of shooters) {
      if (!s.active) {
        s.wait -= dt
        if (s.wait <= 0) {
          // Spawn in the upper northern/zenith hemisphere
          const az0 = (Math.random() - 0.5) * Math.PI * 1.25 - Math.PI * 0.5
          const el0 = 0.35 + Math.random() * 0.55
          s.start.set(
            Math.cos(az0) * Math.cos(el0) * SKY_R,
            Math.sin(el0) * SKY_R,
            Math.sin(az0) * Math.cos(el0) * SKY_R,
          )
          const dAz = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.28)
          const dEl = -(0.14 + Math.random() * 0.16)
          s.end.set(
            Math.cos(az0 + dAz) * Math.cos(el0 + dEl) * SKY_R,
            Math.sin(el0 + dEl) * SKY_R,
            Math.sin(az0 + dAz) * Math.cos(el0 + dEl) * SKY_R,
          )
          s.duration = 0.95 + Math.random() * 0.55
          s.age = 0
          s.active = true
          s.mesh.visible = true
          gardenAudio.playShootingStar()
        }
        continue
      }

      s.age += dt
      const t = s.age / s.duration
      if (t >= 1) {
        s.active = false
        s.mesh.visible = false
        s.wait = 8 + Math.random() * 14
        continue
      }

      const easeT = t * (1.25 - 0.25 * t)
      curPos.lerpVectors(s.start, s.end, easeT)
      dir.subVectors(s.end, s.start).normalize()
      // Orient plane Y along travel direction and billboard roughly toward center
      quat.setFromUnitVectors(up, dir)
      s.mesh.position.copy(curPos)
      s.mesh.quaternion.copy(quat)
      const streakLen = 22 + Math.sin(t * Math.PI) * 28
      s.mesh.scale.set(1.2, streakLen, 1)
      s.mat.uniforms.uOpacity.value = Math.sin(t * Math.PI)
    }
  })

  return <primitive object={group} />
}
