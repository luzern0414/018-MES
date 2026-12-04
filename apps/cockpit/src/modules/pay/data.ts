/*
 * 绩效工资样例与计算规则。
 * 共享的报工记录只记了角色，没有记人，这里的「报工归属」对应表补上：每道已报工的工序属于哪位装配人员。
 * 归属必须落在该工序所在工位的班组：总装一班做第一到第三道（一号位）和第四、五道（二号位），总装二班做第六、七道，
 * 电气班做第八道，钣金班做第十道，调试班做第九、十一道；不良品记录（defects.ts）的责任人与这张表一致。
 * 第九道初调与精度调试由调试班两人共同完成，两人各记一件、各按单价计，所以归属人次比报工条数多两条。
 * 金额一律用整数分保存，显示时换算为元；所有数字由报工、归属、不良品、出勤逐项算出，没有随机数。
 */
import { DEFECTS } from '../../data/defects'
import type { MesState } from '../../data/mes'
import { PEOPLE } from '../../data/people'

export const MONTHS = [
  { label: '九月', key: '2026-09' },
  { label: '十月', key: '2026-10' },
  { label: '十一月', key: '2026-11' },
] as const
export type MonthLabel = (typeof MONTHS)[number]['label']
export const monthKey = (label: string) => MONTHS.find((m) => m.label === label)?.key ?? ''

/** 装配人员名单 */
export const ASSEMBLERS = PEOPLE.filter((p) => p.role === '装配人员')

/** 报工归属：工序编号对应一位或两位装配人员 */
export const REPORT_OWNERS: Record<string, string[]> = {
  // 工单 26110005，九月完成
  '26110005-01': ['A01'],
  '26110005-02': ['A01'],
  '26110005-03': ['A02'],
  '26110005-04': ['A03'],
  '26110005-05': ['A02'],
  '26110005-06': ['A05'],
  '26110005-07': ['A04'],
  '26110005-08': ['A08'],
  '26110005-09': ['A06', 'A07'],
  '26110005-10': ['A10'],
  '26110005-11': ['A07'],
  // 工单 26110004，十月完成
  '26110004-01': ['A01'],
  '26110004-02': ['A02'],
  '26110004-03': ['A03'],
  '26110004-04': ['A01'],
  '26110004-05': ['A02'],
  '26110004-06': ['A04'],
  '26110004-07': ['A05'],
  '26110004-08': ['A09'],
  '26110004-09': ['A06', 'A07'],
  '26110004-10': ['A11'],
  '26110004-11': ['A06'],
  // 工单 26110001，十一月前四道已完成
  '26110001-01': ['A02'],
  '26110001-02': ['A01'],
  '26110001-03': ['A03'],
  '26110001-04': ['A01'],
}

/** 工序计件单价，整数分每件，同一工序所有人同价 */
export const PIECE_PRICE: Record<number, number> = {
  1: 180_000,
  2: 150_000,
  3: 120_000,
  4: 160_000,
  5: 260_000,
  6: 140_000,
  7: 150_000,
  8: 220_000,
  9: 320_000,
  10: 100_000,
  11: 180_000,
}

/** 日薪，整数分每天 */
export const DAY_WAGE: Record<string, number> = {
  A01: 13_000,
  A02: 12_000,
  A03: 10_000,
  A04: 13_000,
  A05: 10_000,
  A06: 13_000,
  A07: 10_000,
  A08: 12_000,
  A09: 12_000,
  A10: 13_000,
  A11: 10_000,
}

/** 出勤天数：九月、十月、十一月 */
export const ATTENDANCE: Record<string, [number, number, number]> = {
  A01: [22, 17, 8],
  A02: [21, 17, 8],
  A03: [22, 16, 8],
  A04: [22, 17, 8],
  A05: [20, 17, 7],
  A06: [22, 17, 8],
  A07: [22, 15, 8],
  A08: [21, 17, 8],
  A09: [22, 17, 7],
  A10: [22, 16, 8],
  A11: [21, 17, 8],
}

/** 阶梯绩效：月良品率与月产量同时达到，每件加成按档位计，从高档往低档依次判断，都不满足为未入档 */
export interface Tier {
  name: string
  /** 良品率下限，百分数 */
  minRate: number
  /** 月产量下限，件 */
  minQty: number
  /** 每件加成，整数分 */
  perPiece: number
}
export const TIERS: Tier[] = [
  { name: '一档', minRate: 90, minQty: 1, perPiece: 30_000 },
  { name: '二档', minRate: 60, minQty: 2, perPiece: 20_000 },
  { name: '三档', minRate: 40, minQty: 1, perPiece: 10_000 },
]
export const NO_TIER = '未入档'
export const NO_DATA_TIER = '无数据'

/** 师徒绩效：师傅按徒弟当月计件工资的百分之十加成 */
export const MENTOR_PERCENT = 10
/** 师傅对应徒弟，同班组 */
export const MENTORS: Record<string, string> = { A01: 'A03', A04: 'A05', A06: 'A07', A10: 'A11' }

