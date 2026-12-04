/*
 * 报表分析的取数：全部数字由共享记录算出（工单、工序、报工、不良品记录、人员），不随机、不编造趋势。
 * 班组取自工序所在工位的班组；没有分母的比率返回 null，由页面显示「无数据」。
 */
import { DEFECTS } from '../../data/defects'
import { personLabel, PEOPLE } from '../../data/people'
import type { MesState, Operation, Rules, WorkOrder } from '../../data/mes'

export interface Ctx {
  data: MesState
  rules: Rules
  today: string
}

export const pctValue = (n: number, d: number): number | null => (d > 0 ? Math.round((n / d) * 1000) / 10 : null)
export const pctText = (v: number | null) => (v === null ? '无数据' : `${v.toFixed(1)}%`)

const dayNum = (d: string) => Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000)
export const daysBetween = (from: string, to: string) => dayNum(to.slice(0, 10)) - dayNum(from.slice(0, 10))

/** 工序所在班组名称：取工序所在工位的班组 */
export function teamOfOp(c: Ctx, op: Operation): string {
  const ws = c.rules.station(op.workstationId)
  return ws ? c.rules.teamName(ws.team) : '未分配'
}

export function teamOfStation(c: Ctx, stationId: string): string {
  const ws = c.rules.station(stationId)
  return ws ? c.rules.teamName(ws.team) : '未分配'
}

interface ReportRow {
  at: string
  qty: number
  opId: string
  woId: string
  stepNo: number
  stepName: string
  team: string
}

/** 每条报工记录带上所属工序与班组 */
export function reportRows(c: Ctx): ReportRow[] {
  const ops = new Map(c.data.operations.map((o) => [o.id, o]))
  return c.data.reports.flatMap((r) => {
    const op = ops.get(r.operationId)
    return op ? [{ at: r.at, qty: r.qty, opId: op.id, woId: op.workOrderId, stepNo: op.stepNo, stepName: op.name, team: teamOfOp(c, op) }] : []
  })
}

/** 已完成工序的完成时间：取该工序最后一次报工时间 */
function completionTimes(c: Ctx): Map<string, string> {
  const done = new Set(c.data.operations.filter((o) => o.status === '已完成').map((o) => o.id))
  const out = new Map<string, string>()
  for (const r of c.data.reports) {
    if (!done.has(r.operationId)) continue
    const cur = out.get(r.operationId)
    if (!cur || r.at > cur) out.set(r.operationId, r.at)
  }
  return out
}

/* ---------- 生产简报 ---------- */

export function briefMetrics(c: Ctx) {
  const ov = c.rules.overview()
  const month = c.today.slice(0, 7)
  const monthDone = [...completionTimes(c).values()].filter((t) => t.slice(0, 7) === month).length
  const defectTotal = DEFECTS.reduce((s, d) => s + d.qty, 0)
  return [
    { label: '在制工单', unit: '张', value: ov.inProgress },
    { label: '待开工', unit: '张', value: ov.waiting },
    { label: '待检验', unit: '张', value: ov.toInspect },
    { label: '未关闭异常', unit: '条', value: ov.openExceptions },
    { label: '本月完成工序数', unit: '道', value: monthDone },
    { label: '不良品总数', unit: '件', value: defectTotal },
  ]
}

/** 当前工序：第一道未完成的工序；没有工序显示「未下达」 */
function currentStep(c: Ctx, w: WorkOrder): string {
  const ops = c.rules.opsOf(w.id)
  if (!ops.length) return '未下达'
  const cur = ops.find((o) => o.status !== '已完成')
  return cur ? `第${cur.stepNo}道 ${cur.name}` : '全部完成'
}

export function orderProgressRows(c: Ctx) {
  return c.data.workOrders.map((w) => {
    const p = c.rules.progress(w)
    return {
      id: w.id,
      machineNo: w.machineNo,
      status: w.status,
      done: p.done,
      total: p.total,
      ratio: p.total ? p.done / p.total : null,
      text: p.total ? `${p.done}/${p.total} 道` : '无数据',
      current: currentStep(c, w),
    }
  })
}

export function monthByTeam(c: Ctx) {
  const month = c.today.slice(0, 7)
  const done = completionTimes(c)
  const ops = new Map(c.data.operations.map((o) => [o.id, o]))
  const rows = c.data.teams.map((t) => ({ team: t.name, times: 0, qty: 0, steps: 0 }))
  const by = new Map(rows.map((r) => [r.team, r]))
  for (const r of reportRows(c)) {
    if (r.at.slice(0, 7) !== month) continue
    const row = by.get(r.team)
    if (row) {
      row.times += 1
      row.qty += r.qty
    }
  }
  for (const [opId, at] of done) {
    if (at.slice(0, 7) !== month) continue
    const op = ops.get(opId)
    const row = op && by.get(teamOfOp(c, op))
    if (row) row.steps += 1
  }
  const total = { team: '合计', times: rows.reduce((s, r) => s + r.times, 0), qty: rows.reduce((s, r) => s + r.qty, 0), steps: rows.reduce((s, r) => s + r.steps, 0) }
  return { rows, total, month }
}

/* ---------- 产量统计 ---------- */

export type OutputBy = '按班组' | '按工序'
export type OutputScope = '全部' | '本月'

