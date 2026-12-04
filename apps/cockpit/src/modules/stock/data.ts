/*
 * 库存管理样例数据与整理函数。
 * 业务记录来自共享仓库：现存量取自 materials，领料出库由 issues 逐条派生；这里只补充仓库自己的单据。
 * 自洽关系：现存量 = 期初库存 + 已审批入库 − 全部出库，其中期初库存是 2026-09-01 的库存，由当前现存量
 * 加上已领出的数量再减去入库数量反推。待审批的入库单还没有入账，不计入余额与汇总。
 * 外协铸件（床身、立柱、横梁）的入库来自委外收货，发给供应商的毛坯不属于工单物料清单，不进库存余额。
 * 物料的供应方式与物料需求分析一致：床身、立柱、横梁外协，滑鞍到冷却管路组采购，外罩钣金套件自制。
 */
import { personLabel } from '../../data/people'
import type { Issue, Material } from '../../data/mes'
import { CASTINGS, RECEIPTS, SENDS, ORDERS, dayNum } from '../outsource/data'

export { dayNum }

export type DocStatus = '待审批' | '已审批'
export const INBOUND_TYPES = ['普通入库', '采购入库', '成品入库', '调拨入库', '销售退货入库', '生产退料入库', '委外收货入库', '工单退货入库', '其它入库'] as const
export type InboundType = (typeof INBOUND_TYPES)[number]
export const OUTBOUND_TYPES = ['领料出库', '销售出库', '委外发料出库'] as const
export type OutboundType = (typeof OUTBOUND_TYPES)[number]

export interface DocLine {
  /** 工单物料清单里的物料，不在库存余额里的毛坯与整机为空 */
  materialId: string | null
  name: string
  qty: number
  unit: string
}
export interface StockDoc {
  id: string
  type: InboundType | OutboundType
  status: DocStatus
  /** 入库或出库时间 */
  at: string
  /** 入库的供应商或来源，出库的领用方或去向 */
  party: string
  createdOn: string
  creator: string
  reviewedOn: string
  reviewer: string
  workOrderId?: string
  machineNo?: string
  orderId?: string
  /** 领料出库对应的领料记录编号 */
  issueId?: string
  lines: DocLine[]
}

const W01 = personLabel('W01')
const W02 = personLabel('W02')
const M01 = personLabel('M01')
const Q01 = personLabel('Q01')
const S01 = personLabel('S01')

/* ---------- 安全库存：仓库自拟，按物料的重要程度与补货周期取值 ---------- */
export const SAFETY: Record<string, number> = { M1: 2, M2: 2, M3: 2, M4: 2, M5: 2, M6: 3, M7: 2, M8: 4, M9: 8, M10: 8, M11: 8, M12: 4 }

/* ---------- 期初库存：2026-09-01，现存量加已领出的数量再减已审批入库 ---------- */
export const OPENING: Record<string, number> = { M1: 6, M2: 6, M3: 5, M4: 6, M5: 5, M6: 4, M7: 5, M8: 4, M9: 10, M10: 10, M11: 10, M12: 4 }

/** 占用剩余需求的工单：已下达还没有做完的工单 */
export const IN_PROGRESS = ['待开工', '进行中']

const line = (materialId: string, name: string, qty: number, unit: string): DocLine => ({ materialId, name, qty, unit })

