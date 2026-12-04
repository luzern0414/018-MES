<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import type { Column, Tone } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import KeyValues, { type KeyValue } from '../../stock/components/KeyValues.vue'
import MiniTable from '../../stock/components/MiniTable.vue'
import { DEVICES, deviceStatus, repairViews } from '../data'

/* 工位详情：占用记录只含该工位的关联工单与任务，可进入工单；设备台账是该工位的设备 */
const route = useRoute()
const mes = useMesStore()

const id = computed(() => String(route.params.id))
const station = computed(() => mes.data.workstations.find((s) => s.id === id.value))
const STATUS_TONE: Record<string, Tone> = { 运行: 'run', 空闲: 'idle', 维护: 'maint', 故障: 'fault' }

const occupancy = computed(() => (station.value ? mes.rules.occupancy(station.value) : null))
const openEx = computed(() => mes.rules.openEx().filter((e) => e.workstationId === id.value))

const info = computed<KeyValue[]>(() => {
  const s = station.value
  if (!s) return []
  const occ = occupancy.value
  const ex = openEx.value
  return [
    { label: '工位名称', text: s.name },
    { label: '班组', text: mes.rules.teamName(s.team) },
    { label: '状态', text: mes.rules.stationStatus(s), tone: STATUS_TONE[mes.rules.stationStatus(s)] },
    { label: '设备数', text: `${DEVICES.filter((d) => d.stationId === s.id).length} 台` },
    occ
      ? { label: '当前任务', text: `${occ.state} ${occ.wo.id} ${occ.wo.machineNo} 第${occ.op.stepNo}道 ${occ.op.name}`, to: `/production/orders/${occ.wo.id}` }
      : { label: '当前任务', text: '空闲，没有任务' },
    ex.length
      ? { label: '未关闭异常', text: `${ex.length} 条 ${ex.map((e) => e.id).join('、')}`, to: { path: '/quality/exceptions', query: { q: ex[0].id } } }
      : { label: '未关闭异常', text: '0 条' },
  ]
})

/* 占用记录：该工位上的全部工序任务，进行中与待执行的排在前面 */
const rank = (s: string) => (s === '进行中' || s === '已暂停' ? 0 : s === '未开始' ? 1 : 2)
const tasks = computed(() =>
  mes.data.operations
    .filter((o) => o.workstationId === id.value)
    .map((o) => {
      const w = mes.rules.workOrder(o.workOrderId)!
      const cur = occupancy.value?.op.id === o.id
      return { id: o.id, workOrderId: w.id, machineNo: w.machineNo, step: `第${o.stepNo}道 ${o.name}`, stepNo: o.stepNo, status: o.status, plan: `${w.planStart} 至 ${w.planEnd}`, cur: cur ? occupancy.value!.state : '', planStart: w.planStart }
    })
    .sort((a, b) => rank(a.status) - rank(b.status) || (a.planStart + a.stepNo).localeCompare(b.planStart + b.stepNo)),
)
type TaskRow = (typeof tasks.value)[number]
const taskColumns: Column<TaskRow>[] = [
  { key: 'workOrderId', label: '工单', kind: 'link', width: 112, to: (r) => `/production/orders/${r.workOrderId}`, badge: (r) => (r.cur ? { text: r.cur, tone: 'info' } : null) },
  { key: 'machineNo', label: '整机编号', width: 152 },
  { key: 'step', label: '工序', width: 240 },
  { key: 'status', label: '工序状态', kind: 'tag', width: 104, tones: { 未开始: 'idle', 进行中: 'run', 已暂停: 'maint', 已完成: 'info' } },
  { key: 'plan', label: '工单计划', width: 208 },
]

/* 设备台账：设备状态由相关异常与报修单推出 */
const devices = computed(() => {
  const repairs = repairViews(mes.data.exceptions)
  return DEVICES.filter((d) => d.stationId === id.value).map((d) => {
    const open = repairs.find((r) => r.deviceId === d.id && r.status !== '已关闭')
    return { id: d.id, name: d.name, status: deviceStatus(d, mes.data.exceptions, repairs), repairId: open?.id ?? '', repair: open ? `${open.id} ${open.status}` : '—' }
  })
})
type DeviceRow = (typeof devices.value)[number]
const deviceColumns: Column<DeviceRow>[] = [
  { key: 'id', label: '设备编号', width: 112 },
  { key: 'name', label: '设备名称', width: 200 },
  { key: 'status', label: '设备状态', kind: 'tag', width: 112, tones: { 正常: 'run', 维护中: 'maint', 故障: 'fault' } },
  { key: 'repair', label: '未关闭报修', width: 160 },
]
</script>

<template>
  <DetailLayout v-if="station" :title="station.name" back-to="/equipment/stations">
    <Section title="基本信息"><KeyValues :items="info" /></Section>
    <Section title="占用记录">
      <MiniTable label="占用记录" :columns="taskColumns" :rows="tasks" row-key="id" empty="该工位没有关联任务，当前空闲" :actions="[{ label: '进入工单', to: (r: TaskRow) => `/production/orders/${r.workOrderId}` }]" />
    </Section>
    <Section title="设备台账">
      <MiniTable
        label="设备台账"
        :columns="deviceColumns"
        :rows="devices"
        row-key="id"
        empty="该工位没有设备"
        :actions="[{ label: '查看报修', to: (r: DeviceRow) => `/equipment/repairs/${r.repairId}`, show: (r: DeviceRow) => !!r.repairId }]"
      />
    </Section>
  </DetailLayout>
  <DetailLayout v-else title="工位" back-to="/equipment/stations">
    <p class="st__missing">没有找到工位 {{ id }}</p>
  </DetailLayout>
</template>

<style scoped>
.st__missing {
  display: grid;
  place-items: center;
  min-height: 240px;
  color: var(--ink-2);
}
</style>
