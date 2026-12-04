<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { computed, ref } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { flowRows, INBOUND_DOCS, MONTHS, movements, outboundDocs, type MonthName } from '../data'

/* 进销存汇总：选一个月份，每种物料的期初、入库、出库、期末由已审批单据汇总，期末等于下月期初 */
const mes = useMesStore()
const month = ref<MonthName>('十一月')

const rows = computed(() => {
  const moves = movements(INBOUND_DOCS, outboundDocs(mes.data.issues, mes.data.materials))
  const list = flowRows(month.value, mes.data.materials, moves)
  const total = (k: 'opening' | 'inbound' | 'outbound' | 'closing') => list.reduce((s, r) => s + r[k], 0)
  return [...list, { id: 'total', name: '合计', unit: '—', opening: total('opening'), inbound: total('inbound'), outbound: total('outbound'), closing: total('closing') }]
})
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'name', label: '物料名称', width: 180 },
  { key: 'unit', label: '单位', width: 96 },
  { key: 'opening', label: '期初', kind: 'num', width: 112 },
  { key: 'inbound', label: '入库', kind: 'num', width: 112 },
  { key: 'outbound', label: '出库', kind: 'num', width: 112 },
  { key: 'closing', label: '期末', kind: 'num', width: 112 },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'stock-flow',
  title: `进销存汇总${month.value}`,
  rows: rows.value,
  rowKey: 'id',
  columns,
  searchKeys: ['name'],
  searchPlaceholder: '搜物料名称',
  pageSize: 20,
  emptyText: '进销存汇总暂无数据',
}))
</script>

<template>
  <div class="flow">
    <div class="flow__pick">
      <label class="flow__field">
        <span>月份</span>
        <ElSelect v-model="month" class="flow__select" aria-label="选择月份">
          <ElOption v-for="m in MONTHS" :key="m.name" :value="m.name" :label="m.name" />
        </ElSelect>
      </label>
    </div>
    <ListPage :config="config" />
  </div>
</template>

<style scoped>
.flow {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.flow__pick {
  display: flex;
  align-items: center;
}

.flow__field {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.flow__select {
  width: 160px;
}
</style>