/* ---------- 入库单 ---------- */
const OWN_INBOUND: StockDoc[] = [
  { id: 'RK-C0001', type: '采购入库', status: '已审批', at: '2026-09-03 09:20', party: '供应商 丁', createdOn: '2026-09-03', creator: W01, reviewedOn: '2026-09-03', reviewer: W02, lines: [line('M4', '滑鞍', 2, '件'), line('M5', '垂向滑枕单元', 2, '套')] },
  { id: 'RK-C0002', type: '采购入库', status: '已审批', at: '2026-09-08 10:05', party: '供应商 戊', createdOn: '2026-09-08', creator: W01, reviewedOn: '2026-09-08', reviewer: W02, lines: [line('M6', '五轴转台', 2, '套'), line('M7', '刀库', 2, '套')] },
  { id: 'RK-C0003', type: '采购入库', status: '已审批', at: '2026-10-06 14:30', party: '供应商 戊', createdOn: '2026-10-06', creator: W01, reviewedOn: '2026-10-06', reviewer: W02, lines: [line('M8', '电气柜', 3, '台')] },
  { id: 'RK-C0004', type: '采购入库', status: '已审批', at: '2026-10-15 09:40', party: '供应商 丁', createdOn: '2026-10-15', creator: W01, reviewedOn: '2026-10-15', reviewer: W02, lines: [line('M9', '液压管路组', 10, '组'), line('M10', '润滑管路组', 10, '组'), line('M11', '冷却管路组', 10, '组')] },
  { id: 'RK-C0005', type: '采购入库', status: '待审批', at: '2026-11-10 15:30', party: '供应商 戊', createdOn: '2026-11-10', creator: W01, reviewedOn: '', reviewer: '', lines: [line('M7', '刀库', 2, '套')] },
  // 外罩钣金套件由钣金班自制，入库按普通入库登记
  { id: 'RK-N0001', type: '普通入库', status: '已审批', at: '2026-10-20 11:15', party: '钣金班', createdOn: '2026-10-20', creator: W01, reviewedOn: '2026-10-20', reviewer: M01, lines: [line('M12', '外罩钣金套件', 4, '套')] },
  // 成品入库来自已完成的工单 26110005，整机不在库存余额的物料里
  {
    id: 'RK-P0001',
    type: '成品入库',
    status: '已审批',
    at: '2026-10-01 15:10',
    party: '工单 26110005',
    createdOn: '2026-10-01',
    creator: W01,
    reviewedOn: '2026-10-01',
    reviewer: M01,
    workOrderId: '26110005',
    machineNo: 'JM5-2026-0005',
    lines: [{ materialId: null, name: '五轴龙门加工中心', qty: 1, unit: '台' }],
  },
]

/** 委外收货入库：每张有合格件的委外收货单一张，编号规则固定为 RK-W 加收货单号的四位序号 */
const OUTSOURCE_INBOUND: StockDoc[] = RECEIPTS.filter((r) => r.kind === '收货' && r.good > 0).map((r) => {
  const o = ORDERS.find((x) => x.id === r.orderId)!
  const c = CASTINGS[o.materialId]
  const date = r.at.slice(0, 10)
  return {
    id: `RK-W${r.id.slice(2)}`,
    type: '委外收货入库' as const,
    status: '已审批' as const,
    at: r.at,
    party: c.supplier,
    createdOn: date,
    creator: W01,
    reviewedOn: date,
    reviewer: Q01,
    workOrderId: o.workOrderId,
    orderId: o.id,
    lines: [line(o.materialId, c.name, r.good, c.unit)],
  }
})

export const INBOUND_DOCS: StockDoc[] = [...OWN_INBOUND, ...OUTSOURCE_INBOUND].sort((a, b) => (a.at < b.at ? 1 : -1))

/* ---------- 出库单 ---------- */
const SALES_OUTBOUND: StockDoc[] = [
  {
    id: 'CK-S0001',
    type: '销售出库',
    status: '已审批',
    at: '2026-10-09 14:00',
    party: '客户 甲',
    createdOn: '2026-10-09',
    creator: S01,
    reviewedOn: '2026-10-09',
    reviewer: M01,
    workOrderId: '26110005',
    machineNo: 'JM5-2026-0005',
    lines: [{ materialId: null, name: '五轴龙门加工中心', qty: 1, unit: '台' }],
  },
]

/** 委外发料出库：每张委外发料单一张，编号规则固定为 CK-W 加发料单号的四位序号 */
const OUTSOURCE_OUTBOUND: StockDoc[] = SENDS.map((s) => {
  const o = ORDERS.find((x) => x.id === s.orderId)!
  const c = CASTINGS[o.materialId]
  const date = s.at.slice(0, 10)
  return {
    id: `CK-W${s.id.slice(2)}`,
    type: '委外发料出库' as const,
    status: '已审批' as const,
    at: s.at,
    party: c.supplier,
    createdOn: date,
    creator: s.by,
    reviewedOn: date,
    reviewer: M01,
    workOrderId: o.workOrderId,
    orderId: o.id,
    lines: [{ materialId: null, name: c.blank, qty: s.qty, unit: c.unit }],
  }
})

