<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { statementViews, STATEMENT_STATUS_ORDER, SUPPLIERS, yuan } from '../data'

/* 委外对账单：按供应商按月，金额整数分存，显示时换算为元 */
const rows = computed(() =>
  statementViews().map((s) => ({
    id: s.id,
    supplier: s.supplier,
    month: s.month,
    payable: s.payable,
    settled: s.settled,
    unsettled: s.payable - s.settled,
    status: s.status,
    confirmedOn: s.confirmedOn,
    orders: s.lines.length,
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '对账单号', kind: 'link', sortable: true, width: 136, to: (r) => `/outsource/statements/${r.id}` },
  { key: 'supplier', label: '供应商', width: 120 },
  { key: 'month', label: '月份', sortable: true, width: 104 },
  { key: 'payable', label: '应付金额', kind: 'num', width: 144, sortable: true, format: (r) => yuan(r.payable) },
  { key: 'settled', label: '已结算金额', kind: 'num', width: 144, sortable: true, format: (r) => yuan(r.settled) },
  { key: 'status', label: '状态', kind: 'tag', width: 104, tones: { 待对账: 'maint', 已对账: 'info', 已结算: 'run' } },
  { key: 'unsettled', label: '未结算金额', kind: 'num', width: 144, hidden: true, format: (r) => yuan(r.unsettled) },
  { key: 'confirmedOn', label: '对账日期', width: 120, hidden: true },
  { key: 'orders', label: '订单数', kind: 'num', width: 96, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'outsource-statements',
  title: '委外对账单',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: STATEMENT_STATUS_ORDER,
  searchKeys: ['id', 'supplier', 'month'],
  searchPlaceholder: '搜对账单号或供应商',
  filters: [{ key: 'supplier', label: '供应商', options: [...SUPPLIERS] }],
  defaultSort: { key: 'month', dir: 'desc' },
  rowActions: [{ label: '查看', to: (r) => `/outsource/statements/${r.id}` }],
  emptyText: '委外对账单暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
