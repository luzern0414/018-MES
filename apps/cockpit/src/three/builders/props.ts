import * as THREE from 'three'
import { cyl, mesh, rbox, type Mats } from '../materials'

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/* ---------- 物料仓储：货架与周转箱 ---------- */

export interface CrateSlot {
  matrix: THREE.Matrix4
  blue: boolean
}

/** 一组货架，沿 z 方向延伸；周转箱矩阵交给外部的实例网格统一绘制 */
export function buildRack(m: Mats, length: number, seed: number, crates: CrateSlot[]) {
  const grp = new THREE.Group()
  const H = 3.5
  const depth = 1.1
  const levels = [0.28, 1.45, 2.62]
  const posts = Math.round(length / 1.4) + 1
  for (let i = 0; i < posts; i++) {
    const z = -length / 2 + (i * length) / (posts - 1)
    for (const sx of [-1, 1]) grp.add(mesh(new THREE.BoxGeometry(0.1, H, 0.1), m.accentDeep, sx * (depth / 2), H / 2, z))
  }
  for (const y of levels) {
    grp.add(mesh(rbox(depth, 0.08, length, 0.02), m.metal, 0, y, 0))
    for (const sx of [-1, 1]) grp.add(mesh(new THREE.BoxGeometry(0.06, 0.16, length), m.accent, sx * (depth / 2), y + 0.04, 0, false))
  }
  // 周转箱：按位置哈希决定有无，排布固定不随机
  const slots = Math.floor(length / 1.0)
  levels.forEach((y, li) => {
    for (let k = 0; k < slots; k++) {
      if (hash(seed * 31 + li * 7 + k) < 0.28) continue
      const z = -length / 2 + 0.55 + k * 1.0
      // 矩阵在货架局部坐标内，外部放置货架后再乘上货架的世界矩阵
      const mtx = new THREE.Matrix4().makeTranslation(0, y + 0.04 + 0.28, z)
      crates.push({ matrix: mtx, blue: hash(seed * 13 + li * 5 + k) > 0.55 })
    }
  })
  return grp
}

/* ---------- 工具柜 ---------- */

export function buildCabinets(m: Mats, count: number) {
  const grp = new THREE.Group()
  for (let i = 0; i < count; i++) {
    const x = i * 1.15
    grp.add(mesh(rbox(1.05, 2.0, 0.7, 0.04), m.shell, x, 1.0, 0))
    for (let d = 0; d < 4; d++) {
      grp.add(mesh(new THREE.BoxGeometry(0.9, 0.01, 0.01), m.dark, x, 0.45 + d * 0.45, 0.355, false))
      grp.add(mesh(new THREE.BoxGeometry(0.3, 0.04, 0.03), m.accent, x, 0.62 + d * 0.45, 0.37, false))
    }
  }
  return grp
}

/* ---------- 搬运车：停在仓储区入口，只是现场布置，没有任务和位置数据 ---------- */

export function buildAgv(m: Mats, loaded: boolean) {
  const group = new THREE.Group()
  group.add(mesh(rbox(1.7, 0.34, 1.15, 0.12), m.shell, 0, 0.32, 0))
  group.add(mesh(rbox(1.5, 0.05, 0.95, 0.02), m.accent, 0, 0.52, 0, false))
  group.add(mesh(rbox(0.12, 0.16, 1.0, 0.04), m.dark, 0.86, 0.3, 0, false))
  group.add(mesh(cyl(0.12, 0.12, 0.1, 20), m.dark, 0.62, 0.62, 0, false))
  if (loaded) group.add(mesh(rbox(1.0, 0.55, 0.8, 0.04), m.crateBlue, -0.1, 0.84, 0))
  return group
}

/* ---------- 桥式起重机：现场照片里的黄色起重机，跨在总装区上方 ---------- */

export function buildCrane(m: Mats, x: number, zFrom: number, zTo: number) {
  const grp = new THREE.Group()
  const y = 8.2
  const len = Math.abs(zTo - zFrom)
  const cz = (zFrom + zTo) / 2
  grp.add(mesh(rbox(0.7, 0.9, len, 0.06), m.crane, x, y, cz))
  grp.add(mesh(new THREE.BoxGeometry(0.3, 0.2, len), m.dark, x, y + 0.55, cz, false))
  for (const z of [zFrom, zTo]) {
    grp.add(mesh(rbox(1.6, 0.8, 1.2, 0.05), m.crane, x, y, z))
    grp.add(mesh(new THREE.BoxGeometry(50, 0.25, 0.3), m.rail, 1.2, y - 0.6, z, false))
  }
  const tz = zFrom + len * 0.3
  grp.add(mesh(rbox(1.2, 0.8, 1.0, 0.05), m.shellShade, x, y - 0.9, tz))
  grp.add(mesh(cyl(0.025, 0.025, 4.2, 6), m.dark, x, y - 3.2, tz, false))
  grp.add(mesh(rbox(0.5, 0.5, 0.4, 0.05), m.crane, x, y - 5.4, tz))
  return grp
}

/* ---------- 车间大屏 ---------- */

