/*
 * 售后服务样例：售后工单。
 * 已交付整机只有 JM5-2026-0005（工单 26110005，2026-10-01 完工，合同 HT-2026-0001 于 2026-10-05 发货），
 * 所有报修都发生在交付日期之后；工单状态由服务流程里已发生的节点推出，不重复保存。
 */

export type ServiceStatus = '待响应' | '服务中' | '待评价' | '已关闭'

export interface ServiceOrder {
  no: string
  machineNo: string
  problem: string
  /** 报修人：客户一侧的角色 */
  reporterRole: string
  reportedAt: string
  /** 响应人虚拟工号 */
  responder?: string
  respondedAt?: string
  visitedAt?: string
  doneAt?: string
  result?: string
  /** 客户评价星级，一到五 */
  rating?: 1 | 2 | 3 | 4 | 5
  ratedAt?: string
  comment?: string
}

export const SERVICE_ORDERS: ServiceOrder[] = [
  {
    no: 'SH-2026-0001',
    machineNo: 'JM5-2026-0005',
    problem: '液压管路接头渗油',
    reporterRole: '设备主管',
    reportedAt: '2026-10-14 09:20',
    responder: 'R01',
    respondedAt: '2026-10-14 10:05',
    visitedAt: '2026-10-15 14:00',
    doneAt: '2026-10-15 17:30',
    result: '更换接头密封圈，复测无渗漏',
    rating: 5,
    ratedAt: '2026-10-16 09:10',
    comment: '响应及时，处理到位',
  },
  {
    no: 'SH-2026-0002',
    machineNo: 'JM5-2026-0005',
    problem: '电气柜散热风扇运转有异响',
    reporterRole: '设备主管',
    reportedAt: '2026-10-28 16:40',
    responder: 'R01',
    respondedAt: '2026-10-29 09:00',
    visitedAt: '2026-10-30 10:30',
    doneAt: '2026-10-30 15:00',
    result: '更换散热风扇，运行正常',
  },
  {
    no: 'SH-2026-0003',
    machineNo: 'JM5-2026-0005',
    problem: '刀库换刀偶发卡顿',
    reporterRole: '生产主管',
    reportedAt: '2026-11-09 10:15',
    responder: 'R01',
    respondedAt: '2026-11-09 11:00',
    visitedAt: '2026-11-10 14:00',
  },
  {
    no: 'SH-2026-0004',
    machineNo: 'JM5-2026-0005',
    problem: '冷却管路接头滴漏',
    reporterRole: '设备主管',
    reportedAt: '2026-11-11 08:30',
  },
]

/** 服务流程五个节点：报修、响应、上门、完成、评价 */
export const SERVICE_STEPS = ['报修', '响应', '上门', '完成', '评价'] as const
export const STEP_DONE_TEXT = ['已报修', '已响应', '已上门', '已完成', '已评价'] as const

/** 已发生的节点数：节点按顺序发生，遇到第一个没有时间的节点即停止 */
export function stageCount(o: ServiceOrder): number {
  const times = [o.reportedAt, o.respondedAt, o.visitedAt, o.doneAt, o.ratedAt]
  const miss = times.findIndex((t) => !t)
  return miss === -1 ? 5 : miss
}

/** 状态：没有响应为待响应，已完成但没有评价为待评价，有评价为已关闭，其余为服务中 */
export function serviceStatus(o: ServiceOrder): ServiceStatus {
  const n = stageCount(o)
  if (n >= 5) return '已关闭'
  if (n === 4) return '待评价'
  if (n <= 1) return '待响应'
  return '服务中'
}

const STAR = ['', '一星', '二星', '三星', '四星', '五星']
export const starText = (r?: number) => (r ? STAR[r] : '未评价')

/** 质保期：出厂后二十四个月 */
export const WARRANTY_MONTHS = 24

/** 日期加月数：日期不存在时取当月最后一天，例如 1 月 31 日加一个月为 2 月 28 日 */
export function addMonths(date: string, months: number): string {
  const y = +date.slice(0, 4)
  const m = +date.slice(5, 7) - 1 + months
  const d = +date.slice(8, 10)
  const ny = y + Math.floor(m / 12)
  const nm = ((m % 12) + 12) % 12
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate()
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
}

/** 数据自检：服务节点按先后发生，评价只会出现在完成之后 */
export function serviceProblems(): string[] {
  const out: string[] = []
  for (const o of SERVICE_ORDERS) {
    const times = [o.reportedAt, o.respondedAt, o.visitedAt, o.doneAt, o.ratedAt].filter(Boolean) as string[]
    if (times.some((t, i) => i && t < times[i - 1])) out.push(`${o.no} 节点时间顺序不对`)
    if (o.ratedAt && !o.doneAt) out.push(`${o.no} 未完成就有评价`)
    if (o.rating && !o.ratedAt) out.push(`${o.no} 星级没有评价时间`)
  }
  return out
}
