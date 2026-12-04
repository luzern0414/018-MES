import * as THREE from 'three'
import type { WsStatus } from '../data/mes'
import { BAY, buildFlow, buildFloor, SLAB, type FlowLeg } from './builders/floor'
import { buildGantry } from './builders/gantry'
import { buildAgv, buildBeacon, buildCabinets, buildCrane, buildFence, buildRack, buildScreen, type BeaconRig, type CrateSlot } from './builders/props'
import { createMaterials, PAL, type Mats } from './materials'

/* 机器模型整体缩小，保证外围的液压站、电气柜、刀库都落在工位底板内 */
const MACHINE_SCALE = 0.78

export interface StationDef {
  id: string
  pos: [number, number]
}

/** 三维场景的全部输入都来自业务记录，没有任何自带的运动数据 */
export interface WorldState {
  statuses: Record<string, WsStatus>
  selectedId: string | null
  hoverId: string | null
  /** 当前 KPI 条件下要高亮的工位 */
  highlight: string[]
  /** 整机停在哪个工位、装配到哪一阶段（阶段为第一道未完成的工序，全部完成为 12） */
  machines: Array<{ stationId: string; woId: string; stage: number }>
  flow: { woId: string; legs: FlowLeg[] } | null
  screen: { kpis: Array<{ label: string; value: number }>; bars: number[] }
}

export interface StationRig {
  id: string
  group: THREE.Group
  hit: THREE.Mesh
  /** 标注锚点，世界坐标 */
  anchor: THREE.Vector3
  beacon: BeaconRig
}

export interface TwinWorld {
  root: THREE.Group
  stations: Record<string, StationRig>
  hitMeshes: THREE.Mesh[]
  /** 场景包围范围，用来计算取景距离 */
  bounds: THREE.Box3
  update(t: number, state: WorldState): void
  dispose(): void
}

/** 地面上的矩形框与淡色填充：选中、悬停、条件高亮各用一个 */
function buildFrame(color: number, opacity: number) {
  const grp = new THREE.Group()
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
  const w = BAY.w + 0.5
  const d = BAY.d + 0.5
  const t = 0.16
  const bars: Array<[number, number, number, number]> = [
    [0, -d / 2, w, t],
    [0, d / 2, w, t],
    [-w / 2, 0, t, d],
    [w / 2, 0, t, d],
  ]
  for (const [x, z, bw, bd] of bars) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.03, bd), mat)
    b.position.set(x, 0.11, z)
    grp.add(b)
  }
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opacity * 0.22, depthWrite: false }))
  fill.rotation.x = -Math.PI / 2
  fill.position.y = 0.1
  grp.add(fill)
  grp.visible = false
  return { group: grp, mat }
}

