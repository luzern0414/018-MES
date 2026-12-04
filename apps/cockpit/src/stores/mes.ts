import { defineStore } from 'pinia'
import { computed, ref, shallowRef, triggerRef } from 'vue'
import {
  createRules,
  loadState,
  seedState,
  STORAGE_PREFIX,
  todayString,
  type ExKind,
  type InspItem,
  type MesState,
  type Operation,
  type Reading,
  type Template,
  type WorkOrder,
} from '../data/mes'

/*
 * 共享 MES 仓库：所有页面与三维孪生读同一份记录。
 * 写操作规则移植自 MES 前端设计阶段已批准的原型：先在副本上改，成功后整体写回浏览器本地存储，
 * 任何一步失败都回滚并给出原因。保存位置与原型相同（键名前缀 mes.v1.），样例按一机一单组织。
 */

type Names = Exclude<keyof MesState, never>
const COLLECTIONS: Names[] = ['products', 'reports', 'routes', 'templates', 'materials', 'boms', 'workstations', 'teams', 'workOrders', 'operations', 'issues', 'inspections', 'exceptions', 'events']
const SCHEMA = 3

export const ROLES = ['计划员', '生产主管', '装配人员', '物料人员', '设备人员', '质量人员', '工艺人员', '异常处理人'] as const
export type Role = (typeof ROLES)[number]
const CODE: Record<Role, string> = { 计划员: 'P01', 生产主管: 'M01', 装配人员: 'A01', 物料人员: 'W01', 设备人员: 'E01', 质量人员: 'Q01', 工艺人员: 'T01', 异常处理人: 'H01' }

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const pad = (n: number, w = 2) => String(n).padStart(w, '0')
export const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
const nextId = (list: Array<{ id: string }>, prefix: string, w: number) => prefix + pad(list.reduce((m, x) => Math.max(m, parseInt(String(x.id).replace(/\D/g, ''), 10) || 0), 0) + 1, w)

export interface WorkOrderForm {
  id: string
  machineNo: string
  qty: number
  planStart: string
  planEnd: string
  priority: WorkOrder['priority']
}
export interface ExceptionForm {
  kind: ExKind
  workOrderId: string
  workstationId: string
  description: string
  impact: string
  blocking: boolean
  handler: string
}

