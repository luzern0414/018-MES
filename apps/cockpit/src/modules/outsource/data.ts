/*
 * 委外管理样例数据：外协对象是铸件类的床身、立柱、横梁，与物料需求分析的外协归类一致。
 * 每个委外订单对应一张工单的一种铸件，收货日期都早于该工单的领料日期，已领料的工单（26110001、26110004、26110005）
 * 对应的订单都是已收货；26110002 待开工且计划开始日已过，它的三张订单一张加工逾期、一张未发料逾期、一张还没到期。
 * 库存模块的委外收货入库、委外发料出库由这里的收货与发料记录派生，两边不重复录入。
 * 金额一律用整数分存，显示时换算为元。逾期由调用方传入的当天日期计算。
 */
import { personLabel } from '../../data/people'

export type Supplier = '供应商 甲' | '供应商 乙' | '供应商 丙'
export const SUPPLIERS: Supplier[] = ['供应商 甲', '供应商 乙', '供应商 丙']

export interface CastingInfo {
  name: string
  unit: string
  /** 发给供应商加工的毛坯名称 */
  blank: string
  /** 每件加工费，整数分 */
  price: number
  supplier: Supplier
}
export const CASTINGS: Record<string, CastingInfo> = {
  M1: { name: '床身', unit: '件', blank: '床身毛坯', price: 1800000, supplier: '供应商 甲' },
  M2: { name: '立柱', unit: '件', blank: '立柱毛坯', price: 1250000, supplier: '供应商 乙' },
  M3: { name: '横梁', unit: '件', blank: '横梁毛坯', price: 980000, supplier: '供应商 丙' },
}

export interface OrderRec {
  id: string
  materialId: string
  qty: number
  workOrderId: string
  orderedOn: string
  due: string
}
export interface SendRec {
  id: string
  orderId: string
  at: string
  qty: number
  by: string
}
export interface RecvRec {
  id: string
  orderId: string
  kind: '收货' | '退货'
  at: string
  /** 收货时是收到的数量，退货时是退回的数量 */
  qty: number
  good: number
  bad: number
  by: string
  note: string
}
export interface DemandRec {
  id: string
  materialId: string
  qty: number
  workOrderId: string
  needOn: string
  /** 已下单的需求对应的委外订单，待下单为空 */
  orderId: string
}
export interface StatementLineRec {
  orderId: string
  /** 该行已结算的金额，整数分 */
  settled: number
  settledOn: string
}
export interface StatementRec {
  id: string
  supplier: Supplier
  /** 年月，如 2026-10 */
  month: string
  /** 双方核对完成的日期，没有核对为空 */
  confirmedOn: string
  lines: StatementLineRec[]
}

const W01 = personLabel('W01')
const Q01 = personLabel('Q01')

/* ---------- 委外订单：一张工单的一种铸件一张订单 ---------- */
export const ORDERS: OrderRec[] = [
  { id: 'WW0001', materialId: 'M1', qty: 1, workOrderId: '26110005', orderedOn: '2026-09-01', due: '2026-09-10' },
  { id: 'WW0002', materialId: 'M2', qty: 1, workOrderId: '26110005', orderedOn: '2026-09-01', due: '2026-09-10' },
  { id: 'WW0003', materialId: 'M3', qty: 1, workOrderId: '26110005', orderedOn: '2026-09-01', due: '2026-09-12' },
  { id: 'WW0004', materialId: 'M1', qty: 1, workOrderId: '26110004', orderedOn: '2026-09-28', due: '2026-10-08' },
  { id: 'WW0005', materialId: 'M2', qty: 1, workOrderId: '26110004', orderedOn: '2026-09-28', due: '2026-10-10' },
  { id: 'WW0006', materialId: 'M3', qty: 1, workOrderId: '26110004', orderedOn: '2026-09-28', due: '2026-10-10' },
  { id: 'WW0007', materialId: 'M1', qty: 1, workOrderId: '26110001', orderedOn: '2026-10-19', due: '2026-10-29' },
  { id: 'WW0008', materialId: 'M2', qty: 1, workOrderId: '26110001', orderedOn: '2026-10-19', due: '2026-10-29' },
  { id: 'WW0009', materialId: 'M3', qty: 1, workOrderId: '26110001', orderedOn: '2026-10-19', due: '2026-11-02' },
  { id: 'WW0010', materialId: 'M1', qty: 1, workOrderId: '26110002', orderedOn: '2026-10-26', due: '2026-11-06' },
  { id: 'WW0011', materialId: 'M2', qty: 1, workOrderId: '26110002', orderedOn: '2026-10-26', due: '2026-11-09' },
  { id: 'WW0012', materialId: 'M3', qty: 1, workOrderId: '26110002', orderedOn: '2026-10-28', due: '2026-11-13' },
  { id: 'WW0013', materialId: 'M3', qty: 1, workOrderId: '26110003', orderedOn: '2026-11-10', due: '2026-11-16' },
]