export interface ScreenRig {
  group: THREE.Group
  /** 用当前数据重绘屏幕，约每两秒调用一次 */
  draw(kpis: Array<{ label: string; value: number }>, bars: number[]): void
}

export function buildScreen(m: Mats): ScreenRig {
  const group = new THREE.Group()
  const W = 1280
  const H = 440
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const face = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.78), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }))
  face.position.set(0, 3.2, 0.13)
  group.add(mesh(rbox(11.3, 4.08, 0.24, 0.08), m.dark, 0, 3.2, 0), face)
  for (const sx of [-1, 1]) group.add(mesh(rbox(0.3, 1.4, 0.5, 0.05), m.metalDark, sx * 4.2, 0.7, -0.05))

  return {
    group,
    draw(kpis, bars) {
      ctx.fillStyle = '#16314b'
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = '#5aa5e6'
      ctx.font = '600 34px "Microsoft YaHei", sans-serif'
      ctx.textBaseline = 'middle'
      ctx.fillText('车间看板', 40, 52)
      ctx.fillStyle = 'rgba(255,255,255,0.14)'
      ctx.fillRect(40, 84, W - 80, 2)
      kpis.forEach((k, i) => {
        const x = 40 + i * 300
        ctx.fillStyle = '#9fc4e8'
        ctx.font = '400 26px "Microsoft YaHei", sans-serif'
        ctx.fillText(k.label, x, 126)
        ctx.fillStyle = '#ffffff'
        ctx.font = '600 64px "Microsoft YaHei", sans-serif'
        ctx.fillText(String(k.value), x, 190)
      })
      const max = Math.max(...bars, 1)
      bars.forEach((v, i) => {
        const bw = 70
        const gap = 26
        const x = 40 + i * (bw + gap)
        const h = (v / max) * 150
        ctx.fillStyle = 'rgba(90,165,230,0.9)'
        ctx.fillRect(x, H - 40 - h, bw, h)
      })
      tex.needsUpdate = true
    },
  }
}

/* ---------- 安全围栏 ---------- */

/** 矩形围栏，gapSide 指定哪一边留出通道：+z、-z */
export function buildFence(m: Mats, w: number, d: number, gapSide: '+z' | '-z') {
  const grp = new THREE.Group()
  const post = (x: number, z: number) => grp.add(mesh(new THREE.BoxGeometry(0.1, 1.2, 0.1), m.yellow, x, 0.6, z))
  const rail = (x: number, z: number, len: number, alongX: boolean) => {
    for (const y of [0.5, 1.05]) grp.add(mesh(new THREE.BoxGeometry(alongX ? len : 0.05, 0.05, alongX ? 0.05 : len), m.yellow, x, y, z, false))
  }
  const hw = w / 2
  const hd = d / 2
  const gap = 3.4
  // 左右两侧
  for (const sx of [-1, 1]) {
    rail(sx * hw, 0, d, false)
    for (let z = -hd; z <= hd + 0.01; z += d / 4) post(sx * hw, z)
  }
  // 前后两侧，留通道的一边只保留两端
  for (const sz of [-1, 1]) {
    const open = (sz === 1 && gapSide === '+z') || (sz === -1 && gapSide === '-z')
    if (open) {
      const seg = (w - gap) / 2
      rail(-(gap / 2 + seg / 2), sz * hd, seg, true)
      rail(gap / 2 + seg / 2, sz * hd, seg, true)
      post(-gap / 2, sz * hd)
      post(gap / 2, sz * hd)
      post(-hw, sz * hd)
      post(hw, sz * hd)
    } else {
      rail(0, sz * hd, w, true)
      for (let x = -hw; x <= hw + 0.01; x += w / 6) post(x, sz * hd)
    }
  }
  return grp
}

/* ---------- 信号灯塔 ---------- */

export type LampState = '运行' | '空闲' | '维护' | '故障'

export interface BeaconRig {
  group: THREE.Group
  set(state: LampState, t: number): void
}

export function buildBeacon(m: Mats): BeaconRig {
  const group = new THREE.Group()
  group.add(mesh(cyl(0.05, 0.05, 1.5, 10), m.pole, 0, 0.75, 0, false))
  const mk = (src: THREE.MeshStandardMaterial, y: number) => {
    const mat = src.clone()
    const lamp = mesh(cyl(0.13, 0.13, 0.2, 18), mat, 0, y, 0, false)
    group.add(lamp)
    return mat
  }
  const bad = mk(m.lampBad, 1.7)
  const warn = mk(m.lampWarn, 1.48)
  const ok = mk(m.lampOk, 1.26)
  return {
    group,
    set(state, t) {
      const pulse = 0.65 + 0.35 * Math.sin(t * 5)
      ok.emissiveIntensity = state === '运行' ? 1.4 : 0.05
      warn.emissiveIntensity = state === '维护' ? 0.4 + pulse : 0.05
      bad.emissiveIntensity = state === '故障' ? 0.4 + pulse : 0.05
      if (state === '空闲') ok.emissiveIntensity = 0.25
    },
  }
}