export const yuan = (fen: number) => (fen / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export interface PayLine {
  reportId: string
  operationId: string
  at: string
  workOrderId: string
  machineNo: string
  stepNo: number
  stepName: string
  qty: number
  price: number
  amount: number
}

export interface PayStat {
  code: string
  team: string
  lines: PayLine[]
  /** 计件产量，件，也是良品数 */
  qty: number
  pieceWage: number
  days: number
  dayWage: number
  timeWage: number
  /** 不良品数，取自不良品记录 */
  bad: number
  /** 良品率，百分数保留一位小数，没有分母为 null */
  rate: number | null
  tier: string
  perPiece: number
  tierBonus: number
  /** 该人带的徒弟，没有为空 */
  apprentice: string
  apprenticeWage: number
  mentorBonus: number
  bonus: number
  total: number
}

/** 逐条报工归属到人：没有归属的报工单独返回 */
export function payLines(state: Pick<MesState, 'reports' | 'operations' | 'workOrders'>) {
  const byCode = new Map<string, PayLine[]>(ASSEMBLERS.map((p) => [p.code, []]))
  const orphans: string[] = []
  for (const r of state.reports) {
    const owners = REPORT_OWNERS[r.operationId]
    const op = state.operations.find((o) => o.id === r.operationId)
    if (!owners || !op) {
      orphans.push(r.id)
      continue
    }
    const wo = state.workOrders.find((w) => w.id === op.workOrderId)
    const price = PIECE_PRICE[op.stepNo] ?? 0
    for (const code of owners) {
      byCode.get(code)?.push({ reportId: r.id, operationId: r.operationId, at: r.at, workOrderId: op.workOrderId, machineNo: wo?.machineNo ?? '', stepNo: op.stepNo, stepName: op.name, qty: r.qty, price, amount: r.qty * price })
    }
  }
  return { byCode, orphans }
}

/** 某月某人的良品数、不良品数、良品率与阶梯档位 */
export function tierOf(good: number, bad: number): { rate: number | null; tier: string; perPiece: number } {
  const all = good + bad
  if (!all || !good) return { rate: all ? Math.round((good * 1000) / all) / 10 : null, tier: all ? NO_TIER : NO_DATA_TIER, perPiece: 0 }
  const rate = Math.round((good * 1000) / all) / 10
  // 用整数比较，避免小数边界误差
  const hit = TIERS.find((t) => good * 100 >= t.minRate * all && good >= t.minQty)
  return { rate, tier: hit?.name ?? NO_TIER, perPiece: hit?.perPiece ?? 0 }
}

/** 某月全部装配人员的工资与绩效 */
export function monthStats(state: Pick<MesState, 'reports' | 'operations' | 'workOrders'>, key: string): Map<string, PayStat> {
  const { byCode } = payLines(state)
  const mi = MONTHS.findIndex((m) => m.key === key)
  const out = new Map<string, PayStat>()
  for (const p of ASSEMBLERS) {
    const lines = (byCode.get(p.code) ?? []).filter((l) => l.at.slice(0, 7) === key)
    const qty = lines.reduce((s, l) => s + l.qty, 0)
    const pieceWage = lines.reduce((s, l) => s + l.amount, 0)
    const days = ATTENDANCE[p.code]?.[mi] ?? 0
    const dayWage = DAY_WAGE[p.code] ?? 0
    const bad = DEFECTS.filter((d) => d.byCode === p.code && d.at.slice(0, 7) === key).reduce((s, d) => s + d.qty, 0)
    const t = tierOf(qty, bad)
    out.set(p.code, {
      code: p.code,
      team: p.team,
      lines,
      qty,
      pieceWage,
      days,
      dayWage,
      timeWage: days * dayWage,
      bad,
      rate: t.rate,
      tier: t.tier,
      perPiece: t.perPiece,
      tierBonus: t.perPiece * qty,
      apprentice: MENTORS[p.code] ?? '',
      apprenticeWage: 0,
      mentorBonus: 0,
      bonus: 0,
      total: 0,
    })
  }
  // 师傅加成取徒弟当月计件工资的固定比例
  for (const s of out.values()) {
    if (!s.apprentice) continue
    s.apprenticeWage = out.get(s.apprentice)?.pieceWage ?? 0
    s.mentorBonus = Math.floor((s.apprenticeWage * MENTOR_PERCENT) / 100)
  }
  for (const s of out.values()) {
    s.bonus = s.tierBonus + s.mentorBonus
    s.total = s.pieceWage + s.timeWage + s.bonus
  }
  return out
}

/** 数据自检：归属与班组、不良品记录、报工记录互相对得上，返回所有不一致的说明 */
export function payProblems(state: MesState): string[] {
  const out: string[] = []
  const teamOfStep = (opId: string) => {
    const op = state.operations.find((o) => o.id === opId)
    const ws = state.workstations.find((s) => s.id === op?.workstationId)
    return state.teams.find((t) => t.id === ws?.team)?.name
  }
  for (const [opId, codes] of Object.entries(REPORT_OWNERS)) {
    const team = teamOfStep(opId)
    if (!team) out.push(`${opId} 没有对应工序或工位`)
    for (const c of codes) {
      const p = ASSEMBLERS.find((x) => x.code === c)
      if (!p) out.push(`${opId} 的 ${c} 不是装配人员`)
      else if (p.team !== team) out.push(`${opId} 的 ${c} 属于${p.team}，工位班组是${team}`)
    }
    if (!state.reports.some((r) => r.operationId === opId)) out.push(`${opId} 没有对应报工记录`)
  }
  for (const r of state.reports) if (!REPORT_OWNERS[r.operationId]) out.push(`报工 ${r.id} 没有归属`)
  for (const d of DEFECTS) {
    const opId = `${d.workOrderId}-${String(d.stepNo).padStart(2, '0')}`
    if (!REPORT_OWNERS[opId]?.includes(d.byCode)) out.push(`不良品 ${d.id} 的 ${d.byCode} 不在 ${opId} 的归属里`)
  }
  for (const [m, a] of Object.entries(MENTORS)) {
    const pm = ASSEMBLERS.find((p) => p.code === m)
    const pa = ASSEMBLERS.find((p) => p.code === a)
    if (!pm || !pa || pm.team !== pa.team) out.push(`师徒 ${m} 与 ${a} 不在同一班组`)
  }
  return out
}
