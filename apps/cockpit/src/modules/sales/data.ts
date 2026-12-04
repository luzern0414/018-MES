/*
 * 销售订单样例：客户、合同、发票。
 * 五张工单各对应一份合同，合同编号为 HT、年份、四位流水号，流水号按签订日期先后排列；
 * 金额一律用整数分保存，显示时换算为元；合同状态、发票状态都由日期与工单状态推出，不重复保存。
 * 签订日期早于工单创建日期，交货日期晚于工单计划结束日期，与 MES 样例的日期一致。
 */

export interface Customer {
  id: string
  name: string
  region: string
  /** 客户一侧联系人的角色，不写姓名 */
  contactRole: string
  /** 负责该客户的销售人员虚拟工号 */
  salesCode: string
}

export interface Contract {
  no: string
  customerId: string
  workOrderId: string
  /** 合同金额，整数分 */
  amount: number
  signDate: string
  deliveryDate: string
  /** 实际发货日期，有值表示已交付 */
  shipDate?: string
  cancelled?: boolean
  salesCode: string
}

export type InvoiceKind = '预付款' | '发货款' | '质保金'

export interface Invoice {
  no: string
  contractNo: string
  kind: InvoiceKind
  /** 发票金额，整数分 */
  amount: number
  issuedDate?: string
  paidDate?: string
}

export const CUSTOMERS: Customer[] = [
  { id: 'C01', name: '客户 甲', region: '湖南 长沙', contactRole: '采购负责人', salesCode: 'S01' },
  { id: 'C02', name: '客户 乙', region: '广东 东莞', contactRole: '设备主管', salesCode: 'S02' },
  { id: 'C03', name: '客户 丙', region: '江苏 苏州', contactRole: '生产主管', salesCode: 'S01' },
]

export const CONTRACTS: Contract[] = [
  { no: 'HT-2026-0001', customerId: 'C02', workOrderId: '26110005', amount: 386_000_000, signDate: '2026-09-05', deliveryDate: '2026-10-15', shipDate: '2026-10-05', salesCode: 'S02' },
  { no: 'HT-2026-0002', customerId: 'C03', workOrderId: '26110004', amount: 386_000_000, signDate: '2026-10-08', deliveryDate: '2026-11-14', salesCode: 'S01' },
  { no: 'HT-2026-0003', customerId: 'C01', workOrderId: '26110001', amount: 398_000_000, signDate: '2026-10-28', deliveryDate: '2026-11-30', salesCode: 'S01' },
  { no: 'HT-2026-0004', customerId: 'C02', workOrderId: '26110002', amount: 398_000_000, signDate: '2026-10-30', deliveryDate: '2026-12-10', salesCode: 'S02' },
  { no: 'HT-2026-0005', customerId: 'C01', workOrderId: '26110003', amount: 415_000_000, signDate: '2026-11-03', deliveryDate: '2026-12-20', salesCode: 'S01' },
]

/** 按合同金额的百分比取整数分；合同金额都是整百分，百分比为整数时必为整数 */
const part = (contractNo: string, percent: number) => {
  const c = CONTRACTS.find((x) => x.no === contractNo)!
  return (c.amount * percent) / 100
}

export const INVOICES: Invoice[] = [
  { no: 'FP-2026-0001', contractNo: 'HT-2026-0001', kind: '预付款', amount: part('HT-2026-0001', 30), issuedDate: '2026-09-08', paidDate: '2026-09-15' },
  { no: 'FP-2026-0002', contractNo: 'HT-2026-0001', kind: '发货款', amount: part('HT-2026-0001', 60), issuedDate: '2026-10-06', paidDate: '2026-10-20' },
  { no: 'FP-2026-0003', contractNo: 'HT-2026-0001', kind: '质保金', amount: part('HT-2026-0001', 10) },
  { no: 'FP-2026-0004', contractNo: 'HT-2026-0002', kind: '预付款', amount: part('HT-2026-0002', 30), issuedDate: '2026-10-12', paidDate: '2026-10-19' },
  { no: 'FP-2026-0005', contractNo: 'HT-2026-0002', kind: '发货款', amount: part('HT-2026-0002', 60) },
  { no: 'FP-2026-0006', contractNo: 'HT-2026-0003', kind: '预付款', amount: part('HT-2026-0003', 30), issuedDate: '2026-11-02' },
  { no: 'FP-2026-0007', contractNo: 'HT-2026-0004', kind: '预付款', amount: part('HT-2026-0004', 30) },
]

export type ContractStatus = '执行中' | '待发货' | '已交付' | '已取消'
export type InvoiceStatus = '待开票' | '已开票' | '已回款'

/**
 * 合同状态：已取消优先，有发货日期为已交付，工单已全部装配完成（待检验或已完成）为待发货，其余为执行中。
 */
export function contractStatus(c: Contract, woStatus: string | undefined): ContractStatus {
  if (c.cancelled) return '已取消'
  if (c.shipDate) return '已交付'
  if (woStatus === '待检验' || woStatus === '已完成') return '待发货'
  return '执行中'
}

export const invoiceStatus = (i: Invoice): InvoiceStatus => (i.paidDate ? '已回款' : i.issuedDate ? '已开票' : '待开票')

/** 整数分换算为元，保留两位小数，千位用逗号分隔 */
export const yuan = (fen: number) => (fen / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const customerOf = (id: string) => CUSTOMERS.find((c) => c.id === id)
export const contractOf = (no: string) => CONTRACTS.find((c) => c.no === no)

/** 数据自检：同一合同的发票合计不超过合同金额，开票、回款日期不早于签订日期 */
export function salesProblems(): string[] {
  const out: string[] = []
  for (const c of CONTRACTS) {
    const sum = INVOICES.filter((i) => i.contractNo === c.no).reduce((s, i) => s + i.amount, 0)
    if (sum > c.amount) out.push(`${c.no} 发票合计超过合同金额`)
    if (!Number.isInteger(c.amount)) out.push(`${c.no} 合同金额不是整数分`)
    if (c.shipDate && c.shipDate < c.signDate) out.push(`${c.no} 发货日期早于签订日期`)
  }
  for (const i of INVOICES) {
    const c = contractOf(i.contractNo)
    if (!c) out.push(`${i.no} 没有对应合同`)
    else if (i.issuedDate && i.issuedDate < c.signDate) out.push(`${i.no} 开票日期早于签订日期`)
    if (!Number.isInteger(i.amount)) out.push(`${i.no} 金额不是整数分`)
    if (i.paidDate && (!i.issuedDate || i.paidDate < i.issuedDate)) out.push(`${i.no} 回款日期不合理`)
  }
  return out
}
