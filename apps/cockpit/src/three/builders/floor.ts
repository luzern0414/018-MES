import * as THREE from 'three'
import { mesh, PAL, rbox, type Mats } from '../materials'

export const SLAB = { w: 48.5, d: 29 }
export const BAY = { w: 10.4, d: 6.0 }

const PX = 40 // 地面贴图每米像素数

function floorTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = SLAB.w * PX
  canvas.height = SLAB.d * PX
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const X = (x: number) => (x + SLAB.w / 2) * PX
  const Z = (z: number) => (z + SLAB.d / 2) * PX

  // 网格
  ctx.strokeStyle = 'rgba(80,125,175,0.09)'
  ctx.lineWidth = 2
  for (let x = -SLAB.w / 2; x <= SLAB.w / 2; x += 2) {
    ctx.beginPath()
    ctx.moveTo(X(x), 0)
    ctx.lineTo(X(x), canvas.height)
    ctx.stroke()
  }
  for (let z = -SLAB.d / 2; z <= SLAB.d / 2; z += 2) {
    ctx.beginPath()
    ctx.moveTo(0, Z(z))
    ctx.lineTo(canvas.width, Z(z))
    ctx.stroke()
  }
  // 搬运车通道
  ctx.fillStyle = 'rgba(63,143,210,0.05)'
  ctx.fillRect(X(-23.8), Z(-3.5), (15 + 23.8) * PX, 7 * PX)
  ctx.strokeStyle = 'rgba(63,143,210,0.28)'
  ctx.lineWidth = 4
  ctx.strokeRect(X(-23.8), Z(-3.5), (15 + 23.8) * PX, 7 * PX)
  ctx.setLineDash([36, 28])
  ctx.strokeStyle = 'rgba(63,143,210,0.5)'
  ctx.beginPath()
  ctx.moveTo(X(-23.4), Z(0))
  ctx.lineTo(X(14.5), Z(0))
  ctx.stroke()
  // 仓储区
  ctx.setLineDash([])
  ctx.fillStyle = 'rgba(63,143,210,0.06)'
  ctx.fillRect(X(15.9), Z(-12.5), 7.7 * PX, 25 * PX)
  ctx.strokeStyle = 'rgba(63,143,210,0.3)'
  ctx.setLineDash([24, 18])
  ctx.strokeRect(X(15.9), Z(-12.5), 7.7 * PX, 25 * PX)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function shadowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d') as CanvasRenderingContext2D
  const g = ctx.createRadialGradient(128, 128, 40, 128, 128, 128)
  g.addColorStop(0, 'rgba(45,80,120,0.28)')
  g.addColorStop(1, 'rgba(45,80,120,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

export function buildFloor(m: Mats, stationPos: Array<[number, number]>) {
  const grp = new THREE.Group()
  grp.add(mesh(rbox(SLAB.w, 0.8, SLAB.d, 0.4), m.floor, 0, -0.4, 0))
  grp.add(mesh(rbox(SLAB.w + 1.2, 0.3, SLAB.d + 1.2, 0.15), m.floorEdge, 0, -1.0, 0))

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(SLAB.w * 1.5, SLAB.d * 1.6),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -1.25
  grp.add(shadow)

  const overlay = new THREE.Mesh(
    new THREE.PlaneGeometry(SLAB.w, SLAB.d),
    new THREE.MeshStandardMaterial({ map: floorTexture(), transparent: true, roughness: 0.9, metalness: 0, depthWrite: false }),
  )
  overlay.rotation.x = -Math.PI / 2
  overlay.position.y = 0.004
  overlay.receiveShadow = true
  grp.add(overlay)

  // 工位底板与边线
  for (const [x, z] of stationPos) {
    const plate = mesh(rbox(BAY.w, 0.08, BAY.d, 0.05), m.zone, x, 0.04, z, false)
    plate.receiveShadow = true
    grp.add(plate)
    const pts = [
      [-BAY.w / 2, -BAY.d / 2],
      [BAY.w / 2, -BAY.d / 2],
      [BAY.w / 2, BAY.d / 2],
      [-BAY.w / 2, BAY.d / 2],
    ].map(([px, pz]) => new THREE.Vector3(x + px, 0.092, z + pz))
    grp.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: PAL.zoneLine })))
  }
  return grp
}

/* ---------- 工序流转路线：所选工单的整机在各工位之间的走向 ---------- */

export interface FlowLeg {
  stationId: string
  status: 'done' | 'current' | 'todo'
}

export interface FlowRoute {
  group: THREE.Group
  set(legs: FlowLeg[] | null): void
  update(t: number): void
}

