import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gardenUniforms } from '../uniforms'

/** Moon sits in the northern night sky directly above the heart garden's lobes */
export const MOON_DIR = new THREE.Vector3(-0.22, 0.36, -0.905).normalize()

const BAKE_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const BAKE_FRAG = /* glsl */ `
  varying vec3 vDir;

  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.07 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float y = dir.y;

    vec3 zenithCol = vec3(0.012, 0.018, 0.055);
    vec3 midCol = vec3(0.028, 0.042, 0.115);
    vec3 horizonCol = vec3(0.068, 0.078, 0.175);
    vec3 groundCol = vec3(0.018, 0.022, 0.055);

    vec3 col = y >= 0.0
      ? mix(horizonCol, mix(midCol, zenithCol, smoothstep(0.18, 0.82, y)), smoothstep(0.0, 0.38, y))
      : mix(horizonCol, groundCol, smoothstep(0.0, -0.25, y));

    vec3 gAxis = normalize(vec3(0.55, 0.42, -0.72));
    float galLat = dot(dir, gAxis);
    float bandMask = exp(-galLat * galLat * 14.0) * smoothstep(-0.04, 0.24, y);

    vec3 galCoord = dir * 3.4 + vec3(galLat * 2.0, 0.0, 0.0);
    float nebula = fbm(galCoord);
    float dustRift = smoothstep(0.32, 0.65, fbm(galCoord * 2.3 + 4.1));
    float milkyGlow = bandMask * smoothstep(0.26, 0.82, nebula) * (1.0 - 0.58 * exp(-galLat * galLat * 95.0) * dustRift);

    vec3 mwViolet = vec3(0.14, 0.12, 0.28);
    vec3 mwSilver = vec3(0.22, 0.28, 0.46);
    vec3 mwWarm = vec3(0.28, 0.22, 0.26);
    vec3 mwColor = mix(mwViolet, mwSilver, fbm(galCoord * 1.4 + 9.2));
    mwColor = mix(mwColor, mwWarm, smoothstep(0.52, 0.85, nebula) * 0.45);
    col += mwColor * milkyGlow * 0.72;

    float microCluster = bandMask * smoothstep(0.955, 0.998, hash13(floor(dir * 380.0))) * 0.55;
    col += vec3(0.8, 0.86, 1.0) * microCluster * milkyGlow * 1.6;

    // Gamma ~2.0 encode + anti-banding dither so UnsignedByte cubemap stays velvety smooth
    vec3 enc = sqrt(max(col, vec3(0.0)));
    float dither = (hash13(gl_FragCoord.xyz) - 0.5) / 255.0;
    gl_FragColor = vec4(clamp(enc + dither, 0.0, 1.0), 1.0);
  }
`

/**
 * Custom procedural GLSL night sky dome:
 * - Static sky gradient + 4-octave FBM Milky Way baked ONCE into a cubemap on startup
 *   (cuts ~96 3D noise hashes per sky pixel down to 1 cubemap sample with identical quality)
 * - Crisp live procedural twinkling starfield layers + Crescent Moon & earthshine
 */