export const useMesStore = defineStore('mes', () => {
  const data = shallowRef<MesState>(loadState())
  const role = ref<Role>((() => {
    try {
      const r = JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'meta') ?? 'null')?.role
      return (ROLES as readonly string[]).includes(r) ? (r as Role) : '计划员'
    } catch {
      return '计划员'
    }
  })())
  const today = ref(todayString())
  const saveError = ref('')
  const rules = computed(() => createRules(data.value))

  const onStorage = (e: StorageEvent) => {
    if (e.key && e.key.startsWith(STORAGE_PREFIX)) data.value = loadState()
  }
  window.addEventListener('storage', onStorage)
  window.setInterval(() => (today.value = todayString()), 60_000)

  const actor = () => `${role.value} ${CODE[role.value]}`

  /* ---------- 本地保存 ---------- */
  const probe = () => {
    try {
      const k = STORAGE_PREFIX + 'probe'
      localStorage.setItem(k, '1')
      const ok = localStorage.getItem(k) === '1'
      localStorage.removeItem(k)
      return ok ? '' : '读回的内容与写入不一致'
    } catch (e) {
      return (e as Error).name === 'QuotaExceededError' ? '浏览器存储空间已满' : '浏览器禁用了本地存储'
    }
  }
  const hasSaved = () => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'meta') ?? 'null')?.schema === SCHEMA
    } catch {
      return false
    }
  }
  function persist(names: Names[]) {
    const bad = probe()
    if (bad) throw new Error(bad)
    // 第一次写入时整套样例一起落盘，原型与驾驶舱才能读到完整记录
    const all = hasSaved() ? names : COLLECTIONS
    try {
      all.forEach((n) => localStorage.setItem(STORAGE_PREFIX + n, JSON.stringify(data.value[n])))
      localStorage.setItem(STORAGE_PREFIX + 'meta', JSON.stringify({ schema: SCHEMA, role: role.value, savedAt: stamp() }))
      all.forEach((n) => {
        if (localStorage.getItem(STORAGE_PREFIX + n) !== JSON.stringify(data.value[n])) throw new Error('写入后读回的内容不一致')
      })
    } catch (e) {
      throw new Error((e as Error).name === 'QuotaExceededError' ? '浏览器存储空间已满' : (e as Error).message || '保存失败')
    }
  }
  function commit(names: Names[], mutate: (st: MesState) => void) {
    const st = data.value
    const backup = Object.fromEntries(names.map((n) => [n, clone(st[n])])) as Record<string, unknown>
    try {
      mutate(st)
      persist(names)
      saveError.value = ''
    } catch (e) {
      names.forEach((n) => ((st as unknown as Record<string, unknown>)[n] = backup[n]))
      saveError.value = (e as Error).message
      throw e
    } finally {
      triggerRef(data)
    }
  }
  const guard = (fn: () => void): string[] => {
    try {
      fn()
      return []
    } catch (e) {
      return [(e as Error).message]
    }
  }
  const addEvent = (st: MesState, e: { machineNo: string; objectType: string; objectId: string; action: string; detail: string }) =>
    st.events.unshift({ id: 'V' + pad(st.events.length + 1, 5), at: stamp(), actor: actor(), ...e })
  const machineOf = (st: MesState, wid: string) => st.workOrders.find((w) => w.id === wid)?.machineNo ?? ''

  function setRole(r: Role) {
    role.value = r
  }

  /** 恢复初始样例：只重置本应用的演示记录 */
  function reset(): string[] {
    return guard(() => {
      const bad = probe()
      if (bad) throw new Error(bad)
      const fresh = seedState()
      const backup = clone(data.value)
      try {
        COLLECTIONS.forEach((n) => ((data.value as unknown as Record<string, unknown>)[n] = fresh[n]))
        persist(COLLECTIONS)
        addEvent(data.value, { machineNo: '', objectType: '数据', objectId: '初始样例', action: '恢复初始样例', detail: '' })
        persist(['events'])
      } catch (e) {
        data.value = backup
        throw e
      } finally {
        triggerRef(data)
      }
    })
  }

  /* ---------- 工单 ---------- */
  function validateWorkOrder(d: WorkOrderForm, id?: string): Record<string, string> | null {
    const e: Record<string, string> = {}
    const st = data.value
    if (!d.id || !/^\d{6,10}$/.test(d.id)) e.id = '工单号由六到十位数字组成'
    else if (st.workOrders.some((w) => w.id === d.id && w.id !== id)) e.id = '工单号已被使用'
    // 整机编号由型号代码、年份和四位流水号组成，例如 JM5-2026-0012
    if (!d.machineNo || !/^[A-Z0-9]{2,6}-\d{4}-\d{4}$/.test(d.machineNo)) e.machineNo = '整机编号由型号代码、年份和四位流水号组成，例如 JM5-2026-0012'
    else if (st.workOrders.some((w) => w.machineNo === d.machineNo && w.id !== id)) e.machineNo = '整机编号已被其他工单使用'
    if (!(Number.isInteger(d.qty) && d.qty > 0)) e.qty = '数量须为正整数'
    if (!d.planStart) e.planStart = '请选择开始日期'
    if (!d.planEnd) e.planEnd = '请选择结束日期'
    if (d.planStart && d.planEnd && d.planEnd < d.planStart) e.planEnd = '结束日期不得早于开始日期'
    return Object.keys(e).length ? e : null
  }
  function saveWorkOrder(d: WorkOrderForm, id?: string): string[] {
    return guard(() =>
      commit(['workOrders', 'events'], (st) => {
        if (id) {
          const w = st.workOrders.find((x) => x.id === id)!
          if (w.status !== '草稿') throw new Error('已下达的工单不能修改整机编号和数量')
          Object.assign(w, { machineNo: d.machineNo, qty: d.qty, planStart: d.planStart, planEnd: d.planEnd, priority: d.priority })
          addEvent(st, { machineNo: w.machineNo, objectType: '工单', objectId: w.id, action: '修改工单', detail: '' })
        } else {
          st.workOrders.unshift({ id: d.id, machineNo: d.machineNo, productId: 'P1', qty: d.qty, planStart: d.planStart, planEnd: d.planEnd, priority: d.priority, status: '草稿', assignments: {}, snapshot: null, createdAt: stamp() })
          addEvent(st, { machineNo: d.machineNo, objectType: '工单', objectId: d.id, action: '新增工单', detail: '' })
        }
      }),
    )
  }
  /** 同工位在同一时期有其他待开工或进行中工单时给出冲突说明 */
  function overlap(w: WorkOrder, assignments: Record<string, string>): string[] {
    const R = rules.value
    const out: string[] = []
    Object.values(assignments).forEach((sid) =>
      data.value.workOrders.forEach((o) => {
        if (o.id === w.id || !['待开工', '进行中'].includes(o.status)) return
        if (Object.values(o.assignments || {}).includes(sid) && o.planStart <= w.planEnd && o.planEnd >= w.planStart) out.push(`工位 ${R.station(sid)?.name} 与工单 ${o.id} 的计划日期重叠`)
      }),
    )
    return [...new Set(out)]
  }
  function release(wid: string, assignments: Record<string, string>): string[] {
    const st0 = data.value
    const w = st0.workOrders.find((x) => x.id === wid)!
    const issues: string[] = []
    if (!w.planStart || !w.planEnd) issues.push('日期不完整')
    if (w.status !== '草稿') issues.push('只有草稿工单可以下达')
    st0.routes[0].steps.forEach((s) => {
      if (!assignments[s.no]) issues.push(`第${s.no}道工序没有分配工位`)
    })
    issues.push(...overlap(w, assignments))
    if (issues.length) return issues
    return guard(() =>
      commit(['workOrders', 'operations', 'events'], (st) => {
        const ww = st.workOrders.find((x) => x.id === wid)!
        ww.assignments = clone(assignments)
        ww.status = '待开工'
        ww.snapshot = { routeVersion: st.routes[0].version, templateVersion: st.templates[0].version, route: clone(st.routes[0]), template: clone(st.templates[0]) }
        ww.snapshot.route.steps.forEach((s) =>
          st.operations.push({ id: `${wid}-${pad(s.no)}`, workOrderId: wid, stepNo: s.no, name: s.name, status: '未开始', workstationId: assignments[s.no], plannedQty: ww.qty, reportedQty: 0, pauseReason: '', startedAt: '' }),
        )
        addEvent(st, { machineNo: ww.machineNo, objectType: '工单', objectId: wid, action: '下达工单', detail: `固定资料版本 ${ww.snapshot.routeVersion}` })
      }),
    )
  }
  /** 确认完工：缺项逐条返回 */
  function complete(wid: string): string[] {
    const gaps = rules.value.completionGaps(wid)
    if (gaps.length) return gaps
    return guard(() =>
      commit(['workOrders', 'events'], (st) => {
        const w = st.workOrders.find((x) => x.id === wid)!
        w.status = '已完成'
        w.completedAt = stamp()
        addEvent(st, { machineNo: w.machineNo, objectType: '工单', objectId: wid, action: '确认完工', detail: '' })
      }),
    )
  }

  /* ---------- 装配作业 ---------- */
  const syncOrderStatus = (st: MesState, wid: string) => {
    const w = st.workOrders.find((x) => x.id === wid)!
    const ops = st.operations.filter((o) => o.workOrderId === wid)
    if (w.status === '待开工' && ops.some((o) => o.status !== '未开始')) w.status = '进行中'
    if (w.status === '进行中' && ops.every((o) => o.status === '已完成')) w.status = '待检验'
  }
  function start(opId: string): string[] {
    const gaps = rules.value.startConditions(opId).filter((c) => !c.ok)
    if (gaps.length) return gaps.map((g) => `${g.name}：${g.reason}`)
    return guard(() =>
      commit(['operations', 'workOrders', 'events'], (st) => {
        const o = st.operations.find((x) => x.id === opId)!
        if (o.status !== '未开始') throw new Error(`该工序已经${o.status}`)
        o.status = '进行中'
        o.startedAt = stamp()
        syncOrderStatus(st, o.workOrderId)
        addEvent(st, { machineNo: machineOf(st, o.workOrderId), objectType: '工序', objectId: opId, action: '开工', detail: o.name })
      }),
    )
  }
  function pause(opId: string, reason: string): string[] {
    if (!reason || !reason.trim()) return ['暂停原因必填']
    return guard(() =>
      commit(['operations', 'events'], (st) => {
        const o = st.operations.find((x) => x.id === opId)!
        if (o.status !== '进行中') throw new Error('只有进行中的工序可以暂停')
        o.status = '已暂停'
        o.pauseReason = reason.trim()
        addEvent(st, { machineNo: machineOf(st, o.workOrderId), objectType: '工序', objectId: opId, action: '暂停', detail: reason.trim() })
      }),
    )
  }
  function resume(opId: string): string[] {
    const gaps = rules.value.startConditions(opId).filter((c) => !c.ok)
    if (gaps.length) return gaps.map((g) => `${g.name}：${g.reason}`)
    return guard(() =>
      commit(['operations', 'events'], (st) => {
        const o = st.operations.find((x) => x.id === opId)!
        if (o.status !== '已暂停') throw new Error('只有已暂停的工序可以恢复')
        o.status = '进行中'
        o.pauseReason = ''
        addEvent(st, { machineNo: machineOf(st, o.workOrderId), objectType: '工序', objectId: opId, action: '恢复', detail: o.name })
      }),
    )
  }
  /** 报工：本次数量大于 0，累计不超过计划，同一请求编号只记一次 */
  function report(opId: string, qty: number, requestId: string): string[] {
    const o = data.value.operations.find((x) => x.id === opId)!
    if (o.status !== '进行中') return ['只能对进行中的工序报工']
    if (!(Number.isInteger(qty) && qty > 0)) return ['本次数量须大于 0']
    if (o.reportedQty + qty > o.plannedQty) return [`累计不能超过计划数量，还可报 ${o.plannedQty - o.reportedQty}`]
    if (data.value.reports.some((r) => r.requestId === requestId)) return []
    return guard(() =>
      commit(['reports', 'operations', 'workOrders', 'events'], (st) => {
        const op = st.operations.find((x) => x.id === opId)!
        st.reports.push({ id: nextId(st.reports, 'B', 5), requestId, operationId: opId, qty, at: stamp(), byRole: role.value })
        op.reportedQty += qty
        if (op.reportedQty >= op.plannedQty) op.status = '已完成'
        syncOrderStatus(st, op.workOrderId)
        addEvent(st, { machineNo: machineOf(st, op.workOrderId), objectType: '工序', objectId: opId, action: '报工', detail: `本次 ${qty}` })
      }),
    )
  }

  /* ---------- 物料 ---------- */
  function issue(workOrderId: string, materialId: string, qty: number, machineNo: string, requestId: string): string[] {
    const row = rules.value.shortage(workOrderId).find((s) => s.materialId === materialId)
    if (!row) return ['不存在的物料不能领用']
    if (!(Number.isInteger(qty) && qty > 0)) return ['领料数量须大于 0']
    if (qty > row.remain) return [`超过剩余需求 ${row.remain}`]
    if (qty > row.available) return [`超过可用量 ${row.available}`]
    if (row.keyPart && !machineNo) return ['关键件必须选择归属整机']
    if (data.value.issues.some((i) => i.id === requestId)) return []
    return guard(() =>
      commit(['issues', 'materials', 'events'], (st) => {
        st.issues.push({ id: nextId(st.issues, 'L', 4), workOrderId, materialId, qty, machineNo: machineNo || '', at: stamp(), by: actor() })
        st.materials.find((m) => m.id === materialId)!.stock -= qty
        addEvent(st, { machineNo: machineNo || '', objectType: '物料', objectId: materialId, action: '领料', detail: `${row.name} ${qty}${row.unit}` })
      }),
    )
  }

  /* ---------- 质量 ---------- */
  /** 判定：空值不当零，超限自动不合格，必检项缺失不能提交 */
  function judge(template: Template, values: Record<string, string | number | null | undefined>) {
    const rows = template.items.map((it: InspItem) => {
      const raw = values[it.id]
      const empty = raw === undefined || raw === null || raw === ''
      const value = empty ? null : Number(raw)
      const ok = value !== null && value >= it.lower && value <= it.upper
      return { itemId: it.id, name: it.name, unit: it.unit, lower: it.lower, upper: it.upper, value, required: it.required, result: (empty ? '缺项' : ok ? '合格' : '不合格') as '缺项' | '合格' | '不合格' }
    })
    return { rows, missing: rows.filter((r) => r.required && r.result === '缺项').map((r) => r.name), result: (rows.some((r) => r.result === '不合格') ? '不合格' : '合格') as '合格' | '不合格' }
  }
  const MAX_RECHECK = 3
  function submitInspection(workOrderId: string, stepNo: number, values: Record<string, string | number | null | undefined>, parentId = ''): string[] {
    const w = data.value.workOrders.find((x) => x.id === workOrderId)!
    if (!w.snapshot) return ['工单还没有下达，没有检验标准']
    const j = judge(w.snapshot.template, values)
    if (j.missing.length) return [`必检项缺失：${j.missing.join('、')}`]
    if (parentId) {
      const p = data.value.inspections.find((i) => i.id === parentId)
      if (!p || p.result !== '不合格') return ['复检必须关联不合格的原检验']
      let chain = 0
      for (let cur = p; cur; cur = data.value.inspections.find((i) => i.id === cur.parentId) as typeof p) chain += 1
      if (chain >= MAX_RECHECK) return [`同一不合格项最多复检 ${MAX_RECHECK} 次，已转生产主管决定`]
    }
    return guard(() =>
      commit(['inspections', 'events'], (st) => {
        const readings = j.rows.filter((r) => r.result !== '缺项').map(({ required, ...r }) => r) as unknown as Reading[]
        st.inspections.push({ id: nextId(st.inspections, 'Y', 4), workOrderId, operationId: `${workOrderId}-${pad(stepNo)}`, stepNo, machineNo: w.machineNo, parentId, result: j.result, at: stamp(), byRole: role.value, readings })
        addEvent(st, { machineNo: w.machineNo, objectType: '检验', objectId: `${workOrderId}-${pad(stepNo)}`, action: parentId ? '复检' : '检验', detail: j.result })
      }),
    )
  }

  /* ---------- 异常 ---------- */
  function registerException(d: ExceptionForm): Record<string, string> | null {
    const e: Record<string, string> = {}
    if (!d.workOrderId && !d.workstationId) e.target = '请选择关联的工单或工位'
    if (!d.description || !d.description.trim()) e.description = '请写明问题'
    if (!d.impact || !d.impact.trim()) e.impact = '请写明影响'
    if (!d.handler) e.handler = '请选择处理人'
    if (Object.keys(e).length) return e
    try {
      commit(['exceptions', 'events'], (st) => {
        const ex = { id: nextId(st.exceptions, 'E', 4), kind: d.kind, workOrderId: d.workOrderId || '', workstationId: d.workstationId || '', description: d.description.trim(), impact: d.impact.trim(), blocking: !!d.blocking, handler: d.handler, status: '待处理' as const, measure: '', conclusion: '', createdAt: stamp(), history: [{ status: '待处理' as const, byRole: role.value, at: stamp(), note: '登记' }] }
        st.exceptions.unshift(ex)
        addEvent(st, { machineNo: machineOf(st, ex.workOrderId), objectType: '异常', objectId: ex.id, action: '登记异常', detail: ex.kind })
      })
      return null
    } catch (err) {
      return { save: (err as Error).message }
    }
  }
  function submitMeasure(id: string, measure: string): string[] {
    const ex = data.value.exceptions.find((e) => e.id === id)!
    if (!['待处理', '处理中'].includes(ex.status)) return ['当前状态不能提交处理措施']
    if (!measure || !measure.trim()) return ['处理措施必填']
    return guard(() =>
      commit(['exceptions', 'events'], (st) => {
        const e = st.exceptions.find((x) => x.id === id)!
        e.status = '待复核'
        e.measure = measure.trim()
        e.history.push({ status: '待复核', byRole: role.value, at: stamp(), note: measure.trim() })
        addEvent(st, { machineNo: machineOf(st, e.workOrderId), objectType: '异常', objectId: id, action: '提交处理', detail: '' })
      }),
    )
  }
  function closeException(id: string, conclusion: string, reject = false): string[] {
    const ex = data.value.exceptions.find((e) => e.id === id)!
    if (ex.status !== '待复核') return ['只有待复核的异常可以复核']
    if (!conclusion || !conclusion.trim()) return ['复核结论必填']
    if (!reject && ex.kind === '质量') {
      const ok = data.value.inspections.some((i) => i.workOrderId === ex.workOrderId && i.result === '合格' && i.parentId)
      if (!ok) return ['质量异常需要关联的合格复检才能关闭']
    }
    return guard(() =>
      commit(['exceptions', 'events'], (st) => {
        const e = st.exceptions.find((x) => x.id === id)!
        e.status = reject ? '处理中' : '已关闭'
        e.conclusion = conclusion.trim()
        e.history.push({ status: e.status, byRole: role.value, at: stamp(), note: `${reject ? '驳回' : '关闭'}：${conclusion.trim()}` })
        addEvent(st, { machineNo: machineOf(st, e.workOrderId), objectType: '异常', objectId: id, action: reject ? '驳回' : '关闭异常', detail: '' })
      }),
    )
  }

  return {
    data,
    role,
    today,
    saveError,
    rules,
    actor,
    setRole,
    reset,
    validateWorkOrder,
    saveWorkOrder,
    release,
    complete,
    start,
    pause,
    resume,
    report,
    issue,
    judge,
    submitInspection,
    registerException,
    submitMeasure,
    closeException,
  }
})

export type MesStore = ReturnType<typeof useMesStore>
export type { Operation }
