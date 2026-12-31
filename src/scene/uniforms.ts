import * as THREE from 'three'

/**
 * Shared mutable uniforms updated once per frame in O(1) without React re-renders.
 * All vegetation, grass, petals, fireflies, and sky shaders read from this single hub.
 */
export const gardenUniforms = {
  uTime: { value: 0 },
  uPlayer: { value: new THREE.Vector3(0, 0, 22) },
  uWindDir: { value: new THREE.Vector2(0.78, 0.62).normalize() },
  uWindStrength: { value: 1.0 },
  uLanternGlow: { value: 1.0 },
  uConstellationGlow: { value: 0.55 },
}

/** Shared global player pose & camera control state mutated inside useFrame */
export const playerRuntime = {
  pos: new THREE.Vector3(0, 0.35 + 1.65, 22.5),
  yaw: 0,
  pitch: 0.05,
  velocity: new THREE.Vector3(),
  dragging: false,
  walkActive: false,
  autoRoute: null as { curve: THREE.Curve<THREE.Vector3>; length: number; s: number; v: number } | null,
}

/** Touch D-pad continuous input */
export const touchInput = {
  move: 0,
  turn: 0,
}

/** Imperative camera & interaction actions invoked by Interaction / HUD */
export const cameraActions = {
  enterGarden: () => {},
  sitOnBench: () => {},
  standFromBench: () => {},
  toggleAerialView: () => {},
  focusConstellation: () => {},
  walkTo: (_x: number, _z: number) => false as boolean,
  bloomFlower: (_index: number) => {},
}
