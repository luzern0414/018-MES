/*
 * 检验模板的本地版本：编辑后保存的新版本写进浏览器本地存储 dk.basic.templates.v1，不改 MES 仓库。
 * 每次保存都是新版本，历史版本保留；已下达工单的固定版本在工单里，不受这里影响。
 * 读取失败回退到 MES 里的初始资料；写入前先探测并读回，失败回滚并给出原因。
 */
import type { InspItem, Template } from '../../data/mes'

const KEY = 'dk.basic.templates.v1'

export interface TemplateVersion {
  id: string
  name: string
  version: number
  items: InspItem[]
  at: string
  byRole: string
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

const validItem = (x: unknown): x is InspItem => {
  const i = x as InspItem
  return !!i && typeof i.id === 'string' && typeof i.name === 'string' && typeof i.unit === 'string' && typeof i.lower === 'number' && typeof i.upper === 'number' && typeof i.required === 'boolean'
}
const validVersion = (x: unknown): x is TemplateVersion => {
  const v = x as TemplateVersion
  return !!v && typeof v.id === 'string' && typeof v.name === 'string' && Number.isInteger(v.version) && Array.isArray(v.items) && v.items.every(validItem) && typeof v.at === 'string' && typeof v.byRole === 'string'
}

/** 读取已保存的版本；没有保存、内容损坏或浏览器禁用存储都回退为空 */
export function readSaved(): TemplateVersion[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const data = JSON.parse(raw)
    return Array.isArray(data?.versions) ? data.versions.filter(validVersion) : []
  } catch {
    return []
  }
}

/** 每个编号取最高版本：MES 初始资料与本地保存的版本合并 */
export function currentTemplates(base: Template[]): Template[] {
  const best = new Map<string, Template>(base.map((t) => [t.id, clone(t)]))
  for (const v of readSaved()) {
    const cur = best.get(v.id)
    if (!cur || v.version > cur.version) best.set(v.id, { id: v.id, name: v.name, version: v.version, items: clone(v.items) })
  }
  return [...best.values()]
}

/** 某份模板的全部版本，新的在前；初始资料没有保存时间 */
export function versionsOf(id: string, base: Template[]): Array<{ version: number; at: string; byRole: string; itemCount: number; name: string }> {
  const out = readSaved()
    .filter((v) => v.id === id)
    .map((v) => ({ version: v.version, at: v.at, byRole: v.byRole, itemCount: v.items.length, name: v.name }))
  const b = base.find((t) => t.id === id)
  if (b && !out.some((v) => v.version === b.version)) out.push({ version: b.version, at: '', byRole: '', itemCount: b.items.length, name: b.name })
  return out.sort((x, y) => y.version - x.version)
}

/** 保存为新版本，返回错误说明；空串表示成功。写入后读回比对，不一致则恢复原内容 */
export function saveVersion(draft: { id: string; name: string; items: InspItem[] }, base: Template[], at: string, byRole: string): string {
  const prev = (() => {
    try {
      return localStorage.getItem(KEY)
    } catch {
      return null
    }
  })()
  try {
    const probe = KEY + '.probe'
    localStorage.setItem(probe, '1')
    const ok = localStorage.getItem(probe) === '1'
    localStorage.removeItem(probe)
    if (!ok) return '读回的内容与写入不一致'
  } catch (e) {
    return (e as Error).name === 'QuotaExceededError' ? '浏览器存储空间已满' : '浏览器禁用了本地存储'
  }
  const cur = currentTemplates(base).find((t) => t.id === draft.id)
  const version = (cur?.version ?? 0) + 1
  const next = [...readSaved(), { id: draft.id, name: draft.name, version, items: clone(draft.items), at, byRole }]
  const text = JSON.stringify({ versions: next })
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
