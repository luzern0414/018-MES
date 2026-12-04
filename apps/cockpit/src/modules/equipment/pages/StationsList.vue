<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig, Tone } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { DEVICES } from '../data'

/* 工位与设备：工位状态、当前任务与未关闭异常取自共享规则，设备数取自设备台账 */
const mes = useMesStore()

const rows = computed(() => {
  const R = mes.rules
  return mes.data.workstations.map((s) => {
    const occ = R.occupancy(s)
    return {
      id: s.id,
      name: s.name,
      team: R.teamName(s.team),
      status: R.stationStatus(s),
      task: occ ? `${occ.state} ${occ.wo.id} ${occ.wo.machineNo} 第${occ.op.stepNo}道 ${occ.op.name}` : '空闲，没有任务',
      openEx: R.openEx().filter((e) => e.workstationId === s.id).length,
      devices: DEVICES.filter((d) => d.stationId === s.id).length,
    }
  })
})
type Row = (typeof rows.value)[number]

const TONES: Record<string, Tone> = { 运行: 'run', 空闲: 'idle', 维护: 'maint', 故障: 'fault' }
const columns: Column<Row>[] = [
  { key: 'name', label: '工位名称', kind: 'link', sortable: true, width: 168, to: (r) => `/equipment/stations/${r.id}` },
  { key: 'team', label: '班组', width: 112 },
  { key: 'status', label: '状态', kind: 'tag', width: 96, tones: TONES },
  { key: 'task', label: '当前任务', width: 440 },
  { key: 'openEx', label: '未关闭异常数', kind: 'num', width: 136, sortable: true },
  { key: 'devices', label: '设备数', kind: 'num', width: 96, sortable: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'equipment-stations',
  title: '工位',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: ['运行', '空闲', '维护', '故障'],
  searchKeys: ['name', 'team', 'task'],
  searchPlaceholder: '搜工位或班组',
  rowActions: [{ label: '查看', to: (r) => `/equipment/stations/${r.id}` }],
  emptyText: '工位暂无数据',
}))
</script>

<template>
  <ListPage :config="config">
    <template #tools>
      <RouterLink class="eq-twin" to="/twin">车间孪生</RouterLink>
    </template>
  </ListPage>
</template>

<style scoped>
.eq-twin {
  display: inline-flex;
  align-items: center;
  height: 40px;
  padding: 0 var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
  color: var(--action-press);
  font-size: var(--fs-aux);
  text-decoration: none;
  white-space: nowrap;
}

.eq-twin:hover {
  background: var(--action-tint);
  border-color: var(--action-edge);
}
</style>
