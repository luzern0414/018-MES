<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import Section from '../../../framework/Section.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { FACTORY } from '../../../data/org'
import { useMesStore } from '../../../stores/mes'
import Facts from '../../basic/components/Facts.vue'

const mes = useMesStore()

const facts = computed(() => [
  { label: '工厂编号', value: FACTORY.code },
  { label: '工厂名称', value: FACTORY.name },
  { label: '区域', value: FACTORY.address },
  { label: '工位数', value: `${mes.data.workstations.length} 个` },
  { label: '班组数', value: `${mes.data.teams.length} 个` },
])

/* 当前状态取业务规则：维护与故障取登记值，设备类阻断异常视为故障，有进行中的工序为运行 */
const rows = computed(() =>
  [...mes.data.workstations]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((s) => {
      const occ = mes.rules.occupancy(s)
      return {
        id: s.id,
        name: s.name,
        team: mes.rules.teamName(s.team),
        status: mes.rules.stationStatus(s),
        task: occ ? `工单 ${occ.wo.id} 第${occ.op.stepNo}道 ${occ.op.name}` : '',
        occupancy: occ?.state ?? '',
      }
    }),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '工位编号', sortable: true, width: 110 },
  { key: 'name', label: '工位名称', width: 180 },
  { key: 'team', label: '班组', width: 120 },
  { key: 'status', label: '当前状态', kind: 'tag', width: 110, sortable: true, tones: { 空闲: 'idle', 运行: 'run', 维护: 'maint', 故障: 'fault' } },
  { key: 'task', label: '当前任务', width: 300 },
  { key: 'occupancy', label: '占用情况', width: 110, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'system-factories',
  title: '工位',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: ['空闲', '运行', '维护', '故障'],
  searchKeys: ['id', 'name', 'team', 'task'],
  searchPlaceholder: '搜工位或班组',
  defaultSort: { key: 'id', dir: 'asc' },
}))
</script>

<template>
  <div class="page">
    <Section title="工厂信息"><Facts :items="facts" /></Section>
    <div class="block">
      <h2 class="module__title">工位</h2>
      <ListPage :config="config" />
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.block {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}
</style>
