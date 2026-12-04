/*
 * 生产管理模块的共用常量与整理函数。
 * 业务记录一律来自共享仓库；这里只放展示用的对应关系和由已有记录推出的行，不写入任何新记录。
 */
import type { Tone } from '../../framework/types'
import { DEFECTS } from '../../data/defects'
import { PEOPLE, personLabel } from '../../data/people'
import type { MesState, OpStatus, Operation, Rules, WoStatus, WorkOrder } from '../../data/mes'

/* ---------- 状态色调：文字始终同时出现 ---------- */
export const WO_TONE: Record<WoStatus, Tone> = { 草稿: 'idle', 待开工: 'info', 进行中: 'run', 待检验: 'maint', 已完成: 'run' }
export const OP_TONE: Record<OpStatus, Tone> = { 未开始: 'idle', 进行中: 'run', 已暂停: 'maint', 已完成: 'run' }
export const PRIORITY_TONE: Record<WorkOrder['priority'], Tone> = { 高: 'fault', 中: 'maint', 低: 'idle' }

export const WO_STATUS_ORDER: WoStatus[] = ['草稿', '待开工', '进行中', '待检验', '已完成']
export const OP_STATUS_ORDER: OpStatus[] = ['未开始', '进行中', '已暂停', '已完成']

/* ---------- 下达时各道工序的默认工位：路线惯例，与已下达工单的分配一致 ---------- */
export const DEFAULT_STATIONS: Record<number, string> = { 1: 'S1', 2: 'S1', 3: 'S1', 4: 'S2', 5: 'S2', 6: 'S3', 7: 'S3', 8: 'S5', 9: 'S4', 10: 'S6', 11: 'S4' }

/* ---------- 物料追溯单位：关键件按单件编号，其余管件与套件按批次 ---------- */
export const TRACE_BY_PIECE = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8']
export const traceUnit = (materialId: string) => (TRACE_BY_PIECE.includes(materialId) ? '按单件编号' : '按批次')

/* ---------- 物料需求分析的归类：按物料固定的供应方式 ---------- */
export type Supply = '自制' | '外协' | '采购'
export const SUPPLY: Record<string, Supply> = {
  M1: '外协',
  M2: '外协',
  M3: '外协',
  M4: '采购',
  M5: '采购',
  M6: '采购',
  M7: '采购',
  M8: '采购',
  M9: '采购',
  M10: '采购',
  M11: '采购',
  M12: '自制',
}
export const SUPPLY_LABEL: Record<Supply, string> = { 自制: '需自制', 外协: '需外协', 采购: '需采购' }

/* ---------- 日期 ---------- */
const pad = (n: number) => String(n).padStart(2, '0')
export const dayNum = (d: string) => Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000)
export const addDays = (d: string, n: number) => {
  const t = new Date((dayNum(d) + n) * 86400000)
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}
/** 所在周的周一 */
export const mondayOf = (d: string) => addDays(d, -((new Date(dayNum(d) * 86400000).getUTCDay() + 6) % 7))
export const shortDate = (d: string) => `${d.slice(5, 7)}-${d.slice(8, 10)}`

/* ---------- 工序文字 ---------- */
export const opTitle = (o: Pick<Operation, 'stepNo' | 'name'>) => `第${o.stepNo}道 ${o.name}`
/** 已报数与计划数 */
export const qtyText = (o: Pick<Operation, 'reportedQty' | 'plannedQty'>) => `${o.reportedQty}/${o.plannedQty}`

/* ---------- 报工记录：补上人员工号、产品名称与不良品 ---------- */
export interface ReportRow {
  id: string
  at: string
  date: string
  operator: string
  stepName: string
  stepNo: number
  workOrderId: string
  machineNo: string
  product: string
  good: number
  bad: number
  badItems: string
  station: string
}

/** 不良品记录按工单与工序对应 */
export const defectsOf = (workOrderId: string, stepNo: number) => DEFECTS.filter((d) => d.workOrderId === workOrderId && d.stepNo === stepNo)

/**
 * 报工人显示为角色加虚拟工号。
 * 仓库只记角色：样例报工取该工序不良品记录里的人员，没有时取该工位班组里的装配人员，按工单和工序轮换；
 * 新报工取当前角色对应的虚拟工号。
 */
function operatorOf(rules: Rules, repRole: string, requestId: string, op: Operation | undefined): string {
  if (!requestId.startsWith('seed-')) {
    const p = PEOPLE.find((x) => x.role === repRole)
    return p ? personLabel(p.code) : repRole
  }
  if (!op) return repRole
  const defect = defectsOf(op.workOrderId, op.stepNo)[0]
  if (defect) return personLabel(defect.byCode)
  const team = rules.teamName(rules.station(op.workstationId)?.team ?? '')
  const members = PEOPLE.filter((p) => p.role === '装配人员' && p.team === team)
  if (!members.length) return repRole
  const seed = parseInt(op.workOrderId.slice(-4), 10) + op.stepNo
  return personLabel(members[seed % members.length].code)
}

export function reportRows(state: MesState, rules: Rules, product: string, stationShort: Record<string, string>): ReportRow[] {
  const firstOfOp = new Map<string, string>()
  state.reports.forEach((r) => {
    const cur = firstOfOp.get(r.operationId)
    const prev = cur && state.reports.find((x) => x.id === cur)
    if (!prev || r.at < prev.at) firstOfOp.set(r.operationId, r.id)
  })
  return state.reports.map((r) => {
    const op = state.operations.find((o) => o.id === r.operationId)
    const w = op && rules.workOrder(op.workOrderId)
    // 同一道工序的不良品只挂在它的第一条报工上，避免重复统计
    const defects = op && firstOfOp.get(r.operationId) === r.id ? defectsOf(op.workOrderId, op.stepNo) : []
    const items = new Map<string, number>()
    defects.forEach((d) => items.set(d.item, (items.get(d.item) ?? 0) + d.qty))
    return {
      id: r.id,
      at: r.at,
      date: r.at.slice(0, 10),
      operator: operatorOf(rules, r.byRole, r.requestId, op),
      stepName: op?.name ?? '—',
      stepNo: op?.stepNo ?? 0,
      workOrderId: op?.workOrderId ?? '',
      machineNo: w?.machineNo ?? '',
      product,
      good: r.qty,
      bad: defects.reduce((s, d) => s + d.qty, 0),
      badItems: [...items].map(([k, v]) => `${k} ${v}`).join('，'),
      station: op?.workstationId ? (stationShort[op.workstationId] ?? '') : '',
    }
  })
}

/** 新建请求编号：同一页面一次提交只用一个，重复点击不会重复记数 */
export const newRequestId = () => `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
