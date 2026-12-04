import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createTwin, type StationDef, type TwinWorld, type WorldState } from './twin'

export interface FreeRect {
  x: number
  y: number
  w: number
  h: number
}

export interface ScreenPoint {
  x: number
  y: number
  visible: boolean
}

const AZIMUTH = THREE.MathUtils.degToRad(34)
const POLAR = THREE.MathUtils.degToRad(57)
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)

interface Fly {
  from: { target: THREE.Vector3; radius: number; theta: number; phi: number }
  to: { target: THREE.Vector3; radius: number; theta: number; phi: number }
  start: number
  duration: number
}

export class TwinEngine {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(26, 1, 1, 500)
  readonly controls: OrbitControls
  readonly world: TwinWorld

  /** 面板卡片在画布坐标里的矩形，标注被它们遮住时淡出 */
  get panelRects() {
    return this.obstacles
  }

  /** 标注允许升到的最高位置（像素），避开顶栏 */
  labelTop = 92
  /** 标注卡片的预估尺寸，取景时给它们留位置 */
  labelBox = { w: 144, h: 68, gap: 34 }
  onSelect: (id: string) => void = () => {}
  onHover: (id: string | null) => void = () => {}

  private state: WorldState
  private size = { w: 1, h: 1 }
  private obstacles: FreeRect[] = []
  private fitRadius = 80
  private userMoved = false
  private fly: Fly | null = null
  private raf = 0
  private frameCbs = new Set<() => void>()
  private raycaster = new THREE.Raycaster()
  private hoverId: string | null = null
  private pointerDown: { x: number; y: number; t: number } | null = null
  private pendingMove: PointerEvent | null = null
  private reduceMotion: boolean
  private t0 = performance.now()
  private disposed = false
  private tmp = new THREE.Vector3()
  private focusRadiusScale = 0.68

  constructor(private canvas: HTMLCanvasElement, state: WorldState, defs: StationDef[]) {
    this.state = state
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.02

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.55
    pmrem.dispose()

    const hemi = new THREE.HemisphereLight(0xffffff, 0xcfdcec, 0.8)
    const sun = new THREE.DirectionalLight(0xffffff, 2.3)
    sun.position.set(-22, 38, 26)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const sc = sun.shadow.camera
    sc.left = -36
    sc.right = 36
    sc.top = 28
    sc.bottom = -28
    sc.near = 5
    sc.far = 120
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.03
    this.scene.add(hemi, sun, sun.target)

    this.world = createTwin(defs)
    this.scene.add(this.world.root)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.enablePan = false
    this.controls.minPolarAngle = THREE.MathUtils.degToRad(22)
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(76)
    this.controls.minAzimuthAngle = THREE.MathUtils.degToRad(-60)
    this.controls.maxAzimuthAngle = THREE.MathUtils.degToRad(125)
    this.controls.zoomSpeed = 0.7
    this.controls.rotateSpeed = 0.6
    this.controls.addEventListener('start', () => {
      this.userMoved = true
      this.fly = null
    })

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerleave', this.onPointerLeave)
    canvas.addEventListener('keydown', this.onKey)
    canvas.addEventListener('webglcontextlost', this.onContextLost)

    this.placeCamera(this.fitRadius, AZIMUTH, POLAR, this.centerTarget())
    this.raf = requestAnimationFrame(this.loop)
  }

  /* ---------- 对外接口 ---------- */

  setState(patch: Partial<WorldState>) {
    Object.assign(this.state, patch)
  }

  onFrame(cb: () => void) {
    this.frameCbs.add(cb)
    return () => this.frameCbs.delete(cb)
  }

  resize(w: number, h: number, obstacles: FreeRect[]) {
    this.size = { w: Math.max(1, w), h: Math.max(1, h) }
    this.obstacles = obstacles
    this.renderer.setSize(this.size.w, this.size.h, false)
    this.camera.aspect = this.size.w / this.size.h
    this.refit(!this.userMoved)
  }

  project(world: THREE.Vector3, out: ScreenPoint) {
    this.tmp.copy(world).project(this.camera)
    out.x = (this.tmp.x * 0.5 + 0.5) * this.size.w
    out.y = (1 - (this.tmp.y * 0.5 + 0.5)) * this.size.h
    out.visible = this.tmp.z < 1 && this.tmp.z > -1
    return out
  }

