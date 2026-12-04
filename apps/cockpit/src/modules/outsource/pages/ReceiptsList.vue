<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { CASTINGS, ORDERS, RECEIPTS } from '../data'

/* 委外收退货：收货单记收到、合格与不良数量，退货单记退回供应商的数量 */
const rows = computed(() =>
  RECEIPTS.map((r) => {
    const o = ORDERS.find((x) => x.id === r.orderId)!
    const c = CASTINGS[o.materialId]
    const isIn = r.kind === '收货'
    return {
      id: r.id,
      orderId: r.orderId,
      supplier: c.supplier,
      name: c.name,
      unit: c.unit,
      received: isIn ? r.qty : null,
      good: isIn ? r.good : null,
      bad: r.bad,
      date: r.at.slice(0, 10),
      kind: r.kind,
      note: r.note,
    }
  }),
)
type Row = (typeof rows.value)[number]

const qty = (v: number | null, r: Row) => (v === null ? '—' : `${v} ${r.unit}`)
const columns: Column<Row>[] = [
  { key: 'id', label: '单号', sortable: true, width: 104 },
  { key: 'orderId', label: '订单', kind: 'link', width: 104, to: (r) => `/outsource/orders/${r.orderId}` },
  { key: 'supplier', label: '供应商', width: 120 },
  { key: 'name', label: '物料', width: 96 },
  { key: 'received', label: '收货数量', kind: 'num', width: 104, format: (r) => qty(r.received, r) },
  { key: 'good', label: '合格数量', kind: 'num', width: 104, format: (r) => qty(r.good, r) },
  { key: 'bad', label: '不良数量', kind: 'num', width: 104, format: (r) => qty(r.bad, r) },
  { key: 'date', label: '日期', sortable: true, width: 120 },
  { key: 'kind', label: '类型', kind: 'tag', width: 88, tones: { 收货: 'run', 退货: 'maint' } },
  { key: 'note', label: '备注', width: 200, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'outsource-receipts',
  title: '委外收退货',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'kind',
  statusOrder: ['收货', '退货'],
  searchKeys: ['id', 'orderId', 'name', 'supplier'],
  searchPlaceholder: '搜单号或订单号',
  defaultSort: { key: 'date', dir: 'desc' },
  rowActions: [{ label: '查看订单', to: (r) => `/outsource/orders/${r.orderId}` }],
  emptyText: '委外收退货暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