/* ---------- 发料：把毛坯发给供应商，WW0011 与 WW0013 还没有发料 ---------- */
export const SENDS: SendRec[] = [
  { id: 'FL0001', orderId: 'WW0001', at: '2026-09-02 08:50', qty: 1, by: W01 },
  { id: 'FL0002', orderId: 'WW0002', at: '2026-09-02 09:10', qty: 1, by: W01 },
  { id: 'FL0003', orderId: 'WW0003', at: '2026-09-02 09:30', qty: 1, by: W01 },
  { id: 'FL0004', orderId: 'WW0004', at: '2026-09-29 08:40', qty: 1, by: W01 },
  { id: 'FL0005', orderId: 'WW0005', at: '2026-09-29 09:00', qty: 1, by: W01 },
  { id: 'FL0006', orderId: 'WW0006', at: '2026-09-29 09:20', qty: 1, by: W01 },
  { id: 'FL0007', orderId: 'WW0007', at: '2026-10-20 08:45', qty: 1, by: W01 },
  { id: 'FL0008', orderId: 'WW0008', at: '2026-10-20 09:05', qty: 1, by: W01 },
  { id: 'FL0009', orderId: 'WW0009', at: '2026-10-21 08:50', qty: 1, by: W01 },
  { id: 'FL0010', orderId: 'WW0010', at: '2026-10-27 09:15', qty: 1, by: W01 },
  { id: 'FL0011', orderId: 'WW0012', at: '2026-11-02 08:55', qty: 1, by: W01 },
]

/* ---------- 收货与退货：WW0005 第一次收到的立柱不合格，退回后补交一件 ---------- */
export const RECEIPTS: RecvRec[] = [
  { id: 'SH0001', orderId: 'WW0001', kind: '收货', at: '2026-09-09 10:20', qty: 1, good: 1, bad: 0, by: Q01, note: '' },
  { id: 'SH0002', orderId: 'WW0002', kind: '收货', at: '2026-09-10 09:50', qty: 1, good: 1, bad: 0, by: Q01, note: '' },
  { id: 'SH0003', orderId: 'WW0003', kind: '收货', at: '2026-09-12 14:10', qty: 1, good: 1, bad: 0, by: Q01, note: '' },
  { id: 'SH0004', orderId: 'WW0004', kind: '收货', at: '2026-10-07 10:40', qty: 1, good: 1, bad: 0, by: Q01, note: '' },
  { id: 'SH0005', orderId: 'WW0005', kind: '收货', at: '2026-10-08 11:00', qty: 1, good: 0, bad: 1, by: Q01, note: '导轨安装面平面度超差' },
  { id: 'TH0001', orderId: 'WW0005', kind: '退货', at: '2026-10-08 15:20', qty: 1, good: 0, bad: 1, by: W01, note: '不合格立柱退回供应商' },
  { id: 'SH0006', orderId: 'WW0006', kind: '收货', at: '2026-10-09 09:30', qty: 1, good: 1, bad: 0, by: Q01, note: '' },
  { id: 'SH0007', orderId: 'WW0005', kind: '收货', at: '2026-10-10 10:15', qty: 1, good: 1, bad: 0, by: Q01, note: '返修后补交' },
  { id: 'SH0008', orderId: 'WW0007', kind: '收货', at: '2026-10-28 10:05', qty: 1, good: 1, bad: 0, by: Q01, note: '' },
  { id: 'SH0009', orderId: 'WW0008', kind: '收货', at: '2026-10-29 09:45', qty: 1, good: 1, bad: 0, by: Q01, note: '' },
  { id: 'SH0010', orderId: 'WW0009', kind: '收货', at: '2026-10-31 14:25', qty: 1, good: 1, bad: 0, by: Q01, note: '' },
]

