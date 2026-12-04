import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { STATION_SHORT, type Condition, type ExceptionRec, type Operation, type Station, type WorkOrder, type WsStatus } from '../data/mes'
import { useMesStore } from './mes'

export type TwinTab = 'overview' | 'process' | 'material' | 'quality'
export type KpiFilter = null | 'inProgress' | 'waiting' | 'toInspect' | 'exception'

export const STATUS_CLASS: Record<WsStatus, string> = {
  运行: 'status-tag--run',
  空闲: 'status-tag--idle',
  维护: 'status-tag--maint',
  故障: 'status-tag--fault',
}

const WO_ORDER = ['进行中', '待开工', '待检验', '草稿', '已完成']

export interface StationView {
  station: Station
  short: string
  status: WsStatus
  teamName: string
  /** 工位当前对应的工单与工序 */
  wo: WorkOrder | null
  op: Operation | null
  occState: '作业中' | '等待检验' | '计划占用' | null
  /** 此刻停在该工位的整机编号 */
  machineNo: string | null
  exceptions: ExceptionRec[]
  progress: { done: number; total: number } | null
  inspection: string | null
  keyParts: { registered: number; total: number } | null
  /** 作业中和计划占用看开工条件，等待检验看完工缺项 */
  conditions: Condition[]
  gaps: string[]
  missing: string[]
  delayText: string
}

export const useTwinStore = defineStore('twin', () => {
  const mes = useMesStore()
  const data = computed(() => mes.data)
  const today = computed(() => mes.today)
  const rules = computed(() => mes.rules)
  const tab = ref<TwinTab>('overview')
  const selectedId = ref('S2')
  const hoverId = ref<string | null>(null)
  const filter = ref<KpiFilter>(null)
  const cruise = ref(false)

  const kpis = computed(() => {
    const o = rules.value.overview()
    return [
      { key: 'inProgress' as const, label: '在制工单', value: o.inProgress, unit: '单', hint: '全部工单中状态为进行中的数量' },
      { key: 'waiting' as const, label: '待开工', value: o.waiting, unit: '单', hint: '全部工单中状态为待开工的数量' },
      { key: 'toInspect' as const, label: '待检验', value: o.toInspect, unit: '单', hint: '全部工单中状态为待检验的数量' },
      { key: 'exception' as const, label: '未关闭异常', value: o.openExceptions, unit: '项', hint: '状态不是已关闭的异常数量' },
    ]
  })

  const delayTextOf = (w: WorkOrder | null) => {
    const d = w && rules.value.delay(w, today.value)
    return d ? `${d.kind}${d.days}天` : ''
  }

  const stations = computed<StationView[]>(() => {
    const R = rules.value
    return data.value.workstations.map((station) => {
      const occ = R.occupancy(station)
      const wo = occ?.wo ?? null
      const op = occ?.op ?? null
      const located = data.value.workOrders.map((w) => ({ w, loc: R.location(w) })).find((x) => x.loc?.stationId === station.id)
      const conditions = op && occ?.state !== '等待检验' ? R.startConditions(op.id) : []
      return {
        station,
        short: STATION_SHORT[station.id] ?? station.name,
        status: R.stationStatus(station),
        teamName: R.teamName(station.team),
        wo,
        op,
        occState: occ?.state ?? null,
        machineNo: located?.w.machineNo ?? null,
        exceptions: R.openEx().filter((e) => e.workstationId === station.id),
        progress: wo ? R.progress(wo) : null,
        inspection: wo ? R.inspectionState(wo) : null,
        keyParts: wo ? R.keyParts(wo) : null,
        conditions,
        gaps: wo && occ?.state === '等待检验' ? R.completionGaps(wo.id) : [],
        missing: op ? R.missing(op.id) : [],
        delayText: delayTextOf(wo),
      }
    })
  })

  const selected = computed(() => stations.value.find((s) => s.station.id === selectedId.value) ?? stations.value[0])

  /** 异常：状态不是已关闭的全部异常，带所在工位 */
  const exceptionRows = computed(() =>
    rules.value.openEx().map((e) => ({
      ...e,
      stationId: e.workstationId || (rules.value.location(rules.value.workOrder(e.workOrderId)!)?.stationId ?? ''),
      short: STATION_SHORT[e.workstationId] ?? '—',
    })),
  )

  /** 工单一站式清单：状态顺序固定，KPI 条件只影响这张清单和场景高亮 */
  const stationOfWo = (w: WorkOrder): string | null => {
    const R = rules.value
    const loc = R.location(w)
    if (loc) return loc.stationId
    const first = R.opsOf(w.id)[0]
    return first?.workstationId ?? null
  }

  const woRows = computed(() => {
    const R = rules.value
    const inFilter = (w: WorkOrder) => {
      switch (filter.value) {
        case 'inProgress':
          return w.status === '进行中'
        case 'waiting':
          return w.status === '待开工'
        case 'toInspect':
          return w.status === '待检验'
        case 'exception':
          return R.openEx().some((e) => e.workOrderId === w.id)
        default:
          return true
      }
    }
    return data.value.workOrders
      .filter(inFilter)
      .sort((a, b) => WO_ORDER.indexOf(a.status) - WO_ORDER.indexOf(b.status) || a.planStart.localeCompare(b.planStart))
      .map((w) => ({ wo: w, progress: R.progress(w), delay: delayTextOf(w), stationId: stationOfWo(w) }))
  })

  /** 场景里要高亮的工位：当前 KPI 条件下相关工单所在的工位 */
  const highlight = computed(() => (filter.value ? woRows.value.map((r) => r.stationId).filter((x): x is string => !!x) : []))

  /** 整机停在哪个工位、装配到哪个阶段，三维场景据此搭机床 */
  const machines = computed(() =>
    data.value.workOrders
      .map((w) => ({ w, loc: rules.value.location(w) }))
      .filter((x) => x.loc)
      .map((x) => ({ stationId: x.loc!.stationId, woId: x.w.id, machineNo: x.w.machineNo, stage: x.loc!.stage })),
  )

  /** 所选工位当前工单的流转路线，供场景画出已走、当前和待走的站 */
  const flow = computed(() => {
    const w = selected.value.wo
    if (!w) return null
    const legs = rules.value.route(w)
    return legs.length ? { woId: w.id, legs } : null
  })

  const statuses = computed(() => Object.fromEntries(stations.value.map((s) => [s.station.id, s.status])) as Record<string, WsStatus>)

  const statusCounts = computed(() => (['运行', '空闲', '维护', '故障'] as WsStatus[]).map((name) => ({ name, value: stations.value.filter((s) => s.status === name).length })))

  const timeline = computed(() => {
    const no = selected.value.wo?.machineNo
    return no ? rules.value.timeline(no) : []
  })

  /** 用户手动选择会停止巡航；巡航自己切换时 auto 为真 */
  function select(id: string, auto = false) {
    if (!auto) cruise.value = false
    selectedId.value = id
  }

  function toggleFilter(key: Exclude<KpiFilter, null>) {
    filter.value = filter.value === key ? null : key
  }

  return {
    data,
    today,
    tab,
    selectedId,
    hoverId,
    filter,
    cruise,
    rules,
    kpis,
    stations,
    selected,
    exceptionRows,
    woRows,
    highlight,
    machines,
    flow,
    statuses,
    statusCounts,
    timeline,
    select,
    toggleFilter,
  }
})