export function outputRows(c: Ctx, by: OutputBy, scope: OutputScope) {
  const month = c.today.slice(0, 7)
  const rows = reportRows(c).filter((r) => scope === '全部' || r.at.slice(0, 7) === month)
  const base =
    by === '按班组'
      ? c.data.teams.map((t) => ({ name: t.name, times: 0, qty: 0 }))
      : (c.data.routes[0]?.steps ?? []).map((s) => ({ name: `第${s.no}道 ${s.name}`, times: 0, qty: 0 }))
  const map = new Map(base.map((b) => [b.name, b]))
  for (const r of rows) {
    const row = map.get(by === '按班组' ? r.team : `第${r.stepNo}道 ${r.stepName}`)
    if (row) {
      row.times += 1
      row.qty += r.qty
    }
  }
  // 班组之间比较大小，按完成数降序；工序保持作业顺序
  const list = by === '按班组' ? [...base].sort((a, b) => b.qty - a.qty) : base
  return { rows: list, total: base.reduce((s, r) => s + r.qty, 0), records: rows.length }
}

/* ---------- 不良品柏拉图 ---------- */

export type ParetoBy = '不良品项' | '工序' | '班组'

export interface ParetoItem {
  name: string
  qty: number
  share: number
  cum: number
  key: boolean
}

export function pareto(c: Ctx, by: ParetoBy) {
  const groups = new Map<string, number>()
  for (const d of DEFECTS) {
    const name = by === '不良品项' ? d.item : by === '工序' ? `第${d.stepNo}道 ${d.stepName}` : teamOfStation(c, d.stationId)
    groups.set(name, (groups.get(name) ?? 0) + d.qty)
  }
  const total = [...groups.values()].reduce((s, n) => s + n, 0)
  // 数量相同的项保持首次出现的先后，结果可复现
  const sorted = [...groups.entries()].sort((a, b) => b[1] - a[1])
  const items: ParetoItem[] = []
  let acc = 0
  let reached = false
  for (const [name, qty] of sorted) {
    acc += qty
    // 累计占比首次达到百分之八十的项为止，都是重点项
    const key = !reached
    if (acc * 5 >= total * 4) reached = true
    items.push({ name, qty, share: Math.round((qty / total) * 1000) / 10, cum: Math.round((acc / total) * 1000) / 10, key })
  }
  const keys = items.filter((i) => i.key)
  return { items, total, keys, keyShare: keys.length ? keys[keys.length - 1].cum : null }
}

/* ---------- 工人效率 ---------- */

export interface WorkerRow {
  code: string
  label: string
  team: string
  done: number
  good: number
  bad: number
  rate: number | null
}

/** 把班组的合计按人数平均分摊并取整，余数按工号先后各加一，分摊后总数不变 */
function split(total: number, n: number): number[] {
  if (!n) return []
  const base = Math.floor(total / n)
  const rest = total - base * n
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0))
}

export function efficiency(c: Ctx): WorkerRow[] {
  const ops = c.data.operations.filter((o) => o.status === '已完成')
  const doneBy = new Map<string, number>()
  for (const o of ops) doneBy.set(teamOfOp(c, o), (doneBy.get(teamOfOp(c, o)) ?? 0) + 1)
  const goodBy = new Map<string, number>()
  for (const r of reportRows(c)) goodBy.set(r.team, (goodBy.get(r.team) ?? 0) + r.qty)

  const out: WorkerRow[] = []
  for (const t of c.data.teams) {
    const members = PEOPLE.filter((p) => p.role === '装配人员' && p.team === t.name).sort((a, b) => a.code.localeCompare(b.code))
    const done = split(doneBy.get(t.name) ?? 0, members.length)
    const good = split(goodBy.get(t.name) ?? 0, members.length)
    members.forEach((p, i) => {
      const bad = DEFECTS.filter((d) => d.byCode === p.code).reduce((s, d) => s + d.qty, 0)
      out.push({ code: p.code, label: personLabel(p.code), team: t.name, done: done[i], good: good[i], bad, rate: pctValue(bad, good[i] + bad) })
    })
  }
  return out.sort((a, b) => a.code.localeCompare(b.code))
}

/* ---------- 在制品 ---------- */

export interface WipRow {
  machineNo: string
  woId: string
  stationId: string
  station: string
  stage: number
  stageText: string
  done: number
  total: number
  state: '作业中' | '已暂停' | '等待开工' | '等待检验'
  days: number
}

export function wipRows(c: Ctx): WipRow[] {
  const out: WipRow[] = []
  for (const w of c.data.workOrders) {
    if (!['进行中', '待检验'].includes(w.status)) continue
    const loc = c.rules.location(w)
    if (!loc) continue
    const ops = c.rules.opsOf(w.id)
    const cur = ops.find((o) => o.status !== '已完成')
    const p = c.rules.progress(w)
    const times = c.data.reports.filter((r) => ops.some((o) => o.id === r.operationId)).map((r) => r.at)
    const lastDone = times.sort().slice(-1)[0] ?? ''
    // 停留起点：作业中取工序开工时间，其余取最近一次工序完成时间
    const since = cur && cur.status !== '未开始' && cur.startedAt ? cur.startedAt : lastDone || w.createdAt
    out.push({
      machineNo: w.machineNo,
      woId: w.id,
      stationId: loc.stationId,
      station: c.rules.station(loc.stationId)?.name ?? '—',
      stage: loc.stage,
      stageText: cur ? `第${cur.stepNo}道 ${cur.name}` : '全部完成',
      done: p.done,
      total: p.total,
      state: w.status === '待检验' ? '等待检验' : cur?.status === '已暂停' ? '已暂停' : cur?.status === '进行中' ? '作业中' : '等待开工',
      days: Math.max(0, daysBetween(since, c.today)),
    })
  }
  return out
}