/* ---------- 委外需求：每张工单每种铸件一条，工单三还是草稿，床身与立柱的需求还没下单 ---------- */
export const DEMANDS: DemandRec[] = [
  { id: 'XQ0001', materialId: 'M1', qty: 1, workOrderId: '26110005', needOn: '2026-09-15', orderId: 'WW0001' },
  { id: 'XQ0002', materialId: 'M2', qty: 1, workOrderId: '26110005', needOn: '2026-09-15', orderId: 'WW0002' },
  { id: 'XQ0003', materialId: 'M3', qty: 1, workOrderId: '26110005', needOn: '2026-09-15', orderId: 'WW0003' },
  { id: 'XQ0004', materialId: 'M1', qty: 1, workOrderId: '26110004', needOn: '2026-10-12', orderId: 'WW0004' },
  { id: 'XQ0005', materialId: 'M2', qty: 1, workOrderId: '26110004', needOn: '2026-10-12', orderId: 'WW0005' },
  { id: 'XQ0006', materialId: 'M3', qty: 1, workOrderId: '26110004', needOn: '2026-10-12', orderId: 'WW0006' },
  { id: 'XQ0007', materialId: 'M1', qty: 1, workOrderId: '26110001', needOn: '2026-11-02', orderId: 'WW0007' },
  { id: 'XQ0008', materialId: 'M2', qty: 1, workOrderId: '26110001', needOn: '2026-11-02', orderId: 'WW0008' },
  { id: 'XQ0009', materialId: 'M3', qty: 1, workOrderId: '26110001', needOn: '2026-11-02', orderId: 'WW0009' },
  { id: 'XQ0010', materialId: 'M1', qty: 1, workOrderId: '26110002', needOn: '2026-11-10', orderId: 'WW0010' },
  { id: 'XQ0011', materialId: 'M2', qty: 1, workOrderId: '26110002', needOn: '2026-11-10', orderId: 'WW0011' },
  { id: 'XQ0012', materialId: 'M3', qty: 1, workOrderId: '26110002', needOn: '2026-11-10', orderId: 'WW0012' },
  { id: 'XQ0013', materialId: 'M1', qty: 1, workOrderId: '26110003', needOn: '2026-11-18', orderId: '' },
  { id: 'XQ0014', materialId: 'M2', qty: 1, workOrderId: '26110003', needOn: '2026-11-18', orderId: '' },
  { id: 'XQ0015', materialId: 'M3', qty: 1, workOrderId: '26110003', needOn: '2026-11-18', orderId: 'WW0013' },
]

/* ---------- 对账单：按供应商按月，行是该月收到合格件的订单 ---------- */
export const STATEMENTS: StatementRec[] = [
  { id: 'DZ202609-01', supplier: '供应商 甲', month: '2026-09', confirmedOn: '2026-10-08', lines: [{ orderId: 'WW0001', settled: 1800000, settledOn: '2026-10-12' }] },
  { id: 'DZ202609-02', supplier: '供应商 乙', month: '2026-09', confirmedOn: '2026-10-08', lines: [{ orderId: 'WW0002', settled: 1250000, settledOn: '2026-10-12' }] },
  { id: 'DZ202609-03', supplier: '供应商 丙', month: '2026-09', confirmedOn: '2026-10-08', lines: [{ orderId: 'WW0003', settled: 980000, settledOn: '2026-10-12' }] },
  {
    id: 'DZ202610-01',
    supplier: '供应商 甲',
    month: '2026-10',
    confirmedOn: '2026-11-05',
    lines: [
      { orderId: 'WW0004', settled: 1800000, settledOn: '2026-11-09' },
      { orderId: 'WW0007', settled: 0, settledOn: '' },
    ],
  },
  {
    id: 'DZ202610-02',
    supplier: '供应商 乙',
    month: '2026-10',
    confirmedOn: '2026-11-06',
    lines: [
      { orderId: 'WW0005', settled: 0, settledOn: '' },
      { orderId: 'WW0008', settled: 0, settledOn: '' },
    ],
  },
  {
    id: 'DZ202610-03',
    supplier: '供应商 丙',
    month: '2026-10',
    confirmedOn: '',
    lines: [
      { orderId: 'WW0006', settled: 0, settledOn: '' },
      { orderId: 'WW0009', settled: 0, settledOn: '' },
    ],
  },
]