export function createTwin(defs: StationDef[]): TwinWorld {
  const m: Mats = createMaterials()
  const root = new THREE.Group()
  const posOf = Object.fromEntries(defs.map((d) => [d.id, d.pos])) as Record<string, [number, number]>

  root.add(buildFloor(m, defs.map((d) => d.pos)))

  /* ---------- 工位：机床按记录搭，没有整机的工位只有底板 ---------- */
  const stations: Record<string, StationRig> = {}
  const hitMeshes: THREE.Mesh[] = []
  const machineHolder: Record<string, THREE.Group> = {}
  const machineKey: Record<string, string> = {}
  const frames: Record<string, ReturnType<typeof buildFrame>> = {}
  for (const d of defs) {
    const group = new THREE.Group()
    group.position.set(d.pos[0], 0, d.pos[1])

    const holder = new THREE.Group()
    holder.scale.setScalar(MACHINE_SCALE)
    group.add(holder)
    machineHolder[d.id] = holder
    machineKey[d.id] = ''

    const beacon = buildBeacon(m)
    beacon.group.position.set(BAY.w / 2 - 0.6, 0, BAY.d / 2 - 0.6)
    group.add(beacon.group)

    const hit = new THREE.Mesh(new THREE.BoxGeometry(BAY.w, 4.4, BAY.d), new THREE.MeshBasicMaterial({ visible: false }))
    hit.position.y = 2.2
    hit.userData.stationId = d.id
    group.add(hit)
    hitMeshes.push(hit)

    const frame = buildFrame(PAL.accent, 0.5)
    frame.group.position.copy(group.position)
    frames[d.id] = frame
    root.add(frame.group)

    root.add(group)
    stations[d.id] = { id: d.id, group, hit, anchor: new THREE.Vector3(d.pos[0], 4.0, d.pos[1]), beacon }
  }

  // 调试区围栏，朝通道一侧留出入口
  const s4 = defs.find((d) => d.id === 'S4')
  if (s4) {
    const fence = buildFence(m, BAY.w + 1, BAY.d + 0.8, '-z')
    fence.position.set(s4.pos[0], 0, s4.pos[1])
    root.add(fence)
  }

  /* ---------- 物料仓储 ---------- */
  const racks = new THREE.Group()
  const rackX = [18.4, 22.6]
  const placed: CrateSlot[] = []
  rackX.forEach((x, i) => {
    const slots: CrateSlot[] = []
    const rack = buildRack(m, 20, i + 1, slots)
    rack.position.set(x, 0, 0)
    racks.add(rack)
    for (const s of slots) placed.push({ blue: s.blue, matrix: new THREE.Matrix4().makeTranslation(x, 0, 0).multiply(s.matrix) })
  })
  root.add(racks)
  for (const blue of [false, true]) {
    const list = placed.filter((p) => p.blue === blue)
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.56, 0.8), blue ? m.crateBlue : m.crate, Math.max(1, list.length))
    inst.castShadow = true
    inst.receiveShadow = true
    list.forEach((p, k) => inst.setMatrixAt(k, p.matrix))
    inst.count = list.length
    root.add(inst)
  }

  /* ---------- 工具柜、大屏、起重机、停放的搬运车 ---------- */
  const cabinets = buildCabinets(m, 3)
  cabinets.position.set(13.8, 0, -11.6)
  root.add(cabinets)

  const screen = buildScreen(m)
  screen.group.position.set(-5.5, 0, -13.4)
  root.add(screen.group)

  // 现场照片里的黄色桥式起重机，跨在后排总装工位上方
  const crane = buildCrane(m, defs.find((d) => d.id === 'S2')?.pos[0] ?? -5, -12.4, -2.6)
  root.add(crane)
  for (const [x, z] of [
    [-23.5, -12.4],
    [-23.5, -2.6],
    [25.5, -12.4],
    [25.5, -2.6],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.2, 0.5), m.metalDark)
    post.position.set(x, 4.1, z)
    post.castShadow = true
    root.add(post)
  }
  const parked: Array<[number, number, number, boolean]> = [
    [15.2, 3.3, Math.PI / 2, true],
    [15.2, -3.3, -Math.PI / 2, false],
  ]
  for (const [x, z, r, loaded] of parked) {
    const agv = buildAgv(m, loaded)
    agv.position.set(x, 0.06, z)
    agv.rotation.y = r
    root.add(agv)
  }

  /* ---------- 流转路线 ---------- */
  const flow = buildFlow(posOf)
  root.add(flow.group)
  let flowKey = ''
  let screenKey = ''

  const bounds = new THREE.Box3(new THREE.Vector3(-SLAB.w / 2, -1.2, -SLAB.d / 2), new THREE.Vector3(SLAB.w / 2, 8.5, SLAB.d / 2))

  return {
    root,
    stations,
    hitMeshes,
    bounds,
    update(t, state) {
      m.holoFill.opacity = 0.13 + 0.07 * Math.sin(t * 2.4)
      m.holoLine.opacity = 0.8 + 0.2 * Math.sin(t * 2.4)

      // 整机变了才重搭：同一整机、同一阶段不重复构建
      for (const d of defs) {
        const want = state.machines.find((x) => x.stationId === d.id)
        const key = want ? `${want.woId}:${want.stage}` : ''
        if (key !== machineKey[d.id]) {
          const holder = machineHolder[d.id]
          for (const c of [...holder.children]) {
            holder.remove(c)
            c.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
          }
          if (want) holder.add(buildGantry(want.stage, m).group)
          machineKey[d.id] = key
        }
        stations[d.id].beacon.set(state.statuses[d.id] ?? '空闲', t)
      }

      const fk = state.flow ? `${state.flow.woId}:${state.flow.legs.map((l) => `${l.stationId}${l.status}`).join(',')}` : ''
      if (fk !== flowKey) {
        flowKey = fk
        flow.set(state.flow ? state.flow.legs : null)
      }
      flow.update(t)

      const pulse = 0.78 + 0.22 * Math.sin(t * 3)
      for (const d of defs) {
        const f = frames[d.id]
        const selected = d.id === state.selectedId
        const hovered = d.id === state.hoverId && !selected
        const hi = state.highlight.includes(d.id) && !selected
        f.group.visible = selected || hovered || hi
        f.mat.opacity = selected ? pulse : hovered ? 0.4 : 0.55
      }

      const sk = JSON.stringify(state.screen)
      if (sk !== screenKey) {
        screenKey = sk
        screen.draw(state.screen.kpis, state.screen.bars)
      }
    },
    dispose() {
      root.traverse((o) => {
        const me = o as THREE.Mesh
        me.geometry?.dispose()
        const list = Array.isArray(me.material) ? me.material : me.material ? [me.material] : []
        for (const mat of list) {
          ;(mat as THREE.MeshBasicMaterial).map?.dispose()
          mat.dispose()
        }
      })
      Object.values(m).forEach((mat) => mat.dispose())
    },
  }
}
