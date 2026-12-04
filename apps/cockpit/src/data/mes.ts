/*
 * MES 数据层：集合、样例记录与业务规则。
 * 规则函数移植自 MES 前端设计阶段已批准的原型（会话 039 的 data.js），只读不写：
 * 驾驶舱只负责呈现，业务规则全在这里的纯函数里。
 * 样例按需求说明书与业务逻辑确认表组织：一机一单，整机编号为型号代码、年份、四位流水号，
 * 人员只写角色加虚拟工号，关键件按单件追溯。
 */

export type WoStatus = '草稿' | '待开工' | '进行中' | '待检验' | '已完成'
export type OpStatus = '未开始' | '进行中' | '已暂停' | '已完成'
export type ExStatus = '待处理' | '处理中' | '待复核' | '已关闭'
export type WsStatus = '空闲' | '运行' | '维护' | '故障'
export type ExKind = '设备' | '缺料' | '质量'
export type InspState = '待检' | '检验中' | '合格' | '不合格'

export interface Step {
  no: number
  name: string
  note: string
  requiredInspection: boolean
}
export interface Station {
  id: string
  name: string
  team: string
  status: WsStatus
  /** 场景平面坐标，米；只用于三维布局，不属于业务数据 */
  pos: [number, number]
}
export interface Team {
  id: string
  name: string
}
export interface Material {
  id: string
  name: string
  unit: string
  keyPart: boolean
  stock: number
}
export interface InspItem {
  id: string
  name: string
  unit: string
  lower: number
  upper: number
  required: boolean
}
export interface Template {
  id: string
  name: string
  version: number
  items: InspItem[]
}
export interface Route {
  id: string
  name: string
  version: number
  steps: Step[]
}
export interface WorkOrder {
  id: string
  machineNo: string
  productId: string
  qty: number
  planStart: string
  planEnd: string
  priority: '高' | '中' | '低'
  status: WoStatus
  assignments: Record<string, string>
  snapshot: { routeVersion: number; templateVersion: number; route: Route; template: Template } | null
  createdAt: string
  completedAt?: string
}
export interface Operation {
  id: string
  workOrderId: string
  stepNo: number
  name: string
  status: OpStatus
  workstationId: string | null
  plannedQty: number
  reportedQty: number
  pauseReason: string
  startedAt: string
}
export interface Issue {
  id: string
  workOrderId: string
  materialId: string
  qty: number
  machineNo: string
  at: string
  by: string
}
export interface Reading {
  itemId: string
  name: string
  unit: string
  lower: number
  upper: number
  value: number
  result: '合格' | '不合格'
}
export interface Inspection {
  id: string
  workOrderId: string
  operationId: string
  stepNo: number
  machineNo: string
  parentId: string
  result: '合格' | '不合格'
  at: string
  byRole: string
  readings: Reading[]
}
export interface ExceptionRec {
  id: string
  kind: ExKind
  workOrderId: string
  workstationId: string
  description: string
  impact: string
  blocking: boolean
  handler: string
  status: ExStatus
  measure: string
  conclusion: string
  createdAt: string
  history: Array<{ status: ExStatus; byRole: string; at: string; note: string }>
}
export interface EventRec {
  id: string
  at: string
  actor: string
  machineNo: string
  objectType: string
  objectId: string
  action: string
  detail: string
}
export interface Product {
  id: string
  name: string
  model: string
  routeId: string
  templateId: string
  version: number
}
export interface ReportRec {
  id: string
  requestId: string
  operationId: string
  qty: number
  at: string
  byRole: string
}
export interface BomLine {
  materialId: string
  qty: number
}

export interface MesState {
  products: Product[]
  reports: ReportRec[]
  routes: Route[]
  templates: Template[]
  materials: Material[]
  boms: Array<{ productId: string; lines: BomLine[] }>
  workstations: Station[]
  teams: Team[]
  workOrders: WorkOrder[]
  operations: Operation[]
  issues: Issue[]
  inspections: Inspection[]
  exceptions: ExceptionRec[]
  events: EventRec[]
}

/* ---------- 样例 ---------- */

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
const at = (md: string, hm: string) => `2026-${md} ${hm}`

