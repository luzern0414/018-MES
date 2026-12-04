<script setup lang="ts">
import { computed, ref } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { STATION_SHORT } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import { addDays, reportRows } from '../data'
import '../production.css'

const mes = useMesStore()

const all = computed(() => reportRows(mes.data, mes.rules, mes.data.products[0]?.name ?? '—', STATION_SHORT))

/* 时段筛选：单行，相对当前日期计算；当月与前一日、上月会有交叉，所以不放进状态标签 */
const periods = computed(() => {
  const month = mes.today.slice(0, 7)
  const prevMonthDay = addDays(`${month}-01`, -1)
  return [
    { name: '全部', test: () => true },
    { name: '当月', test: (d: string) => d.slice(0, 7) === month },
    { name: '前一日', test: (d: string) => d === addDays(mes.today, -1) },
    { name: '上月', test: (d: string) => d.slice(0, 7) === prevMonthDay.slice(0, 7) },
  ]
})
const period = ref('全部')
const scoped = computed(() => {
  const p = periods.value.find((x) => x.name === period.value) ?? periods.value[0]
  return all.value.filter((r) => p.test(r.date))
})
const counts = computed(() => Object.fromEntries(periods.value.map((p) => [p.name, all.value.filter((r) => p.test(r.date)).length])))
const goodTotal = computed(() => scoped.value.reduce((s, r) => s + r.good, 0))
const badTotal = computed(() => scoped.value.reduce((s, r) => s + r.bad, 0))

type Row = (typeof all.value)[number]
const columns: Column<Row>[] = [
  { key: 'operator', label: '生产人员', width: 130, sortable: true },
  { key: 'at', label: '创建时间', width: 160, sortable: true },
  { key: 'stepName', label: '工序名称', width: 200 },
  { key: 'workOrderId', label: '工单编号', kind: 'link', width: 110, sortable: true, to: (r) => `/production/orders/${r.workOrderId}` },
  { key: 'machineNo', label: '整机编号', width: 150, hidden: true },
  { key: 'product', label: '产品名称', width: 160 },
  { key: 'good', label: '良品数量', kind: 'num', width: 100, sortable: true },
  { key: 'bad', label: '不良品数量', kind: 'num', width: 110, sortable: true },
  { key: 'badItems', label: '不良品项', width: 200 },
  { key: 'id', label: '报工编号', width: 110, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'production-reports',
  title: '报工',
  rows: scoped.value,
  rowKey: 'id',
  columns,
  searchKeys: ['operator', 'stepName', 'workOrderId', 'machineNo', 'badItems'],
  searchPlaceholder: '搜工单、工序或生产人员',
  filters: [{ key: 'stepName', label: '工序', options: [...new Set(all.value.map((r) => r.stepName))] }],
  defaultSort: { key: 'at', dir: 'desc' },
  rowActions: [{ label: '查看工单', to: (r) => `/production/orders/${r.workOrderId}` }],
  createTo: '/production/reports/new',
  createLabel: '创建报工',
  emptyText: '报工暂无数据',
}))
</script>

<template>
  <div class="reports">
    <div class="reports__bar">
      <div class="pd-chips" role="tablist" aria-label="时段">
        <button v-for="p in periods" :key="p.name" type="button" role="tab" class="pd-chip" :class="{ 'is-active': period === p.name }" :aria-selected="period === p.name" @click="period = p.name">
          {{ p.name }}<span>{{ counts[p.name] }}</span>
        </button>
      </div>
      <p class="reports__sum">良品合计 <b>{{ goodTotal }}</b> 件，不良品合计 <b>{{ badTotal }}</b> 件</p>
    </div>
    <ListPage :config="config" />
  </div>
</template>

<style scoped>
.reports {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  min-width: 0;
}

.reports__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  flex-wrap: wrap;
}

.reports__sum {
  margin: 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.reports__sum b {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
</style>
