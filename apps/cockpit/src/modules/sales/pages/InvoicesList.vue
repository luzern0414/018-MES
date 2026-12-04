<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { CUSTOMERS, yuan } from '../data'
import { INVOICE_TONE, useSalesModel } from '../model'

const { invoiceRows } = useSalesModel()
type Row = (typeof invoiceRows.value)[number]

const columns: Column<Row>[] = [
  { key: 'no', label: '发票编号', sortable: true, width: 140 },
  { key: 'contractNo', label: '合同编号', kind: 'link', sortable: true, width: 150, to: (r) => `/sales/contracts/${r.contractNo}` },
  { key: 'customer', label: '客户', width: 100 },
  { key: 'kind', label: '款项', width: 100 },
  { key: 'amount', label: '发票金额（元）', kind: 'num', sortable: true, width: 160, format: (r) => yuan(r.amount) },
  { key: 'issuedDate', label: '开票日期', sortable: true, width: 120 },
  { key: 'paidDate', label: '回款日期', sortable: true, width: 120 },
  { key: 'status', label: '状态', kind: 'tag', width: 100, tones: INVOICE_TONE },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'sales-invoices',
  title: '发票管理',
  rows: invoiceRows.value,
  rowKey: 'no',
  columns,
  statusKey: 'status',
  statusOrder: ['待开票', '已开票', '已回款'],
  searchKeys: ['no', 'contractNo', 'customer'],
  searchPlaceholder: '搜发票编号或合同编号',
  filters: [
    { key: 'customer', label: '客户', options: CUSTOMERS.map((c) => c.name) },
    { key: 'kind', label: '款项', options: ['预付款', '发货款', '质保金'] },
  ],
  rowActions: [{ label: '查看合同', to: (r) => `/sales/contracts/${r.contractNo}` }],
}))
</script>

<template>
  <ListPage :config="config" />
</template>
