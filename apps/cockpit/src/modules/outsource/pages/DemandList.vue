<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { CASTINGS, DEMANDS } from '../data'

/* 委外需求：每张工单每种铸件一条，已下单的需求进入对应的委外订单 */
const rows = computed(() =>
  DEMANDS.map((d) => {
    const c = CASTINGS[d.materialId]
    return { id: d.id, name: c.name, qty: d.qty, unit: c.unit, workOrderId: d.workOrderId, needOn: d.needOn, status: d.orderId ? '已下单' : '待下单', orderId: d.orderId }
  }),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '需求编号', sortable: true, width: 120 },
  { key: 'name', label: '物料', width: 120, sortable: true },
  { key: 'qty', label: '数量', kind: 'num', width: 96, format: (r) => `${r.qty} ${r.unit}` },
  { key: 'workOrderId', label: '关联工单', kind: 'link', width: 128, to: (r) => `/production/orders/${r.workOrderId}` },
  { key: 'needOn', label: '需求日期', sortable: true, width: 128 },
  { key: 'status', label: '状态', kind: 'tag', width: 104, tones: { 待下单: 'maint', 已下单: 'run' } },
  { key: 'orderId', label: '委外订单', width: 120 },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'outsource-demand',
  title: '委外需求',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: ['待下单', '已下单'],
  searchKeys: ['id', 'name', 'workOrderId', 'orderId'],
  searchPlaceholder: '搜需求编号或工单号',
  defaultSort: { key: 'needOn', dir: 'desc' },
  rowActions: [{ label: '查看订单', to: (r) => `/outsource/orders/${r.orderId}`, show: (r) => !!r.orderId }],
  emptyText: '委外需求暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
