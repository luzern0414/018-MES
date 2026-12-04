<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import Metric from '../components/Metric.vue'
import { SUPPLY, SUPPLY_LABEL, type Supply } from '../data'
import '../production.css'

const mes = useMesStore()

/* 范围：待开工与进行中的工单；缺口 = 待领总量减可用库存，与单张工单的齐套算法一致 */
const scope = computed(() => mes.data.workOrders.filter((w) => ['待开工', '进行中'].includes(w.status)))
const rows = computed(() =>
  mes.data.materials.map((m) => {
    const lines = scope.value.flatMap((w) => mes.rules.shortage(w.id).filter((s) => s.materialId === m.id))
    const need = lines.reduce((s, x) => s + x.need, 0)
    const got = lines.reduce((s, x) => s + x.got, 0)
    const remain = lines.reduce((s, x) => s + x.remain, 0)
    const gap = Math.max(0, remain - m.stock)
    const supply: Supply = SUPPLY[m.id] ?? '采购'
    return { materialId: m.id, name: m.name, supply, need, got, remain, stock: m.stock, gap, unit: m.unit, state: gap > 0 ? '缺口' : '满足' }
  }),
)
type Row = (typeof rows.value)[number]

const gapRows = computed(() => rows.value.filter((r) => r.gap > 0))
const countOf = (s: Supply) => gapRows.value.filter((r) => r.supply === s).length
const scopeText = computed(() => (scope.value.length ? `${scope.value.length} 张：${scope.value.map((w) => w.id).join('、')}` : '无'))

const columns: Column<Row>[] = [
  { key: 'name', label: '物料名称', width: 160, sortable: true },
  { key: 'supply', label: '供应方式', kind: 'tag', width: 110, tones: { 自制: 'run', 外协: 'maint', 采购: 'info' } },
  { key: 'need', label: '总需求', kind: 'num', width: 90, sortable: true },
  { key: 'got', label: '已领', kind: 'num', width: 80, sortable: true },
  { key: 'remain', label: '待领', kind: 'num', width: 80, sortable: true },
  { key: 'stock', label: '可用库存', kind: 'num', width: 100, sortable: true },
  { key: 'gap', label: '缺口', kind: 'num', width: 80, sortable: true },
  { key: 'unit', label: '单位', width: 70 },
  { key: 'state', label: '状态', kind: 'tag', width: 90, tones: { 缺口: 'fault', 满足: 'run' } },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'production-mrp',
  title: '物料需求分析',
  rows: rows.value,
  rowKey: 'materialId',
  columns,
  statusKey: 'state',
  statusOrder: ['缺口', '满足'],
  searchKeys: ['name'],
  searchPlaceholder: '搜物料名称',
  filters: [{ key: 'supply', label: '供应方式', options: ['自制', '外协', '采购'] }],
  emptyText: '物料需求分析暂无数据',
  pageSize: 20,
}))
</script>

<template>
  <div class="mrp">
    <div class="mrp__metrics">
      <Metric :value="countOf('自制')" :name="SUPPLY_LABEL['自制']" unit="项" :note="gapRows.length ? '' : '无缺口'" />
      <Metric :value="countOf('外协')" :name="SUPPLY_LABEL['外协']" unit="项" :note="gapRows.length ? '' : '无缺口'" />
      <Metric :value="countOf('采购')" :name="SUPPLY_LABEL['采购']" unit="项" :note="gapRows.length ? '' : '无缺口'" />
    </div>
    <div class="mrp__scope">
      <span v-if="gapRows.length" class="status-tag status-tag--fault">缺口 {{ gapRows.length }} 项</span>
      <span>统计范围 待开工与进行中工单 {{ scopeText }}</span>
    </div>
    <ListPage :config="config" />
  </div>
</template>

<style scoped>
.mrp {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.mrp__metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-4);
}

.mrp__scope {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-3);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}
</style>