/** 领料出库：一条领料记录一张出库单，编号规则固定为 CK- 加领料记录编号，领料即出库，不再另设审批 */
export function issueDocs(issues: Issue[], materials: Material[]): StockDoc[] {
  return issues.map((i) => {
    const m = materials.find((x) => x.id === i.materialId)
    const date = i.at.slice(0, 10)
    return {
      id: `CK-${i.id}`,
      type: '领料出库' as const,
      status: '已审批' as const,
      at: i.at,
      party: `工单 ${i.workOrderId}`,
      createdOn: date,
      creator: i.by,
      reviewedOn: date,
      reviewer: i.by,
      workOrderId: i.workOrderId,
      machineNo: i.machineNo,
      issueId: i.id,
      lines: [{ materialId: i.materialId, name: m?.name ?? i.materialId, qty: i.qty, unit: m?.unit ?? '' }],
    }
  })
}

export function outboundDocs(issues: Issue[], materials: Material[]): StockDoc[] {
  return [...issueDocs(issues, materials), ...SALES_OUTBOUND, ...OUTSOURCE_OUTBOUND].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? 1 : -1))
}

/* ---------- 台账：已审批单据里属于库存物料的数量变动 ---------- */
export interface Movement {
  date: string
  materialId: string
  qty: number
  direction: 'in' | 'out'
}

export function movements(inbound: StockDoc[], outbound: StockDoc[]): Movement[] {
  const pick = (docs: StockDoc[], direction: 'in' | 'out') =>
    docs
      .filter((d) => d.status === '已审批')
      .flatMap((d) => d.lines.filter((l) => l.materialId).map((l) => ({ date: d.at.slice(0, 10), materialId: l.materialId as string, qty: l.qty, direction })))
  return [...pick(inbound, 'in'), ...pick(outbound, 'out')]
}

/** 某种物料按台账推出的当前库存 */
export function ledgerStock(materialId: string, moves: Movement[]): number {
  return (OPENING[materialId] ?? 0) + moves.filter((m) => m.materialId === materialId).reduce((s, m) => s + (m.direction === 'in' ? m.qty : -m.qty), 0)
}

/** 待审批入库的数量，还没有入账 */
export function pendingIn(materialId: string): number {
  return INBOUND_DOCS.filter((d) => d.status === '待审批').reduce((s, d) => s + d.lines.filter((l) => l.materialId === materialId).reduce((a, l) => a + l.qty, 0), 0)
}

/* ---------- 进销存月份：九月、十月、十一月，十一月包含之后发生的所有变动 ---------- */
export const MONTHS = [
  { name: '九月', from: '2026-09-01' },
  { name: '十月', from: '2026-10-01' },
  { name: '十一月', from: '2026-11-01' },
] as const
export type MonthName = (typeof MONTHS)[number]['name']

export interface FlowRow {
  id: string
  name: string
  unit: string
  opening: number
  inbound: number
  outbound: number
  closing: number
}

export function flowRows(month: MonthName, materials: Material[], moves: Movement[]): FlowRow[] {
  const idx = MONTHS.findIndex((m) => m.name === month)
  const from = MONTHS[idx].from
  const to = MONTHS[idx + 1]?.from ?? '9999-12-31'
  return materials.map((m) => {
    const mine = moves.filter((x) => x.materialId === m.id)
    const signed = (x: Movement) => (x.direction === 'in' ? x.qty : -x.qty)
    const opening = (OPENING[m.id] ?? 0) + mine.filter((x) => x.date < from).reduce((s, x) => s + signed(x), 0)
    const within = mine.filter((x) => x.date >= from && x.date < to)
    const inbound = within.filter((x) => x.direction === 'in').reduce((s, x) => s + x.qty, 0)
    const outbound = within.filter((x) => x.direction === 'out').reduce((s, x) => s + x.qty, 0)
    return { id: m.id, name: m.name, unit: m.unit, opening, inbound, outbound, closing: opening + inbound - outbound }
  })
}

/* ---------- 单据显示用 ---------- */
export const linesText = (d: StockDoc) => d.lines.map((l) => `${l.name} ${l.qty} ${l.unit}`).join('、')
export const DOC_TONE = { 待审批: 'maint', 已审批: 'run' } as const

/** 领料请求编号：页面打开时取下一个领料记录编号，仓库用它识别同一请求 */
export const nextIssueId = (issues: Issue[]) => `L${String(issues.reduce((m, x) => Math.max(m, parseInt(String(x.id).replace(/\D/g, ''), 10) || 0), 0) + 1).padStart(4, '0')}`
