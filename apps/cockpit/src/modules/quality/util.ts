import { PEOPLE } from '../../data/people'
import type { ExStatus, Inspection, InspState, OpStatus, WoStatus } from '../../data/mes'
import type { Tone } from '../../framework/types'

/* 质量模块共用的小工具：显示文字、状态色调、复检链计算。业务规则仍在仓库里，这里只做展示用的整理。 */

const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一']
export const cn = (n: number) => CN[n] ?? String(n)
/** 工序显示：第九道 初调与精度调试 */
export const stepText = (no: number, name: string) => `第${CN[no] ?? no}道 ${name}`
export const stepShort = (no: number) => `第${CN[no] ?? no}道`

/** 角色加虚拟工号：取该角色的第一位虚拟人员，与仓库里记录操作人的写法一致 */
export const actorOf = (role: string) => {
  const p = PEOPLE.find((x) => x.role === role)
  return p ? `${p.role} ${p.code}` : role
}

/** 读数、上下限：保持录入时的写法，不四舍五入 */
export const num = (n: number | null | undefined) => {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  const s = String(n)
  return /e/i.test(s) ? n.toFixed(6).replace(/0+$/, '') : s
}
export const rangeText = (lower: number, upper: number) => `${num(lower)} 至 ${num(upper)}`

export const RESULT_TONE: Record<string, Tone> = { 合格: 'run', 不合格: 'fault', 缺项: 'idle' }
export const EX_TONE: Record<ExStatus, Tone> = { 待处理: 'fault', 处理中: 'maint', 待复核: 'info', 已关闭: 'run' }
export const KIND_TONE: Record<string, Tone> = { 设备: 'info', 缺料: 'maint', 质量: 'fault' }
export const STATE_TONE: Record<InspState, Tone> = { 待检: 'idle', 检验中: 'info', 合格: 'run', 不合格: 'fault' }
export const OP_TONE: Record<OpStatus, Tone> = { 未开始: 'idle', 进行中: 'info', 已暂停: 'maint', 已完成: 'run' }
export const WO_TONE: Record<WoStatus, Tone> = { 草稿: 'idle', 待开工: 'info', 进行中: 'run', 待检验: 'maint', 已完成: 'run' }

/*
 * 复检链。每次复检用 parentId 指向上一条不合格记录，原记录与原读数保留不动。
 * 仓库的上限判断是：从被复检的记录一路向上数到原检验，条数达到 3 就不再新增复检，转生产主管决定。
 */
export const CHAIN_LIMIT = 3

export const depthOf = (list: Inspection[], rec: Inspection) => {
  let n = 0
  for (let cur: Inspection | undefined = rec; cur; cur = list.find((i) => i.id === cur!.parentId)) n += 1
  return n
}
export const rootOf = (list: Inspection[], rec: Inspection) => {
  let cur = rec
  for (let p = list.find((i) => i.id === cur.parentId); p; p = list.find((i) => i.id === cur.parentId)) cur = p
  return cur
}
/** 同一条复检链上的全部记录：从原检验起按先后排列 */
export const chainOf = (list: Inspection[], rec: Inspection) => {
  const root = rootOf(list, rec)
  const out: Inspection[] = [root]
  for (let next = list.find((i) => i.parentId === root.id); next; next = list.find((i) => i.parentId === next!.id)) out.push(next)
  return out
}
export const childOf = (list: Inspection[], id: string) => list.find((i) => i.parentId === id)

/** 这条记录还能不能新增复检；不能时给出原因 */
export function recheckState(list: Inspection[], rec: Inspection): { ok: boolean; reason: string } {
  if (rec.result !== '不合格') return { ok: false, reason: '只有不合格的检验可以复检' }
  const child = childOf(list, rec.id)
  if (child) return { ok: false, reason: `已有复检 ${child.id}` }
  const d = depthOf(list, rec)
  if (d >= CHAIN_LIMIT) return { ok: false, reason: `同一不合格项已检验 ${d} 次仍不合格，已转生产主管决定，不再新增复检` }
  return { ok: true, reason: '' }
}