  resetView() {
    this.userMoved = false
    this.flyTo(this.centerTarget(), this.fitRadius, AZIMUTH, POLAR)
  }

  focusStation(id: string) {
    const st = this.world.stations[id]
    if (!st) return
    const target = new THREE.Vector3(st.group.position.x, 1.8, st.group.position.z)
    this.userMoved = true
    // 保持当前方位角，俯角略抬高便于看清机床
    const cur = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target))
    this.flyTo(target, this.fitRadius * this.focusRadiusScale, cur.theta, THREE.MathUtils.clamp(cur.phi, THREE.MathUtils.degToRad(40), THREE.MathUtils.degToRad(62)))
  }

  orbitBy(dTheta: number, dPhi: number) {
    this.userMoved = true
    const off = this.camera.position.clone().sub(this.controls.target)
    const sph = new THREE.Spherical().setFromVector3(off)
    sph.theta = THREE.MathUtils.clamp(sph.theta + dTheta, this.controls.minAzimuthAngle, this.controls.maxAzimuthAngle)
    sph.phi = THREE.MathUtils.clamp(sph.phi + dPhi, this.controls.minPolarAngle, this.controls.maxPolarAngle)
    this.camera.position.copy(this.controls.target).add(off.setFromSpherical(sph))
    this.camera.lookAt(this.controls.target)
  }

  zoomBy(factor: number) {
    this.userMoved = true
    const off = this.camera.position.clone().sub(this.controls.target)
    const r = THREE.MathUtils.clamp(off.length() * factor, this.controls.minDistance, this.controls.maxDistance)
    off.setLength(r)
    this.camera.position.copy(this.controls.target).add(off)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    const c = this.canvas
    c.removeEventListener('pointerdown', this.onPointerDown)
    c.removeEventListener('pointerup', this.onPointerUp)
    c.removeEventListener('pointermove', this.onPointerMove)
    c.removeEventListener('pointerleave', this.onPointerLeave)
    c.removeEventListener('keydown', this.onKey)
    c.removeEventListener('webglcontextlost', this.onContextLost)
    this.controls.dispose()
    this.world.dispose()
    this.scene.environment?.dispose()
    this.renderer.dispose()
    this.frameCbs.clear()
  }

  /* ---------- 取景 ---------- */

  private centerTarget() {
    return new THREE.Vector3(1.2, 0.6, 0.4)
  }

  private placeCamera(radius: number, theta: number, phi: number, target: THREE.Vector3) {
    const off = new THREE.Vector3().setFromSphericalCoords(radius, phi, theta)
    this.controls.target.copy(target)
    this.camera.position.copy(target).add(off)
    this.camera.lookAt(target)
    this.controls.minDistance = radius * 0.3
    this.controls.maxDistance = radius * 1.25
  }

  /**
   * 取景：在固定视角下找一个最小的取景半径加画面平移，使场景轮廓和工位标注
   * 都落在画面内，并且不被侧栏、底部图表和顶部栏的卡片遮住。
   * 场景是斜放的平行四边形，四角本来是空的，可以和卡片重叠。
   */
  private refit(applyRadius: boolean) {
    const { w, h } = this.size
    const b = this.world.bounds
    const pts: THREE.Vector3[] = []
    // 地面板顶面与底面的边缘
    const rim = (y: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const k = i / n
        pts.push(new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * k, y, b.min.z), new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * k, y, b.max.z))
        pts.push(new THREE.Vector3(b.min.x, y, b.min.z + (b.max.z - b.min.z) * k), new THREE.Vector3(b.max.x, y, b.min.z + (b.max.z - b.min.z) * k))
      }
    }
    rim(0, 12)
    for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x, b.min.y, z))
    // 机床顶部与货架顶部
    for (const st of Object.values(this.world.stations)) {
      for (const dx of [-5, 5]) for (const dz of [-3, 3]) pts.push(new THREE.Vector3(st.group.position.x + dx, 4.6, st.group.position.z + dz))
    }
    for (const x of [17.8, 23.2]) for (const z of [-10, 10]) pts.push(new THREE.Vector3(x, 3.7, z))
    for (const x of [-11, 0]) pts.push(new THREE.Vector3(x, 5.4, -13.4))

    const anchors = Object.values(this.world.stations).map((s) => s.anchor)

    const probe = this.camera.clone()
    probe.aspect = w / h
    probe.clearViewOffset()
    const target = this.centerTarget()

    const project = (r: number) => {
      probe.position.copy(target).add(new THREE.Vector3().setFromSphericalCoords(r, POLAR, AZIMUTH))
      probe.lookAt(target)
      probe.updateProjectionMatrix()
      probe.updateMatrixWorld(true)
      const toPx = (v: THREE.Vector3): [number, number] => {
        const p = v.clone().project(probe)
        return [(p.x * 0.5 + 0.5) * w, (1 - (p.y * 0.5 + 0.5)) * h]
      }
      return { content: pts.map(toPx), anchors: anchors.map(toPx) }
    }

    const PAD = 10
    const LABEL = this.labelBox
    const obs = this.obstacles.map((o) => ({ x: o.x - 6, y: o.y - 6, w: o.w + 12, h: o.h + 12 }))

    const hullOf = (pp: Array<[number, number]>) => convexHull(pp)

    let best: { r: number; dx: number; dy: number } | null = null
    const stepX = Math.max(12, Math.round(w / 90))
    const stepY = Math.max(12, Math.round(h / 60))
    for (let r = 26; r < 340 && !best; r *= 1.025) {
      const { content, anchors: ap } = project(r)
      const hull = hullOf(content)
      let bestScore = Infinity
      for (let dx = -w * 0.4; dx <= w * 0.4; dx += stepX) {
        for (let dy = -h * 0.35; dy <= h * 0.35; dy += stepY) {
          // 轮廓必须在画面内
          if (!hull.every(([x, y]) => x + dx >= PAD && x + dx <= w - PAD && y + dy >= PAD && y + dy <= h - PAD)) continue
          // 标注框必须在画面内，且不被卡片遮住
          const labels = ap.map(([ax, ay]) => ({ x: ax + dx - LABEL.w / 2, y: ay + dy - LABEL.gap - LABEL.h, w: LABEL.w, h: LABEL.h }))
          if (labels.some((l) => l.x < PAD || l.y < PAD || l.x + l.w > w - PAD)) continue
          if (labels.some((l) => obs.some((o) => rectsOverlap(l, o)))) continue
          // 轮廓不能压到卡片
          const moved = hull.map(([x, y]) => [x + dx, y + dy] as [number, number])
          if (obs.some((o) => polyHitsRect(moved, o))) continue
          // 同样大小下，取离画面可用区中心最近的平移
          const score = Math.abs(dx) * 0.6 + Math.abs(dy)
          if (score < bestScore) {
            bestScore = score
            best = { r, dx, dy }
          }
        }
      }
    }

    if (!best) {
      // 窗口太小找不到不遮挡的位置：退回居中取景
      best = { r: 140, dx: 0, dy: 0 }
    }
    this.fitRadius = best.r
    this.camera.setViewOffset(w, h, -best.dx, -best.dy, w, h)

    if (applyRadius) {
      this.fly = null
      this.placeCamera(this.fitRadius, AZIMUTH, POLAR, target)
    } else {
      this.controls.minDistance = this.fitRadius * 0.3
      this.controls.maxDistance = this.fitRadius * 1.25
    }
  }

  private flyTo(target: THREE.Vector3, radius: number, theta: number, phi: number) {
    const cur = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target))
    this.controls.minDistance = Math.min(this.controls.minDistance, radius * 0.9)
    this.controls.maxDistance = Math.max(this.controls.maxDistance, radius * 1.1)
    const to = { target: target.clone(), radius, theta, phi }
    if (this.reduceMotion) {
      this.placeCamera(radius, theta, phi, target)
      this.controls.minDistance = this.fitRadius * 0.3
      this.controls.maxDistance = this.fitRadius * 1.25
      return
    }
    this.fly = {
      from: { target: this.controls.target.clone(), radius: cur.radius, theta: cur.theta, phi: cur.phi },
      to,
      start: performance.now(),
      duration: 900,
    }
  }

  /* ---------- 循环 ---------- */

  private loop = (now: number) => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    if (document.hidden) return

    if (this.fly) {
      const k = Math.min(1, (now - this.fly.start) / this.fly.duration)
      const e = ease(k)
      const { from, to } = this.fly
      const target = from.target.clone().lerp(to.target, e)
      const radius = THREE.MathUtils.lerp(from.radius, to.radius, e)
      const theta = THREE.MathUtils.lerp(from.theta, to.theta, e)
      const phi = THREE.MathUtils.lerp(from.phi, to.phi, e)
      this.controls.target.copy(target)
      this.camera.position.copy(target).add(new THREE.Vector3().setFromSphericalCoords(radius, phi, theta))
      this.camera.lookAt(target)
      if (k >= 1) {
        this.fly = null
        this.controls.minDistance = this.fitRadius * 0.3
        this.controls.maxDistance = this.fitRadius * 1.25
      }
    }

    if (this.pendingMove) {
      this.hoverPick(this.pendingMove)
      this.pendingMove = null
    }

    this.controls.update()
    const t = (now - this.t0) / 1000
    this.world.update(t, this.state)
    this.renderer.render(this.scene, this.camera)
    this.frameCbs.forEach((cb) => cb())
  }

  /* ---------- 拾取 ---------- */

  private pick(ev: PointerEvent): string | null {
    const rect = this.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const hit = this.raycaster.intersectObjects(this.world.hitMeshes, false)[0]
    return hit ? (hit.object.userData.stationId as string) : null
  }

  private hoverPick(ev: PointerEvent) {
    const id = this.pick(ev)
    if (id !== this.hoverId) {
      this.hoverId = id
      this.canvas.style.cursor = id ? 'pointer' : 'grab'
      this.onHover(id)
    }
  }

  private onPointerDown = (ev: PointerEvent) => {
    this.pointerDown = { x: ev.clientX, y: ev.clientY, t: performance.now() }
  }

  private onPointerUp = (ev: PointerEvent) => {
    const d = this.pointerDown
    this.pointerDown = null
    if (!d) return
    const moved = Math.hypot(ev.clientX - d.x, ev.clientY - d.y)
    if (moved < 5 && performance.now() - d.t < 500) {
      const id = this.pick(ev)
      if (id) this.onSelect(id)
    }
  }

  private onPointerMove = (ev: PointerEvent) => {
    if (ev.buttons) return
    this.pendingMove = ev
  }

  private onPointerLeave = () => {
    this.pendingMove = null
    if (this.hoverId) {
      this.hoverId = null
      this.onHover(null)
    }
  }

  /** 显卡驱动重置时阻止默认行为，让浏览器有机会恢复上下文 */
  private onContextLost = (ev: Event) => ev.preventDefault()

  /** 键盘：方向键转动视角，加减号缩放，Home 回到总览 */
  private onKey = (ev: KeyboardEvent) => {
    const step = THREE.MathUtils.degToRad(6)
    switch (ev.key) {
      case 'ArrowLeft':
        this.orbitBy(-step, 0)
        break
      case 'ArrowRight':
        this.orbitBy(step, 0)
        break
      case 'ArrowUp':
        this.orbitBy(0, -step)
        break
      case 'ArrowDown':
        this.orbitBy(0, step)
        break
      case '+':
      case '=':
        this.zoomBy(0.88)
        break
      case '-':
        this.zoomBy(1.14)
        break
      case '0':
      case 'Home':
        this.resetView()
        break
      default:
        return
    }
    ev.preventDefault()
  }
}