/* ---------- 日期与金额 ---------- */
export const dayNum = (d: string) => Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000)
export const yuan = (cents: number) => `${(cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元`
export const percent = (v: number) => `${Math.round(v * 100)}%`
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/* ---------- 订单视图：由订单、发料、收货、对账单与当天日期推出 ---------- */
export type OrderStatus = '待发料' | '加工中' | '已收货' | '逾期'
export const ORDER_STATUS_ORDER: OrderStatus[] = ['待发料', '加工中', '已收货', '逾期']

export interface OrderView extends OrderRec {
  supplier: Supplier
  name: string
  unit: string
  price: number
  amount: number
  sent: number
  got: number
  good: number
  bad: number
  /** 合格件数占订购数量的比例，最大为 1 */
  progress: number
  /** 合格件数占实收件数的比例，没有收货为空 */
  rate: number | null
  settled: number
  settleProgress: number
  status: OrderStatus
  overdueDays: number
  sends: SendRec[]
  receipts: RecvRec[]
}

export function lineAmount(orderId: string, month: string): number {
  const o = ORDERS.find((x) => x.id === orderId)
  if (!o) return 0
  const good = sum(RECEIPTS.filter((r) => r.orderId === orderId && r.kind === '收货' && r.at.slice(0, 7) === month).map((r) => r.good))
  return good * CASTINGS[o.materialId].price
}

export function orderViews(today: string): OrderView[] {
  return ORDERS.map((o) => {
    const c = CASTINGS[o.materialId]
    const sends = SENDS.filter((s) => s.orderId === o.id)
    const receipts = RECEIPTS.filter((r) => r.orderId === o.id)
    const incoming = receipts.filter((r) => r.kind === '收货')
    const got = sum(incoming.map((r) => r.qty))
    const good = sum(incoming.map((r) => r.good))
    const bad = sum(incoming.map((r) => r.bad))
    const sent = sum(sends.map((s) => s.qty))
    const amount = o.qty * c.price
    const settled = sum(STATEMENTS.flatMap((s) => s.lines.filter((l) => l.orderId === o.id).map((l) => l.settled)))
    const overdue = good < o.qty && today > o.due
    const status: OrderStatus = good >= o.qty ? '已收货' : overdue ? '逾期' : sent === 0 ? '待发料' : '加工中'
    return {
      ...o,
      supplier: c.supplier,
      name: c.name,
      unit: c.unit,
      price: c.price,
      amount,
      sent,
      got,
      good,
      bad,
      progress: Math.min(1, good / o.qty),
      rate: got > 0 ? good / got : null,
      settled,
      settleProgress: amount ? Math.min(1, settled / amount) : 0,
      status,
      overdueDays: overdue ? dayNum(today) - dayNum(o.due) : 0,
      sends,
      receipts,
    }
  })
}

/* ---------- 对账单视图 ---------- */
export type StatementStatus = '待对账' | '已对账' | '已结算'
export const STATEMENT_STATUS_ORDER: StatementStatus[] = ['待对账', '已对账', '已结算']

export interface StatementLineView {
  orderId: string
  name: string
  unit: string
  /** 当月收到的合格件数 */
  qty: number
  receivedOn: string
  price: number
  amount: number
  settled: number
  settledOn: string
}
export interface StatementView {
  id: string
  supplier: Supplier
  month: string
  confirmedOn: string
  payable: number
  settled: number
  status: StatementStatus
  lines: StatementLineView[]
}

export function statementViews(): StatementView[] {
  return STATEMENTS.map((s) => {
    const lines: StatementLineView[] = s.lines.map((l) => {
      const o = ORDERS.find((x) => x.id === l.orderId)!
      const c = CASTINGS[o.materialId]
      const got = RECEIPTS.filter((r) => r.orderId === l.orderId && r.kind === '收货' && r.good > 0 && r.at.slice(0, 7) === s.month)
      return {
        orderId: l.orderId,
        name: c.name,
        unit: c.unit,
        qty: sum(got.map((r) => r.good)),
        receivedOn: got.map((r) => r.at.slice(0, 10)).sort().slice(-1)[0] ?? '',
        price: c.price,
        amount: lineAmount(l.orderId, s.month),
        settled: l.settled,
        settledOn: l.settledOn,
      }
    })
    const payable = sum(lines.map((l) => l.amount))
    const settled = sum(lines.map((l) => l.settled))
    const status: StatementStatus = payable > 0 && settled >= payable ? '已结算' : s.confirmedOn ? '已对账' : '待对账'
    return { id: s.id, supplier: s.supplier, month: s.month, confirmedOn: s.confirmedOn, payable, settled, status, lines }
  })
}
