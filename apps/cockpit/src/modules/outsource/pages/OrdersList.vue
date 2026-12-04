<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { ORDER_STATUS_ORDER, orderViews, percent, SUPPLIERS } from '../data'

/* 委外订单：状态由发料、收货与约定交期推出，逾期按当天日期计算 */
const mes = useMesStore()

const rows = computed(() =>
  orderViews(mes.today).map((o) => ({
    id: o.id,
    status: o.status,
    supplier: o.supplier,
    name: o.name,
    qty: o.qty,
    unit: o.unit,
    orderedOn: o.orderedOn,
    due: o.due,
    overdueDays: o.overdueDays,
    progress: o.progress,
    progressText: `${o.good}/${o.qty} ${o.unit}`,
    rate: o.rate,
    settleProgress: o.settleProgress,
    workOrderId: o.workOrderId,
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '订单号', kind: 'link', sortable: true, width: 112, to: (r) => `/outsource/orders/${r.id}` },
  { key: 'status', label: '状态', kind: 'tag', width: 96, tones: { 待发料: 'maint', 加工中: 'info', 已收货: 'run', 逾期: 'fault' } },
  { key: 'supplier', label: '供应商', width: 120 },
  { key: 'name', label: '物料', width: 96, sortable: true },
  { key: 'qty', label: '数量', kind: 'num', width: 88, format: (r) => `${r.qty} ${r.unit}` },
  { key: 'orderedOn', label: '下单日期', sortable: true, width: 120 },
  { key: 'due', label: '约定交期', sortable: true, width: 200, badge: (r) => (r.overdueDays > 0 ? { text: `逾期 ${r.overdueDays} 天`, tone: 'fault' } : null) },
  { key: 'progress', label: '收货进度', kind: 'progress', width: 200, sortable: true, format: (r) => r.progressText },
  { key: 'rate', label: '良品率', kind: 'num', width: 96, format: (r) => (r.rate === null ? '无数据' : percent(r.rate)) },
  { key: 'settleProgress', label: '结算进度', kind: 'progress', width: 176, sortable: true, format: (r) => percent(r.settleProgress) },
  { key: 'workOrderId', label: '关联工单', kind: 'link', width: 120, hidden: true, to: (r) => `/production/orders/${r.workOrderId}` },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'outsource-orders',
  title: '委外订单',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: ORDER_STATUS_ORDER,
  searchKeys: ['id', 'supplier', 'name', 'workOrderId'],
  searchPlaceholder: '搜订单号或工单号',
  filters: [{ key: 'supplier', label: '供应商', options: [...SUPPLIERS] }],
  defaultSort: { key: 'orderedOn', dir: 'desc' },
  rowActions: [{ label: '查看', to: (r) => `/outsource/orders/${r.id}` }],
  emptyText: '委外订单暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