export function seedState(): MesState {
  const steps: Step[] = [
    [1, '床身与立柱基准建立', '建立床身与立柱的装配基准，登记基准建立记录。', false],
    [2, '横梁装配', '横梁作为纵向母基准，保留资料原表述。', false],
    [3, '滑鞍装配', '横向装配，保留资料原表述。', false],
    [4, '垂向滑枕单元装配', '滑枕单元装配并登记完成情况。', false],
    [5, '五轴转台装配', '摆动与回转转台作为关键部件，登记身份与装配记录。', false],
    [6, '刀库装配', '圆盘、斗笠或链条刀库按型号选配，登记刀库形式。', false],
    [7, '辅助系统装配', '液压、润滑、冷却、气路分别列出并检查。', false],
    [8, '电气系统装配与接线', '登记接线完成与检查结果。', false],
    [9, '初调与精度调试', '初调、空跑、几何精度调试和激光干涉仪精度补偿。', true],
    [10, '防护钣金与外罩装配', '登记防护与外罩完成情况。', false],
    [11, '负载试切与稳定性验证', '登记验证结果和相关检验。', true],
  ].map(([no, name, note, inspect]) => ({ no: no as number, name: name as string, note: note as string, requiredInspection: inspect as boolean }))

  const teams: Team[] = [
    { id: 'T1', name: '总装一班' },
    { id: 'T2', name: '总装二班' },
    { id: 'T3', name: '调试班' },
    { id: 'T4', name: '电气班' },
    { id: 'T5', name: '钣金班' },
  ]
  // 三维布局坐标只为摆放场景，后排三个总装工位，前排电气、钣金、调试
  const workstations: Station[] = [
    { id: 'S1', name: '总装一区 一号位', team: 'T1', status: '空闲', pos: [-16, -7] },
    { id: 'S2', name: '总装一区 二号位', team: 'T1', status: '空闲', pos: [-5, -7] },
    { id: 'S3', name: '总装二区 一号位', team: 'T2', status: '空闲', pos: [6, -7] },
    { id: 'S5', name: '电气区 一号位', team: 'T4', status: '空闲', pos: [-16, 7] },
    { id: 'S6', name: '钣金区 一号位', team: 'T5', status: '空闲', pos: [-5, 7] },
    { id: 'S4', name: '调试区 一号位', team: 'T3', status: '空闲', pos: [6, 7] },
  ]
  const materials: Material[] = [
    { id: 'M1', name: '床身', unit: '件', keyPart: true, stock: 6 },
    { id: 'M2', name: '立柱', unit: '件', keyPart: true, stock: 6 },
    { id: 'M3', name: '横梁', unit: '件', keyPart: true, stock: 5 },
    { id: 'M4', name: '滑鞍', unit: '件', keyPart: true, stock: 5 },
    { id: 'M5', name: '垂向滑枕单元', unit: '套', keyPart: true, stock: 4 },
    { id: 'M6', name: '五轴转台', unit: '套', keyPart: true, stock: 3 },
    { id: 'M7', name: '刀库', unit: '套', keyPart: true, stock: 5 },
    { id: 'M8', name: '电气柜', unit: '台', keyPart: true, stock: 5 },
    { id: 'M9', name: '液压管路组', unit: '组', keyPart: false, stock: 20 },
    { id: 'M10', name: '润滑管路组', unit: '组', keyPart: false, stock: 20 },
    { id: 'M11', name: '冷却管路组', unit: '组', keyPart: false, stock: 20 },
    { id: 'M12', name: '外罩钣金套件', unit: '套', keyPart: false, stock: 8 },
  ]
  const route: Route = { id: 'R1', name: '五轴龙门装配路线', version: 1, steps }
  // 检验标准是演示标准，真实阈值以工艺资料为准
  const template: Template = {
    id: 'X1',
    name: '几何精度与定位精度检验',
    version: 1,
    items: [
      { id: 'I1', name: '定位精度', unit: '毫米', lower: -0.012, upper: 0.012, required: true },
      { id: 'I2', name: '重复定位精度', unit: '毫米', lower: 0, upper: 0.008, required: true },
      { id: 'I3', name: '主轴径向跳动', unit: '毫米', lower: 0, upper: 0.005, required: false },
    ],
  }
  const snap = () => ({ routeVersion: 1, templateVersion: 1, route: JSON.parse(JSON.stringify(route)) as Route, template: JSON.parse(JSON.stringify(template)) as Template })
  const assign: Record<string, string> = { 1: 'S1', 2: 'S1', 3: 'S1', 4: 'S2', 5: 'S2', 6: 'S3', 7: 'S3', 8: 'S5', 9: 'S4', 10: 'S6', 11: 'S4' }

  const wo = (id: string, n: number, status: WoStatus, planStart: string, planEnd: string, priority: WorkOrder['priority'], released: boolean, createdAt: string): WorkOrder => ({
    id,
    machineNo: `JM5-2026-${pad(n, 4)}`,
    productId: 'P1',
    qty: 1,
    planStart,
    planEnd,
    priority,
    status,
    assignments: released ? { ...assign } : {},
    snapshot: released ? snap() : null,
    createdAt,
  })
  const workOrders: WorkOrder[] = [
    wo('26110001', 1, '进行中', '2026-11-02', '2026-11-20', '高', true, at('11-01', '09:00')),
    wo('26110002', 2, '待开工', '2026-11-10', '2026-11-28', '中', true, at('11-03', '10:20')),
    wo('26110003', 3, '草稿', '2026-11-18', '2026-12-05', '中', false, at('11-05', '14:05')),
    wo('26110004', 4, '待检验', '2026-10-12', '2026-10-30', '高', true, at('10-10', '08:00')),
    { ...wo('26110005', 5, '已完成', '2026-09-15', '2026-10-02', '低', true, at('09-12', '08:00')), completedAt: at('10-01', '11:30') },
  ]

  /* 工序：按开工、完成时间顺序生成，前序完成后才开工 */
  const operations: Operation[] = []
  const events: EventRec[] = []
  const issues: Issue[] = []
  const inspections: Inspection[] = []
  const reports: ReportRec[] = []
  const actors = { 计划员: '计划员 P01', 生产主管: '生产主管 M01', 装配人员: '装配人员 A01', 物料人员: '物料人员 W01', 设备人员: '设备人员 E01', 质量人员: '质量人员 Q01', 异常处理人: '异常处理人 H01' }
  let ev = 0
  const addEvent = (when: string, actor: string, machineNo: string, objectType: string, objectId: string, action: string, detail = '') =>
    events.push({ id: `V${pad(++ev, 5)}`, at: when, actor, machineNo, objectType, objectId, action, detail })
  // 各道工序所需的关键件，与原型的开工物料规则一致
  const needOf: Record<number, string[]> = { 1: ['M1', 'M2'], 2: ['M3'], 3: ['M4'], 4: ['M5'], 5: ['M6'], 6: ['M7'], 8: ['M8'] }
  let issueSeq = 0

  const build = (w: WorkOrder, startDays: number[], done: number, running: number, base: { month: string }) => {
    addEvent(w.createdAt, actors.计划员, w.machineNo, '工单', w.id, '新增工单')
    if (w.snapshot) addEvent(at(w.createdAt.slice(5, 10), '15:00'), actors.计划员, w.machineNo, '工单', w.id, '下达工单', '固定资料版本 1')
    steps.forEach((s) => {
      const finished = s.no <= done
      const active = s.no === running
      const day = startDays[s.no - 1]
      const startAt = `2026-${base.month}-${pad(day)} 08:30`
      const doneAt = `2026-${base.month}-${pad(day + 1)} 16:30`
      operations.push({
        id: `${w.id}-${pad(s.no)}`,
        workOrderId: w.id,
        stepNo: s.no,
        name: s.name,
        status: finished ? '已完成' : active ? '进行中' : '未开始',
        workstationId: w.snapshot ? assign[s.no] : null,
        plannedQty: w.qty,
        reportedQty: finished ? w.qty : 0,
        pauseReason: '',
        startedAt: finished || active ? startAt : '',
      })
      if (finished || active) {
        for (const mid of needOf[s.no] ?? []) {
          issues.push({ id: `L${pad(++issueSeq, 4)}`, workOrderId: w.id, materialId: mid, qty: 1, machineNo: w.machineNo, at: `2026-${base.month}-${pad(day)} 08:10`, by: actors.物料人员 })
          addEvent(`2026-${base.month}-${pad(day)} 08:10`, actors.物料人员, w.machineNo, '物料', mid, '领料', `${materials.find((m) => m.id === mid)!.name} 1${materials.find((m) => m.id === mid)!.unit}`)
        }
        addEvent(startAt, actors.装配人员, w.machineNo, '工序', `${w.id}-${pad(s.no)}`, '开工', s.name)
      }
      if (finished) {
        addEvent(doneAt, actors.装配人员, w.machineNo, '工序', `${w.id}-${pad(s.no)}`, '报工', '本次 1，工序完成')
        reports.push({ id: `B${pad(reports.length + 1, 5)}`, requestId: `seed-${w.id}-${pad(s.no)}`, operationId: `${w.id}-${pad(s.no)}`, qty: w.qty, at: doneAt, byRole: '装配人员' })
      }
    })
  }
  // 工单一：前四道已完成，第五道正在装配
  build(workOrders[0], [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22], 4, 5, { month: '11' })
  // 工单二：已下达，还没有开工
  addEvent(at('11-03', '10:20'), actors.计划员, workOrders[1].machineNo, '工单', workOrders[1].id, '新增工单')
  addEvent(at('11-03', '15:00'), actors.计划员, workOrders[1].machineNo, '工单', workOrders[1].id, '下达工单', '固定资料版本 1')
  steps.forEach((s) =>
    operations.push({ id: `26110002-${pad(s.no)}`, workOrderId: '26110002', stepNo: s.no, name: s.name, status: '未开始', workstationId: assign[s.no], plannedQty: 1, reportedQty: 0, pauseReason: '', startedAt: '' }),
  )
  // 工单三：草稿，没有工序
  addEvent(workOrders[2].createdAt, actors.计划员, workOrders[2].machineNo, '工单', workOrders[2].id, '新增工单')
  // 工单四：十一道工序全部完成，等待整机检验
  build(workOrders[3], [12, 13, 15, 16, 18, 19, 21, 22, 24, 26, 28], 11, 0, { month: '10' })
  // 工单五：已完成，必检项合格
  build(workOrders[4], [15, 16, 17, 18, 19, 20, 21, 22, 24, 26, 28], 11, 0, { month: '09' })

  // 一次检验的读数必须落在上下限内才合格
  const reading = (it: InspItem, value: number): Reading => ({ itemId: it.id, name: it.name, unit: it.unit, lower: it.lower, upper: it.upper, value, result: value >= it.lower && value <= it.upper ? '合格' : '不合格' })
  const [i1, i2] = template.items
  ;[
    { id: 'Y0001', step: 9, when: at('09-25', '16:20'), v1: 0.006, v2: 0.004 },
    { id: 'Y0002', step: 11, when: at('09-30', '10:40'), v1: 0.005, v2: 0.003 },
  ].forEach((y) => {
    const r = [reading(i1, y.v1), reading(i2, y.v2)]
    inspections.push({ id: y.id, workOrderId: '26110005', operationId: `26110005-${pad(y.step)}`, stepNo: y.step, machineNo: workOrders[4].machineNo, parentId: '', result: r.every((x) => x.result === '合格') ? '合格' : '不合格', at: y.when, byRole: '质量人员', readings: r })
    addEvent(y.when, actors.质量人员, workOrders[4].machineNo, '检验', `26110005-${pad(y.step)}`, '检验', '合格')
  })
  addEvent(workOrders[4].completedAt!, actors.生产主管, workOrders[4].machineNo, '工单', '26110005', '确认完工')

  const exceptions: ExceptionRec[] = [
    {
      id: 'E0001',
      kind: '设备',
      workOrderId: '26110001',
      workstationId: 'S2',
      description: '二号位吊装设备异响',
      impact: '影响第五道工序开工前检查',
      blocking: false,
      handler: '设备人员',
      status: '处理中',
      measure: '',
      conclusion: '',
      createdAt: at('11-08', '09:40'),
      history: [
        { status: '待处理', byRole: '装配人员', at: at('11-08', '09:40'), note: '登记' },
        { status: '处理中', byRole: '设备人员', at: at('11-08', '10:05'), note: '开始排查' },
      ],
    },
  ]
  addEvent(at('11-08', '09:40'), actors.装配人员, workOrders[0].machineNo, '异常', 'E0001', '登记异常', '设备')
  addEvent(at('11-08', '10:05'), actors.设备人员, workOrders[0].machineNo, '异常', 'E0001', '开始处理', '开始排查')

  events.sort((a, b) => (a.at < b.at ? 1 : -1))
  return {
    products: [{ id: 'P1', name: '五轴龙门加工中心', model: '五轴龙门机型', routeId: 'R1', templateId: 'X1', version: 1 }],
    reports,
    routes: [route],
    templates: [template],
    materials,
    boms: [{ productId: 'P1', lines: materials.map((m) => ({ materialId: m.id, qty: 1 })) }],
    workstations,
    teams,
    workOrders,
    operations,
    issues,
    inspections,
    exceptions,
    events,
  }
}

