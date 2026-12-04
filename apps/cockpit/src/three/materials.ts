import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/* 场景配色：浅色黏土质感，品牌蓝只用于当前工序、选中和数据线，状态色与界面语义色一致 */
export const PAL = {
  floor: 0xe8eef5,
  floorEdge: 0xd2deea,
  zone: 0xdbe7f3,
  zoneLine: 0x9fc0e2,
  shell: 0xf5f8fc,
  shellShade: 0xdfe7f0,
  bed: 0x7388a0,
  cast: 0x8a9eb4,
  metal: 0xc8d2de,
  metalDark: 0x8d9eb1,
  dark: 0x2b3543,
  rail: 0xa7b6c7,
  accent: 0x3f8fd2,
  accentDeep: 0x2d6ea6,
  ok: 0x2fa36f,
  warn: 0xe3a53a,
  bad: 0xd8584a,
  idle: 0x8ea1b6,
  yellow: 0xe2b94d,
  crate: 0xe9eff6,
  crateBlue: 0xcde0f3,
  kraft: 0xd8c6a4,
  laser: 0xe5604f,
} as const

const std = (color: number, roughness = 0.5, metalness = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness })

export function createMaterials() {
  const lamp = (color: number) =>
    new THREE.MeshStandardMaterial({ color: 0x4a5565, emissive: color, emissiveIntensity: 0, roughness: 0.4 })

  return {
    shell: std(PAL.shell, 0.42, 0.06),
    shellShade: std(PAL.shellShade, 0.5, 0.06),
    bed: std(PAL.bed, 0.6, 0.2),
    cast: std(PAL.cast, 0.55, 0.15),
    crane: std(0xe8b923, 0.5, 0.2),
    black: std(0x20262f, 0.7, 0.1),
    metal: std(PAL.metal, 0.34, 0.65),
    metalDark: std(PAL.metalDark, 0.4, 0.55),
    dark: std(PAL.dark, 0.5, 0.3),
    rail: std(PAL.rail, 0.3, 0.7),
    accent: std(PAL.accent, 0.5, 0.05),
    accentDeep: std(PAL.accentDeep, 0.5, 0.1),
    floor: std(PAL.floor, 0.85, 0),
    floorEdge: std(PAL.floorEdge, 0.8, 0),
    zone: std(PAL.zone, 0.9, 0),
    crate: std(PAL.crate, 0.7, 0),
    crateBlue: std(PAL.crateBlue, 0.7, 0),
    kraft: std(PAL.kraft, 0.8, 0),
    yellow: std(PAL.yellow, 0.6, 0.05),
    glass: new THREE.MeshStandardMaterial({
      color: 0xf2f7fc,
      roughness: 0.15,
      metalness: 0,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
    laser: new THREE.MeshBasicMaterial({ color: PAL.laser, transparent: true, opacity: 0.85 }),
    // 当前工序部件：蓝色线框加极淡填充，随时间轻微起伏
    holoFill: new THREE.MeshBasicMaterial({
      color: PAL.accent,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    holoLine: new THREE.LineBasicMaterial({ color: PAL.accent, transparent: true, opacity: 0.9 }),
    // 信号灯
    lampOk: lamp(PAL.ok),
    lampWarn: lamp(PAL.warn),
    lampBad: lamp(PAL.bad),
    lampIdle: lamp(PAL.idle),
    pole: std(0x56627a, 0.4, 0.5),
  }
}

export type Mats = ReturnType<typeof createMaterials>

export const rbox = (w: number, h: number, d: number, r = 0.05) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.max(0.005, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)))

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}

/** 圆柱，轴向默认沿 y */
export const cyl = (rTop: number, rBottom: number, h: number, seg = 28) => new THREE.CylinderGeometry(rTop, rBottom, h, seg)

/** 给对象生成线框幽灵：保留几何与位姿，换成蓝色线框材质 */
export function holoOf(src: THREE.Object3D, m: Mats): THREE.Object3D {
  const out = src.clone(true)
  const jobs: Array<() => void> = []
  out.traverse((o) => {
    const me = o as THREE.Mesh
    if (!me.isMesh) return
    jobs.push(() => {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(me.geometry, 28), m.holoLine)
      me.material = m.holoFill
      me.castShadow = false
      me.receiveShadow = false
      me.add(edges)
    })
  })
  jobs.forEach((j) => j())
  return out
}
