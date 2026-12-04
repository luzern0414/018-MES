import * as THREE from 'three'
import { cyl, holoOf, mesh, rbox, type Mats } from '../materials'

/*
 * 五轴龙门加工中心：按十一道装配工序逐件搭出。
 * 已完成工序的部件是实体，正在进行的工序用蓝色线框表示，之后的工序还没有部件。
 * 局部坐标：x 沿横梁，z 向前，y 向上，床身居中。
 */

export interface GantryRig {
  group: THREE.Group
  /** 当前所在工序 */
  step: number
  /** 工序 9、11 的部件是工具或工件，正在进行时仍是实体 */
  update(t: number, running: boolean): void
}

type PartBuilder = (m: Mats) => THREE.Group

function g(...children: THREE.Object3D[]) {
  const grp = new THREE.Group()
  grp.add(...children)
  return grp
}

const partBase: PartBuilder = (m) => {
  const grp = g(
    mesh(rbox(7.4, 0.9, 3.6, 0.08), m.bed, 0, 0.45, 0),
    mesh(rbox(5.2, 0.14, 2.4, 0.04), m.metal, 0, 0.97, 0.5),
  )
  // 工作台 T 形槽
  for (let i = -2; i <= 2; i++) {
    grp.add(mesh(new THREE.BoxGeometry(5.0, 0.02, 0.07), m.dark, 0, 1.05, 0.5 + i * 0.45, false))
  }
  // 两根立柱
  for (const sx of [-1, 1]) {
    grp.add(mesh(rbox(1.0, 3.4, 2.6, 0.1), m.cast, sx * 3.2, 2.6, 0))
    grp.add(mesh(rbox(1.1, 0.16, 2.7, 0.05), m.bed, sx * 3.2, 4.38, 0))
    // 立柱内侧的黑色风琴防护罩
    grp.add(mesh(rbox(0.42, 2.5, 1.9, 0.03), m.black, sx * 2.5, 2.7, 0.1, false))
    grp.add(mesh(new THREE.BoxGeometry(0.05, 2.4, 0.04), m.accent, sx * 3.2, 2.5, 1.32, false))
  }
  return grp
}

const partBeam: PartBuilder = (m) =>
  g(
    mesh(rbox(6.6, 0.95, 1.1, 0.06), m.cast, 0, 3.65, -0.45),
    mesh(new THREE.BoxGeometry(6.4, 0.07, 0.07), m.rail, 0, 3.9, 0.12, false),
    mesh(new THREE.BoxGeometry(6.4, 0.07, 0.07), m.rail, 0, 3.4, 0.12, false),
  )

const partSaddle: PartBuilder = (m) => g(mesh(rbox(1.5, 1.25, 0.8, 0.07), m.shellShade, 0, 3.65, 0.5), mesh(rbox(1.2, 0.12, 0.6, 0.03), m.accent, 0, 4.32, 0.5))

const partRam: PartBuilder = (m) => {
  const spindle = mesh(cyl(0.3, 0.3, 0.42), m.metalDark, 0, 2.4, 0.55)
  const tool = mesh(cyl(0.13, 0.04, 0.5, 20), m.dark, 0, 1.96, 0.55)
  return g(mesh(rbox(0.72, 2.2, 0.72, 0.06), m.shell, 0, 3.7, 0.55), spindle, tool)
}

const partTable: PartBuilder = (m) => {
  const grp = g(mesh(cyl(1.05, 1.05, 0.28, 40), m.shellShade, 0, 1.18, 0.5))
  for (const sx of [-1, 1]) grp.add(mesh(rbox(0.22, 1.0, 0.9, 0.05), m.shell, sx * 0.95, 1.7, 0.5))
  const disc = mesh(cyl(0.8, 0.8, 0.16, 40), m.metal, 0, 1.62, 0.5)
  disc.name = 'table-disc'
  const cradle = new THREE.Group()
  cradle.name = 'table-cradle'
  cradle.position.set(0, 1.62, 0.5)
  disc.position.set(0, 0, 0)
  cradle.add(disc)
  cradle.rotation.x = 0.35
  grp.add(cradle)
  return grp
}

const partMagazine: PartBuilder = (m) => {
  const wheel = new THREE.Group()
  wheel.name = 'magazine'
  wheel.position.set(-4.15, 3.1, 0.3)
  const disc = mesh(cyl(1.1, 1.1, 0.3, 40), m.shell, 0, 0, 0)
  disc.rotation.z = Math.PI / 2
  wheel.add(disc)
  const pegs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), m.dark, 16)
  pegs.castShadow = true
  const dummy = new THREE.Object3D()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    dummy.position.set(0, Math.cos(a) * 1.28, Math.sin(a) * 1.28)
    dummy.rotation.set(a, 0, 0)
    dummy.updateMatrix()
    pegs.setMatrixAt(i, dummy.matrix)
  }
  wheel.add(pegs)
  return g(wheel, mesh(rbox(0.6, 0.5, 0.5, 0.05), m.bed, -3.9, 3.1, 0.3))
}