/* ---------- 读取浏览器里已保存的样例 ---------- */

const PREFIX = 'mes.v1.'
const SCHEMA = 3
const COLLECTIONS = ['products', 'reports', 'routes', 'templates', 'materials', 'boms', 'workstations', 'teams', 'workOrders', 'operations', 'issues', 'inspections', 'exceptions', 'events'] as const

/**
 * 与原型共用同一套本地保存：同源且结构版本一致时读取已保存的记录，否则用初始样例。
 * 三维布局坐标不属于业务数据，始终取自样例工位的同名工位。
 */
export function loadState(): MesState {
  const fresh = seedState()
  try {
    const meta = JSON.parse(localStorage.getItem(PREFIX + 'meta') ?? 'null')
    if (!meta || meta.schema !== SCHEMA) return fresh
    const data: Record<string, unknown> = {}
    for (const name of COLLECTIONS) {
      const v = JSON.parse(localStorage.getItem(PREFIX + name) ?? 'null')
      if (!Array.isArray(v)) return fresh
      data[name] = v
    }
    const saved = data as unknown as MesState
    const pos = new Map(fresh.workstations.map((s) => [s.id, s.pos]))
    saved.workstations = saved.workstations.map((s) => ({ ...s, pos: pos.get(s.id) ?? [0, 0] }))
    return saved
  } catch {
    return fresh
  }
}

