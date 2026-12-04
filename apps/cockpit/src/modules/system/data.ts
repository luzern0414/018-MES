/*
 * 系统配置的取数：部门、用户、工厂来自共享组织与人员资料，操作日志取 MES 事件记录，
 * 消息中心的消息全部由业务规则派生，已读状态存浏览器本地存储 dk.system.messages.v1。
 */
import { DEPTS } from '../../data/org'
import { PEOPLE, personLabel } from '../../data/people'
import type { MesState, Rules } from '../../data/mes'

export interface Ctx {
  data: MesState
  rules: Rules
  today: string
}

/* ---------- 部门 ---------- */

/** 部门的创建时间与创建人是模块内固定值，落在样例的起始之前，部门资料本身不随操作变化 */
const DEPT_CREATED: Record<string, string> = {
  '01': '2026-09-01 08:30',
  '02': '2026-09-01 08:40',
  '02.01': '2026-09-01 08:50',
  '02.02': '2026-09-01 08:51',
  '02.03': '2026-09-01 08:52',
  '02.04': '2026-09-01 08:53',
  '02.05': '2026-09-01 08:54',
  '03': '2026-09-01 09:00',
  '04': '2026-09-01 09:10',
  '05': '2026-09-01 09:20',
  '06': '2026-09-01 09:30',
  '07': '2026-09-01 09:40',
  '08': '2026-09-01 09:50',
  '09': '2026-09-01 10:00',
  '10': '2026-09-01 10:10',
}
const DEPT_CREATOR = personLabel('M01')

export function departmentRows() {
  return DEPTS.map((d) => {
    const users = PEOPLE.filter((p) => p.dept === d.name)
    const createdAt = DEPT_CREATED[d.code] ?? '2026-09-01 08:30'
    return {
      code: d.code,
      name: d.name,
      parent: DEPTS.find((x) => x.code === d.parent)?.name ?? '',
      users: users.length,
      userNames: users.map((p) => personLabel(p.code)).join('、'),
      createdAt,
      creator: DEPT_CREATOR,
      updatedAt: createdAt,
    }
  })
}

/* ---------- 用户 ---------- */

export function userRows(teamNames: string[]) {
  return PEOPLE.map((p) => ({
    code: p.code,
    label: personLabel(p.code),
    role: p.role,
    dept: p.dept,
    // 只有生产班组才有班组，职能部门的人员没有班组
    team: teamNames.includes(p.team) ? p.team : '',
    status: '启用',
  }))
}

/* ---------- 消息 ---------- */

export type MsgCategory = '逾期预警' | '异常待处理' | '缺料提醒' | '待检验提醒'
export const MSG_CATEGORIES: MsgCategory[] = ['逾期预警', '异常待处理', '缺料提醒', '待检验提醒']

export interface Msg {
  id: string
  category: MsgCategory
  title: string
  content: string
  at: string
  to: string
  entry: string
}

/** 由规则派生的消息：逾期预警、未关闭异常、缺料提醒、待检验提醒；条件消失后消息随之消失 */
export function deriveMessages(c: Ctx): Msg[] {
  const R = c.rules
  const out: Msg[] = []

  for (const w of c.data.workOrders) {
    const d = R.delay(w, c.today)
    if (!d) continue
    const date = d.kind === '逾期' ? w.planEnd : w.planStart
    out.push({
      id: `delay:${w.id}`,
      category: '逾期预警',
      title: `工单 ${w.id} ${d.kind === '逾期' ? '已逾期' : '未按期开工'} ${d.days} 天`,
      content: `整机 ${w.machineNo}，计划${d.kind === '逾期' ? '结束' : '开始'}日期 ${date}，工单${w.status}`,
      at: date,
      to: `/production/orders/${w.id}`,
      entry: `工单 ${w.id}`,
    })
  }

  for (const e of R.openEx()) {
    out.push({
      id: `ex:${e.id}`,
      category: '异常待处理',
      title: `${e.kind}异常 ${e.id} ${e.status}`,
      content: `${e.description}，${e.impact}`,
      at: e.createdAt,
      to: `/quality/exceptions?q=${e.id}`,
      entry: `异常 ${e.id}`,
    })
  }

  // 进行中与待开工的工单，下一道未开始的工序缺关键件时提醒
  for (const w of c.data.workOrders) {
    if (!['进行中', '待开工'].includes(w.status)) continue
    const next = R.opsOf(w.id).find((o) => o.status === '未开始')
    if (!next) continue
    const miss = R.missing(next.id)
    if (!miss.length) continue
    out.push({
      id: `kit:${next.id}`,
      category: '缺料提醒',
      title: `工单 ${w.id} 第${next.stepNo}道工序缺料`,
      content: `${next.name}缺少${miss.join('、')}，整机 ${w.machineNo}`,
      at: R.timeline(w.machineNo)[0]?.at ?? w.createdAt,
      to: `/production/orders/${w.id}`,
      entry: `工单 ${w.id}`,
    })
  }

  for (const w of c.data.workOrders) {
    if (w.status !== '待检验') continue
    const p = R.progress(w)
    out.push({
      id: `insp:${w.id}`,
      category: '待检验提醒',
      title: `整机 ${w.machineNo} 待检验`,
      content: `工单 ${w.id} 的 ${p.total} 道工序已全部完成，检验状态${R.inspectionState(w) ?? '待检'}`,
      at: R.timeline(w.machineNo)[0]?.at ?? w.createdAt,
      to: `/production/orders/${w.id}`,
      entry: `工单 ${w.id}`,
    })
  }

  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id.localeCompare(b.id)))
}

/* ---------- 已读状态：dk.system.messages.v1 ---------- */

const KEY = 'dk.system.messages.v1'

export function readIds(): string[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return Array.isArray(data?.read) ? data.read.filter((x: unknown): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** 写入已读编号，返回错误说明，空串表示成功；写入前先探测，写入后读回，失败恢复原内容 */
export function writeIds(ids: string[]): string {
  let prev: string | null = null
  try {
    prev = localStorage.getItem(KEY)
    const probe = KEY + '.probe'
    localStorage.setItem(probe, '1')
    const ok = localStorage.getItem(probe) === '1'
    localStorage.removeItem(probe)
    if (!ok) return '读回的内容与写入不一致'
  } catch (e) {
    return (e as Error).name === 'QuotaExceededError' ? '浏览器存储空间已满' : '浏览器禁用了本地存储'
  }
  const text = JSON.stringify({ read: [...new Set(ids)] })
  try {
    localStorage.setItem(KEY, text)
    if (localStorage.getItem(KEY) !== text) throw new Error('写入后读回的内容不一致')
    return ''
  } catch (e) {
    try {
      if (prev === null) localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, prev)
    } catch {
      /* 恢复失败时保持现状，错误说明仍然返回 */
    }
    return (e as Error).name === 'QuotaExceededError' ? '浏览器存储空间已满' : (e as Error).message || '保存失败'
  }
}