const partAux: PartBuilder = (m) => {
  const pipe = (pts: number[][], mat: THREE.Material, r = 0.06) =>
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.1), 40, r, 8), mat, 0, 0, 0, false)
  return g(
    mesh(rbox(1.4, 1.0, 0.9, 0.06), m.shell, 4.9, 0.5, -0.9),
    mesh(cyl(0.38, 0.38, 0.9), m.shellShade, 4.7, 0.45, 0.7),
    pipe([[4.3, 0.9, -0.9], [3.9, 1.0, -0.8], [3.75, 1.1, -0.2], [3.7, 1.2, 0.4]], m.accentDeep),
    pipe([[4.4, 0.9, 0.7], [4.0, 0.9, 0.9], [3.74, 1.0, 0.9]], m.metalDark, 0.05),
  )
}

const partElectric: PartBuilder = (m) => {
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), m.lampOk)
  led.position.set(-4.9, 1.9, -0.84)
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-4.9, 2.3, -1.2), new THREE.Vector3(-4.4, 3.2, -1.2), new THREE.Vector3(-3.7, 4.0, -1.0)]), 30, 0.05, 8), m.dark)
  return g(
    mesh(rbox(1.0, 2.3, 0.7, 0.04), m.shell, -4.9, 1.15, -1.2),
    mesh(rbox(0.8, 2.3, 0.7, 0.04), m.shellShade, -5.95, 1.15, -1.2),
    mesh(new THREE.BoxGeometry(0.02, 2.0, 0.02), m.dark, -4.9, 1.15, -0.84, false),
    led,
    cable,
  )
}

/** 工序九：激光干涉仪三脚架与光路，工具实体显示 */
const partCalibration: PartBuilder = (m) => {
  const legs = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2
    const leg = mesh(cyl(0.025, 0.025, 1.3, 8), m.metalDark, -5.0 + Math.cos(a) * 0.28, 0.65, 2.5 + Math.sin(a) * 0.28, false)
    leg.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18)
    return leg
  })
  const beam = new THREE.Mesh(cyl(0.018, 0.018, 8.6, 8), m.laser)
  beam.rotation.z = Math.PI / 2
  beam.position.set(-0.55, 1.35, 2.5)
  return g(
    ...legs,
    mesh(rbox(0.5, 0.28, 0.3, 0.04), m.shell, -5.0, 1.45, 2.5),
    beam,
    mesh(rbox(0.16, 0.2, 0.16, 0.02), m.metal, 3.8, 1.35, 2.5),
  )
}

/** 工序十：防护外罩，半透明板加边线 */
const partEnclosure: PartBuilder = (m) => {
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const p = mesh(new THREE.BoxGeometry(w, h, d), m.glass, x, y, z, false)
    p.add(new THREE.LineSegments(new THREE.EdgesGeometry(p.geometry), new THREE.LineBasicMaterial({ color: 0x9fb0c3 })))
    return p
  }
  return g(
    panel(8.0, 4.4, 0.08, 0, 2.3, -1.95),
    panel(0.08, 4.4, 4.0, -4.0, 2.3, 0),
    panel(0.08, 4.4, 4.0, 4.0, 2.3, 0),
    panel(3.9, 3.2, 0.08, -2.0, 1.9, 1.95),
    panel(3.9, 3.2, 0.08, 2.0, 1.9, 1.95),
    panel(8.0, 0.08, 4.0, 0, 4.5, 0),
  )
}

/** 工序十一：试切工件 */
const partWorkpiece: PartBuilder = (m) => g(mesh(rbox(1.3, 0.7, 0.9, 0.04), m.metal, 0, 2.02, 0.5), mesh(rbox(0.5, 0.3, 0.5, 0.03), m.accent, 0, 2.5, 0.5))

const PARTS: Array<{ step: number; build: PartBuilder; solidWhenCurrent?: boolean; hideAfter?: number; carriage?: boolean }> = [
  { step: 1, build: partBase },
  { step: 2, build: partBeam },
  { step: 3, build: partSaddle, carriage: true },
  { step: 4, build: partRam, carriage: true },
  { step: 5, build: partTable },
  { step: 6, build: partMagazine },
  { step: 7, build: partAux },
  { step: 8, build: partElectric },
  { step: 9, build: partCalibration, solidWhenCurrent: true, hideAfter: 9 },
  { step: 10, build: partEnclosure },
  { step: 11, build: partWorkpiece, solidWhenCurrent: true, hideAfter: 11 },
]

export function buildGantry(step: number, m: Mats): GantryRig {
  const group = new THREE.Group()
  const carriage = new THREE.Group()
  carriage.name = 'carriage'
  group.add(carriage)

  for (const part of PARTS) {
    if (part.step > step) continue
    if (part.hideAfter !== undefined && step > part.hideAfter) continue
    const current = part.step === step
    const solid = !current || part.solidWhenCurrent
    const obj = solid ? part.build(m) : holoOf(part.build(m), m)
    ;(part.carriage ? carriage : group).add(obj)
  }

  const find = <T extends THREE.Object3D>(name: string) => group.getObjectByName(name) as T | undefined
  const cradle = find('table-cradle')
  const magazine = find('magazine')
  const hasSaddle = step > 3

  return {
    group,
    step,
    update(t, running) {
      if (!running) return
      if (hasSaddle) carriage.position.x = Math.sin(t * 0.45) * 2.1
      if (cradle) {
        cradle.rotation.y = t * 0.7
        cradle.rotation.x = 0.35 + Math.sin(t * 0.35) * 0.2
      }
      if (magazine) magazine.rotation.x = t * 0.25
    },
  }
}
