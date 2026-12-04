<script setup lang="ts">
import { computed, ref } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig, Tone } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { CYCLES, patrolTasks, PLANS } from '../data'
import { personLabel } from '../../../data/people'

/*
 * 巡检维保：周期计划列出每台设备的周期、下次到期日与负责人，巡检记录列出每次巡检任务。
 * 待巡检、已完成、逾期由到期日与当天日期计算：到期日已过且没有完成为逾期。
 */
const mes = useMesStore()
const view = ref<'plans' | 'records'>('plans')
const VIEWS = [
  { key: 'plans', label: '周期计划' },
  { key: 'records', label: '巡检记录' },
] as const

const stationName = (id: string) => mes.data.workstations.find((s) => s.id === id)?.name ?? id
const tasks = computed(() => patrolTasks(mes.today))
const STATUS_TONE: Record<string, Tone> = { 待巡检: 'info', 已完成: 'run', 逾期: 'fault' }

/* 周期计划：每台设备一行，下次到期日是它最近一条未完成的任务 */
const plans = computed(() =>
  PLANS.map((p) => {
    const next = tasks.value.find((t) => t.deviceId === p.deviceId && t.status !== '已完成')!
    return { id: p.deviceId, device: next.deviceName, station: stationName(next.stationId), cycle: p.cycle, lastDone: p.lastDone, due: next.due, overdueDays: next.overdueDays, owner: personLabel(p.owner), status: next.status }
  }),
)
type PlanRow = (typeof plans.value)[number]
const planColumns: Column<PlanRow>[] = [
  { key: 'device', label: '设备', width: 192, sortable: true },
  { key: 'station', label: '所在工位', width: 160 },
  { key: 'cycle', label: '周期', width: 88 },
  { key: 'lastDone', label: '上次巡检', width: 120, sortable: true },
  { key: 'due', label: '下次到期日', width: 200, sortable: true, badge: (r) => (r.overdueDays > 0 ? { text: `逾期 ${r.overdueDays} 天`, tone: 'fault' } : null) },
  { key: 'owner', label: '负责人', width: 136 },
  { key: 'status', label: '状态', kind: 'tag', width: 96, tones: STATUS_TONE },
]
const planConfig = computed<ListConfig<PlanRow>>(() => ({
  id: 'equipment-patrol-plans',
  title: '周期计划',
  rows: plans.value,
  rowKey: 'id',
  columns: planColumns,
  statusKey: 'status',
  statusOrder: ['待巡检', '逾期'],
  searchKeys: ['device', 'station', 'owner'],
  searchPlaceholder: '搜设备或负责人',
  filters: [{ key: 'cycle', label: '周期', options: [...CYCLES] }],
  defaultSort: { key: 'due', dir: 'asc' },
  emptyText: '周期计划暂无数据',
}))

/* 巡检记录：已完成的有完成时间与结果，未完成的是待巡检或逾期的任务 */
const records = computed(() =>
  tasks.value.map((t) => ({ id: t.id, device: t.deviceName, station: stationName(t.stationId), cycle: t.cycle, due: t.due, overdueDays: t.overdueDays, doneAt: t.doneAt, result: t.result, note: t.note, owner: t.owner, status: t.status })),
)
type RecordRow = (typeof records.value)[number]
const recordColumns: Column<RecordRow>[] = [
  { key: 'id', label: '任务编号', width: 112, sortable: true },
  { key: 'device', label: '设备', width: 192 },
  { key: 'station', label: '所在工位', width: 160 },
  { key: 'cycle', label: '周期', width: 88 },
  { key: 'due', label: '计划日期', width: 200, sortable: true, badge: (r) => (r.overdueDays > 0 ? { text: `逾期 ${r.overdueDays} 天`, tone: 'fault' } : null) },
  { key: 'doneAt', label: '完成时间', width: 160, sortable: true },
  { key: 'result', label: '巡检结果', kind: 'tag', width: 112, tones: { 正常: 'run', 发现异常: 'fault' }, format: (r) => r.result || '—' },
  { key: 'note', label: '备注', width: 240 },
  { key: 'owner', label: '执行人', width: 136 },
  { key: 'status', label: '状态', kind: 'tag', width: 96, tones: STATUS_TONE },
]
const recordConfig = computed<ListConfig<RecordRow>>(() => ({
  id: 'equipment-patrol-records',
  title: '巡检记录',
  rows: records.value,
  rowKey: 'id',
  columns: recordColumns,
  statusKey: 'status',
  statusOrder: ['待巡检', '已完成', '逾期'],
  searchKeys: ['id', 'device', 'station', 'owner'],
  searchPlaceholder: '搜设备或任务编号',
  filters: [{ key: 'cycle', label: '周期', options: [...CYCLES] }],
  defaultSort: { key: 'due', dir: 'desc' },
  emptyText: '巡检记录暂无数据',
}))
</script>

<template>
  <div class="pat">
    <div class="pat__tabs" role="tablist" aria-label="巡检视图">
      <button v-for="v in VIEWS" :key="v.key" type="button" role="tab" class="pat__tab" :class="{ 'is-active': view === v.key }" :aria-selected="view === v.key" @click="view = v.key">{{ v.label }}</button>
    </div>
    <ListPage v-if="view === 'plans'" key="plans" :config="planConfig" />
    <ListPage v-else key="records" :config="recordConfig" />
  </div>
</template>

<style scoped>
.pat {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.pat__tabs {
  display: inline-flex;
  align-self: flex-start;
  padding: var(--sp-1);
  gap: var(--sp-1);
  background: var(--zone);
  border-radius: var(--r-2);
}

.pat__tab {
  height: 36px;
  padding: 0 var(--sp-4);
  background: transparent;
  border: 0;
  border-radius: var(--r-1);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.pat__tab:hover {
  color: var(--ink);
}

.pat__tab.is-active {
  background: var(--surface);
  color: var(--action-press);
  font-weight: 600;
  box-shadow: var(--shadow-1);
}
</style>