/* ---------- 取景用的二维几何 ---------- */

function rectsOverlap(a: FreeRect, b: FreeRect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

/** 凸包，单调链算法 */
function convexHull(points: Array<[number, number]>): Array<[number, number]> {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: Array<[number, number]> = []
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop()
    lower.push(q)
  }
  const upper: Array<[number, number]> = []
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop()
    upper.push(q)
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}

/** 凸多边形与矩形是否相交：分离轴检验，轴取矩形的两条边和多边形每条边的法线 */
function polyHitsRect(poly: Array<[number, number]>, r: FreeRect) {
  const rect: Array<[number, number]> = [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x + r.w, r.y + r.h],
    [r.x, r.y + r.h],
  ]
  const axes: Array<[number, number]> = [
    [1, 0],
    [0, 1],
  ]
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    axes.push([-(b[1] - a[1]), b[0] - a[0]])
  }
  for (const [ax, ay] of axes) {
    let pMin = Infinity
    let pMax = -Infinity
    for (const [x, y] of poly) {
      const d = x * ax + y * ay
      pMin = Math.min(pMin, d)
      pMax = Math.max(pMax, d)
    }
    let rMin = Infinity
    let rMax = -Infinity
    for (const [x, y] of rect) {
      const d = x * ax + y * ay
      rMin = Math.min(rMin, d)
      rMax = Math.max(rMax, d)
    }
    if (pMax < rMin || rMax < pMin) return false
  }
  return true
}
