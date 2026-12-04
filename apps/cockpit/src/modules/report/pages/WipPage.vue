<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import Section from '../../../framework/Section.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import DataTable from '../components/DataTable.vue'
import MetricRow from '../components/MetricRow.vue'
import { wipRows, type Ctx } from '../data'
import type { Col } from '../types'

const mes = useMesStore()
const ctx = computed<Ctx>(() => ({ data: mes.data, rules: mes.rules, today: mes.today }))
const wip = computed(() => wipRows(ctx.value))

const metrics = computed(() => [
  { label: '在制整机数', unit: '台', value: wip.value.length },
  { label: '等待检验整机数', unit: '台', value: wip.value.filter((r) => r.state === '等待检验').length },
])

/* 按工位汇总：每个工位都列出，没有在制整机的写 0 */
const stationCols: Col[] = [
  { key: 'name', label: '工位' },
  { key: 'team', label: '班组' },
  { key: 'count', label: '在制整机（台）', align: 'right' },
  { key: 'wait', label: '等待检验（台）', align: 'right' },
]
const stationRows = computed(() =>
  mes.data.workstations.map((s) => {
    const mine = wip.value.filter((r) => r.stationId === s.id)
    return { name: s.name, team: mes.rules.teamName(s.team), count: mine.length, wait: mine.filter((r) => r.state === '等待检验').length }
  }),
)
const stationTotal = computed(() => ({ name: '合计', team: '', count: wip.value.length, wait: metrics.value[1].value }))

/* 按工序汇总：整机当前所在工序；十一道工序全部完成的归入全部完成 */
const stepCols: Col[] = [
  { key: 'name', label: '当前工序' },
  { key: 'count', label: '在制整机（台）', align: 'right' },
]
const stepRows = computed(() => {
  const steps = (mes.data.routes[0]?.steps ?? []).map((s) => ({ name: `第${s.no}道 ${s.name}`, count: wip.value.filter((r) => r.stage === s.no).length }))
  const last = (mes.data.routes[0]?.steps.length ?? 0) + 1
  return [...steps, { name: '全部完成', count: wip.value.filter((r) => r.stage === last).length }]
})
const stepTotal = computed(() => ({ name: '合计', count: wip.value.length }))

const rows = computed(() => wip.value.map((r) => ({ ...r, progress: `${r.done}/${r.total} 道`, daysText: `${r.days} 天` })))

const columns: Column<(typeof rows.value)[number]>[] = [
  { key: 'machineNo', label: '整机编号', sortable: true, width: 150 },
  { key: 'woId', label: '工单', kind: 'link', width: 110, to: (r) => `/production/orders/${r.woId}` },
  { key: 'station', label: '所在工位', width: 160, sortable: true },
  { key: 'stageText', label: '当前工序', width: 200 },
  { key: 'progress', label: '已完成工序数', width: 140, align: 'right' },
  { key: 'state', label: '停留状态', kind: 'tag', width: 110, sortable: true, tones: { 作业中: 'run', 已暂停: 'maint', 等待开工: 'info', 等待检验: 'maint' } },
  { key: 'daysText', label: '已停留', width: 100, align: 'right' },
]

const config = computed<ListConfig<(typeof rows.value)[number]>>(() => ({
  id: 'report-wip',
  title: '在制整机明细',
  rows: rows.value,
  rowKey: 'machineNo',
  columns,
  statusKey: 'state',
  statusOrder: ['作业中', '已暂停', '等待开工', '等待检验'],
  searchKeys: ['machineNo', 'woId', 'station', 'stageText'],
  searchPlaceholder: '搜整机编号或工单号',
  filters: [{ key: 'station', label: '工位', options: mes.data.workstations.map((s) => s.name) }],
  rowActions: [{ label: '查看工单', to: (r) => `/production/orders/${r.woId}` }],
  emptyText: '在制整机暂无数据',
}))
</script>

<template>
  <div class="page">
    <MetricRow :items="metrics" label="在制品指标" />

    <div class="pair">
      <Section title="工位汇总">
        <DataTable caption="按工位汇总在制整机" :columns="stationCols" :rows="stationRows" :footer="stationTotal" />
        <p class="scope">统计范围：进行中与待检验工单，位置取整机最后开工的工序所在工位，单位：台</p>
      </Section>
      <Section title="工序汇总">
        <DataTable caption="按工序汇总在制整机" :columns="stepCols" :rows="stepRows" :footer="stepTotal" />
        <p class="scope">统计范围：进行中与待检验工单，工序取第一道未完成的工序，单位：台</p>
      </Section>
    </div>

    <div class="list-block">
      <h2 class="module__title">在制整机明细</h2>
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

.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sp-4);
  align-items: start;
}

@media (min-width: 1360px) {
  .pair {
    grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  }
}

.scope {
  margin: var(--sp-3) 0 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.list-block {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}
</style>