export default function NightSky() {
  const { gl } = useThree()

  const cubeTarget = useMemo(() => {
    const rt = new THREE.WebGLCubeRenderTarget(512, {
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
    })
    const bakeScene = new THREE.Scene()
    const bakeGeo = new THREE.SphereGeometry(10, 32, 20)
    const bakeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: BAKE_VERT,
      fragmentShader: BAKE_FRAG,
    })
    bakeScene.add(new THREE.Mesh(bakeGeo, bakeMat))
    const cam = new THREE.CubeCamera(0.1, 30, rt)
    cam.update(gl, bakeScene)
    bakeGeo.dispose()
    bakeMat.dispose()
    return rt
  }, [gl])

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: gardenUniforms.uTime,
        uMoonDir: { value: MOON_DIR },
        uStaticSky: { value: cubeTarget.texture },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uMoonDir;
        uniform samplerCube uStaticSky;
        varying vec3 vDir;

        float hash13(vec3 p3) {
          p3 = fract(p3 * 0.1031);
          p3 += dot(p3, p3.zyx + 31.32);
          return fract((p3.x + p3.y) * p3.z);
        }

        vec3 hash33(vec3 p3) {
          p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yxz + 33.33);
          return fract((p3.xxy + p3.yxx) * p3.zyx);
        }

        // Fast moon-surface detail (runs only inside lunar disc)
        float lunarDetail(vec3 p) {
          return 0.5 + 0.5 * (sin(p.x * 1.9 + sin(p.y * 2.3)) * cos(p.z * 2.1 + p.y));
        }

        vec3 starLayer(vec3 dir, float scale, float density, float baseSize, float twinkleSpeed) {
          vec3 p = dir * scale;
          vec3 id = floor(p);
          vec3 rnd = hash33(id);
          if (rnd.x < density) return vec3(0.0);

          vec3 center = normalize(id + 0.2 + 0.6 * rnd);
          float d = length(dir - center) * scale;
          float sz = baseSize * (0.45 + 0.85 * rnd.y);
          float core = smoothstep(sz, 0.0, d);
          core = pow(core, 2.2);

          vec3 sCol = vec3(0.95, 0.97, 1.0);
          if (rnd.z < 0.26) sCol = vec3(0.74, 0.86, 1.0);
          else if (rnd.z < 0.48) sCol = vec3(1.0, 0.91, 0.76);
          else if (rnd.z < 0.62) sCol = vec3(0.98, 0.82, 0.91);

          float tw = 0.65 + 0.35 * sin(uTime * twinkleSpeed + rnd.y * 42.0 + rnd.z * 19.0);
          float horizonFade = smoothstep(-0.02, 0.22, dir.y);
          return sCol * core * tw * horizonFade * (0.55 + 1.15 * rnd.y);
        }

        void main() {
          vec3 dir = normalize(vDir);

          // 1. Baked Milky Way + sky gradient decoded from sqrt-gamma cubemap
          vec3 col = textureCube(uStaticSky, dir).rgb;
          col *= col;

          // 2. Crisp multi-layered twinkling stars
          col += starLayer(dir, 140.0, 0.985, 0.28, 1.8) * 1.15;
          col += starLayer(dir, 230.0, 0.982, 0.24, 2.5) * 0.85;
          col += starLayer(dir, 340.0, 0.976, 0.20, 3.1) * 0.55;

          // 3. Crescent Moon with earthshine, corona & atmospheric halo
          float cosM = dot(dir, uMoonDir);
          if (cosM > 0.0) {
            col += vec3(0.45, 0.54, 0.82) * pow(cosM, 14.0) * 0.22;
            col += vec3(0.75, 0.82, 1.0) * pow(cosM, 160.0) * 0.42;
          }

          if (cosM > 0.9945) {
            vec3 mRight = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir));
            vec3 mUp = cross(uMoonDir, mRight);
            float moonR = 0.042;
            vec2 mp = vec2(dot(dir, mRight), dot(dir, mUp)) / moonR;
            float r2 = dot(mp, mp);
            float corona = exp(-max(0.0, sqrt(r2) - 0.95) * 4.5) * 0.32;
            col += vec3(0.85, 0.9, 1.0) * corona;

            if (r2 < 1.0) {
              float mz = sqrt(max(0.0, 1.0 - r2));
              vec3 mNorm = normalize(vec3(mp.x, mp.y, mz));
              vec3 sunRel = normalize(vec3(0.78, 0.38, -0.49));
              float lit = smoothstep(-0.04, 0.12, dot(mNorm, sunRel));
              float maria = 0.86 + 0.14 * lunarDetail(mNorm * 3.2);
              vec3 earthshine = col * 0.94 + vec3(0.025, 0.032, 0.055) * maria;
              vec3 sunlit = vec3(1.18, 1.12, 1.02) * maria;
              vec3 lunarSurface = mix(earthshine, sunlit, lit);
              float limb = smoothstep(1.0, 0.93, sqrt(r2));
              col = mix(col, lunarSurface, limb);
            }
          }

          float dither = (hash13(gl_FragCoord.xyz) - 0.5) / 255.0;
          gl_FragColor = vec4(max(col + dither, vec3(0.0)), 1.0);
          #include <colorspace_fragment>
        }
      `,
    })
  }, [cubeTarget])

  useEffect(() => {
    return () => {
      material.dispose()
      cubeTarget.dispose()
    }
  }, [material, cubeTarget])

  return (
    <mesh material={material} scale={420} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1, 40, 26]} />
    </mesh>
  )
}