export function buildFlow(pos: Record<string, [number, number]>): FlowRoute {
  const group = new THREE.Group()
  const mats = {
    done: new THREE.MeshBasicMaterial({ color: 0x9db3c9, transparent: true, opacity: 0.85 }),
    next: new THREE.MeshBasicMaterial({ color: PAL.accent, transparent: true, opacity: 0.95 }),
    todo: new THREE.MeshBasicMaterial({ color: PAL.accent, transparent: true, opacity: 0.4 }),
  }
  const dot = document.createElement('canvas')
  dot.width = dot.height = 64
  const dctx = dot.getContext('2d') as CanvasRenderingContext2D
  const grad = dctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.35, 'rgba(120,190,245,0.95)')
  grad.addColorStop(1, 'rgba(63,143,210,0)')
  dctx.fillStyle = grad
  dctx.fillRect(0, 0, 64, 64)
  const dotTex = new THREE.CanvasTexture(dot)

  let pulsePath: THREE.Vector3[] | null = null
  let pulses: THREE.Points | null = null

  const edgeZ = (p: [number, number]) => (p[1] < 0 ? p[1] + BAY.d / 2 : p[1] - BAY.d / 2)
  const lane = (p: [number, number]) => (p[1] < 0 ? -2.6 : 2.6)
  const pathBetween = (a: [number, number], b: [number, number]) => {
    const y = 0.11
    const pts: Array<[number, number]> = [[a[0], edgeZ(a)], [a[0], lane(a)]]
    if (lane(a) !== lane(b)) {
      const xm = (a[0] + b[0]) / 2
      pts.push([xm, lane(a)], [xm, lane(b)])
    }
    pts.push([b[0], lane(b)], [b[0], edgeZ(b)])
    return pts.map(([x, z]) => new THREE.Vector3(x, y, z))
  }

  function clear() {
    for (const c of [...group.children]) {
      group.remove(c)
      const me = c as THREE.Mesh
      me.geometry?.dispose()
    }
    pulses = null
    pulsePath = null
  }

  function ribbon(pts: THREE.Vector3[], mat: THREE.Material, dashed: boolean) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const len = a.distanceTo(b)
      if (len < 0.01) continue
      const alongX = Math.abs(b.x - a.x) > Math.abs(b.z - a.z)
      const step = dashed ? 1.4 : len
      for (let o = 0; o < len; o += step) {
        const seg = Math.min(dashed ? 0.8 : len, len - o)
        const f = (o + seg / 2) / len
        const geo = new THREE.BoxGeometry(alongX ? seg : 0.2, 0.02, alongX ? 0.2 : seg)
        const m = new THREE.Mesh(geo, mat)
        m.position.set(a.x + (b.x - a.x) * f, 0.11, a.z + (b.z - a.z) * f)
        group.add(m)
      }
    }
  }

  return {
    group,
    set(legs) {
      clear()
      if (!legs || legs.length < 2) return
      for (let i = 0; i < legs.length - 1; i++) {
        const a = legs[i]
        const b = legs[i + 1]
        const A = pos[a.stationId]
        const B = pos[b.stationId]
        if (!A || !B) continue
        const pts = pathBetween(A, B)
        const next = a.status === 'done' && b.status !== 'done'
        const done = a.status === 'done' && b.status === 'done'
        ribbon(pts, done ? mats.done : next ? mats.next : mats.todo, !done && !next)
        if (next) pulsePath = pts
      }
      if (pulsePath) {
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3), 3))
        pulses = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, size: 1.1, transparent: true, depthWrite: false }))
        pulses.frustumCulled = false
        group.add(pulses)
      }
    },
    update(t) {
      if (!pulses || !pulsePath) return
      const lens: number[] = []
      for (let i = 0; i < pulsePath.length - 1; i++) lens.push(pulsePath[i].distanceTo(pulsePath[i + 1]))
      const total = lens.reduce((s, v) => s + v, 0)
      const arr = (pulses.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array
      for (let k = 0; k < 2; k++) {
        let d = (((t * 3.5 + k * total * 0.5) % total) + total) % total
        let si = 0
        while (si < lens.length - 1 && d > lens[si]) {
          d -= lens[si]
          si++
        }
        const f = lens[si] ? d / lens[si] : 0
        const a = pulsePath[si]
        const b = pulsePath[si + 1]
        arr[k * 3] = a.x + (b.x - a.x) * f
        arr[k * 3 + 1] = 0.2
        arr[k * 3 + 2] = a.z + (b.z - a.z) * f
      }
      pulses.geometry.attributes.position.needsUpdate = true
    },
  }
}