export const STORAGE_PREFIX = PREFIX

/* ---------- 业务规则：纯函数，传入当前记录 ---------- */

export interface Condition {
  name: string
  ok: boolean
  reason: string
}
export interface ShortageRow {
  materialId: string
  name: string
  unit: string
  keyPart: boolean
  need: number
  got: number
  remain: number
  available: number
  gap: number
}

const dayNum = (d: string) => Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000)

export function createRules(state: MesState) {
  const workOrder = (id: string) => state.workOrders.find((w) => w.id === id)
  const station = (id: string | null | undefined) => state.workstations.find((s) => s.id === id)
  const opsOf = (wid: string) => state.operations.filter((o) => o.workOrderId === wid).sort((a, b) => a.stepNo - b.stepNo)
  const teamName = (id: string) => state.teams.find((t) => t.id === id)?.name ?? '—'
  const openEx = () => state.exceptions.filter((e) => e.status !== '已关闭')

  const blockingFor = (workOrderId: string, workstationId: string | null) =>
    openEx().filter((e) => e.blocking && (e.workOrderId === workOrderId || (workstationId && e.workstationId === workstationId)))

  /** 物料缺口：缺口按需求、已领和可领数量计算 */
  const shortage = (workOrderId: string): ShortageRow[] => {
    const w = workOrder(workOrderId)
    const bom = w && state.boms.find((b) => b.productId === w.productId)
    if (!w || !bom) return []
    return bom.lines.map((l) => {
      const m = state.materials.find((x) => x.id === l.materialId)!
      const need = l.qty * w.qty
      const got = state.issues.filter((i) => i.workOrderId === workOrderId && i.materialId === l.materialId).reduce((s, i) => s + i.qty, 0)
      const remain = Math.max(0, need - got)
      return { materialId: m.id, name: m.name, unit: m.unit, keyPart: m.keyPart, need, got, remain, available: m.stock, gap: Math.max(0, remain - m.stock) }
    })
  }

  /** 开工五条件：工单已下达、物料满足、前序完成、工位可用、无阻断异常；缺项逐条说明原因 */
  const startConditions = (opId: string): Condition[] => {
    const op = state.operations.find((o) => o.id === opId)!
    const w = workOrder(op.workOrderId)!
    const needIds = ({ 1: ['M1', 'M2'], 2: ['M3'], 3: ['M4'], 4: ['M5'], 5: ['M6'], 6: ['M7'], 8: ['M8'] } as Record<number, string[]>)[op.stepNo] ?? []
    const short = shortage(w.id).filter((s) => needIds.includes(s.materialId) && s.got < s.need)
    const prev = state.operations.find((o) => o.workOrderId === op.workOrderId && o.stepNo === op.stepNo - 1)
    const ws = station(op.workstationId)
    const wsBlock = !!ws && (ws.status === '维护' || ws.status === '故障' || openEx().some((e) => e.blocking && e.workstationId === ws.id))
    const block = blockingFor(w.id, null)
    return [
      { name: '工单已下达', ok: ['待开工', '进行中'].includes(w.status), reason: `工单还是${w.status}，需要先下达` },
      { name: '物料满足', ok: !short.length, reason: short.length ? `缺少${short.map((s) => s.name).join('、')}，需要先领料` : '' },
      { name: '前序完成', ok: !prev || prev.status === '已完成', reason: prev && prev.status !== '已完成' ? `第${prev.stepNo}道工序${prev.status}` : '' },
      { name: '工位可用', ok: !!ws && !wsBlock, reason: !ws ? '没有分配工位' : wsBlock ? `${ws.name}不可用` : '' },
      { name: '无阻断异常', ok: !block.length, reason: block.length ? `有未关闭的阻断异常 ${block.map((b) => b.id).join('、')}` : '' },
    ]
  }

  /** 完工缺项：全部必需工序完成、必检项合格、阻断异常关闭 */
  const completionGaps = (wid: string): string[] => {
    const w = workOrder(wid)!
    const gaps: string[] = []
    opsOf(wid).filter((o) => o.status !== '已完成').forEach((o) => gaps.push(`第${o.stepNo}道工序${o.name}未完成`))
    ;(w.snapshot?.route.steps ?? []).filter((s) => s.requiredInspection).forEach((s) => {
      if (!state.inspections.some((i) => i.workOrderId === wid && i.stepNo === s.no && i.result === '合格')) gaps.push(`第${s.no}道工序缺少合格的检验`)
    })
    blockingFor(wid, null).forEach((e) => gaps.push(`阻断异常 ${e.id} 未关闭`))
    return gaps
  }

  /** 工位状态：维护或故障取登记值；设备类阻断异常视为故障；有进行中的工序为运行，否则空闲 */
  const stationStatus = (s: Station): WsStatus => {
    if (s.status === '维护' || s.status === '故障') return s.status
    if (openEx().some((e) => e.workstationId === s.id && e.kind === '设备' && e.blocking)) return '故障'
    return state.operations.some((o) => o.workstationId === s.id && o.status === '进行中') ? '运行' : '空闲'
  }

  const overview = () => {
    const count = (st: WoStatus) => state.workOrders.filter((w) => w.status === st).length
    return { inProgress: count('进行中'), waiting: count('待开工'), toInspect: count('待检验'), openExceptions: openEx().length, total: state.workOrders.length }
  }

  /** 进度按必需工序完成数与总数计算，显示分子和分母；没有工序时没有分母 */
  const progress = (w: WorkOrder) => {
    const ops = opsOf(w.id)
    return { done: ops.filter((o) => o.status === '已完成').length, total: ops.length }
  }

  /** 延期：未完成的工单计划结束日已过；待开工的工单计划开始日已过则为未按期开工 */
  const delay = (w: WorkOrder, today: string): { kind: '逾期' | '未按期开工'; days: number } | null => {
    if (w.status === '已完成' || w.status === '草稿') return null
    if (today > w.planEnd) return { kind: '逾期', days: dayNum(today) - dayNum(w.planEnd) }
    if (w.status === '待开工' && today > w.planStart) return { kind: '未按期开工', days: dayNum(today) - dayNum(w.planStart) }
    return null
  }

  /** 整机检验状态只有四种；没有到必检工序时不显示状态 */
  const inspectionState = (w: WorkOrder): InspState | null => {
    if (!w.snapshot) return null
    const req = w.snapshot.route.steps.filter((s) => s.requiredInspection).map((s) => s.no)
    const mine = state.inspections.filter((i) => i.workOrderId === w.id)
    const latest = req.map((no) => mine.filter((i) => i.stepNo === no).sort((a, b) => (a.at < b.at ? 1 : -1))[0])
    if (latest.some((i) => i && i.result === '不合格')) return '不合格'
    if (latest.every((i) => i && i.result === '合格')) return '合格'
    if (latest.some((i) => i && i.result === '合格')) return '检验中'
    const reached = req.some((no) => opsOf(w.id).find((o) => o.stepNo === no)?.status === '已完成') || w.status === '待检验' || w.status === '已完成'
    return reached ? '待检' : null
  }

  /** 关键件追溯：登记到该整机的关键件数 / 关键件种类 */
  const keyParts = (w: WorkOrder) => {
    const key = state.materials.filter((m) => m.keyPart)
    return { registered: key.filter((m) => state.issues.some((i) => i.machineNo === w.machineNo && i.materialId === m.id)).length, total: key.length }
  }

  /** 工位当前对应的工单与工序：先看进行中或暂停，再看等待检验的整机，最后看最早的待执行计划 */
  const occupancy = (s: Station) => {
    const mine = state.operations.filter((o) => o.workstationId === s.id)
    const active = mine.find((o) => o.status === '进行中' || o.status === '已暂停')
    if (active) return { wo: workOrder(active.workOrderId)!, op: active, state: '作业中' as const }
    const waiting = state.workOrders.find((w) => w.status === '待检验' && opsOf(w.id).slice(-1)[0]?.workstationId === s.id)
    if (waiting) return { wo: waiting, op: opsOf(waiting.id).slice(-1)[0], state: '等待检验' as const }
    const planned = mine
      .filter((o) => o.status === '未开始' && ['待开工', '进行中'].includes(workOrder(o.workOrderId)?.status ?? ''))
      .sort((a, b) => (workOrder(a.workOrderId)!.planStart + a.stepNo).localeCompare(workOrder(b.workOrderId)!.planStart + b.stepNo))[0]
    if (planned) return { wo: workOrder(planned.workOrderId)!, op: planned, state: '计划占用' as const }
    return null
  }

  /** 工单在各工位之间的流转：连续使用同一工位的工序合并成一站 */
  const route = (w: WorkOrder) => {
    const legs: Array<{ stationId: string; steps: number[]; status: 'done' | 'current' | 'todo' }> = []
    for (const o of opsOf(w.id)) {
      if (!o.workstationId) continue
      const last = legs[legs.length - 1]
      if (last && last.stationId === o.workstationId) last.steps.push(o.stepNo)
      else legs.push({ stationId: o.workstationId, steps: [o.stepNo], status: 'todo' })
    }
    for (const leg of legs) {
      const ops = leg.steps.map((n) => state.operations.find((o) => o.workOrderId === w.id && o.stepNo === n)!)
      leg.status = ops.every((o) => o.status === '已完成') ? 'done' : ops.some((o) => o.status !== '未开始') ? 'current' : 'todo'
    }
    // 整机当前所在的一站：第一个未完成的站，若前一站全部完成而本站还没开始，整机仍在前一站
    return legs
  }

  /** 整机当前所在工位与装配阶段：取最后一道已开工工序所在的工位；阶段是第一道未完成的工序，全部完成为 12 */
  const location = (w: WorkOrder) => {
    if (!['进行中', '待检验'].includes(w.status)) return null
    const ops = opsOf(w.id)
    const started = ops.filter((o) => o.status !== '未开始')
    if (!started.length) return null
    const first = ops.find((o) => o.status !== '已完成')
    return { stationId: started[started.length - 1].workstationId as string, stage: first ? first.stepNo : 12 }
  }

  /** 某道工序还缺的关键件名称，没有缺口返回空 */
  const missing = (opId: string): string[] => {
    const op = state.operations.find((o) => o.id === opId)!
    const needIds = ({ 1: ['M1', 'M2'], 2: ['M3'], 3: ['M4'], 4: ['M5'], 5: ['M6'], 6: ['M7'], 8: ['M8'] } as Record<number, string[]>)[op.stepNo] ?? []
    return shortage(op.workOrderId).filter((s) => needIds.includes(s.materialId) && s.got < s.need).map((s) => s.name)
  }

  const timeline = (machineNo: string) => state.events.filter((e) => e.machineNo === machineNo).sort((a, b) => (a.at < b.at ? 1 : -1))

  return { workOrder, station, opsOf, teamName, shortage, startConditions, completionGaps, stationStatus, overview, progress, delay, inspectionState, keyParts, occupancy, route, location, missing, timeline, blockingFor, openEx }
}

export type Rules = ReturnType<typeof createRules>

export const STATION_SHORT: Record<string, string> = {
  S1: '一区一号',
  S2: '一区二号',
  S3: '二区一号',
  S4: '调试区',
  S5: '电气区',
  S6: '钣金区',
}

export const todayString = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
