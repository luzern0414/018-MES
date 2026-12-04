<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { CUSTOMERS, yuan } from '../data'
import { CONTRACT_TONE, WO_TONE, useSalesModel, type ContractRow } from '../model'

const { contracts } = useSalesModel()

const columns: Column<ContractRow>[] = [
  { key: 'no', label: '合同编号', kind: 'link', sortable: true, width: 130, to: (r) => `/sales/contracts/${r.no}` },
  { key: 'customer', label: '客户', sortable: true, width: 90 },
  { key: 'amount', label: '合同金额（元）', kind: 'num', sortable: true, width: 140, format: (r) => yuan(r.amount) },
  { key: 'signDate', label: '签订日期', sortable: true, width: 110 },
  { key: 'deliveryDate', label: '交货日期', sortable: true, width: 110 },
  { key: 'workOrderId', label: '关联工单', kind: 'link', width: 100, to: (r) => `/production/orders/${r.workOrderId}` },
  { key: 'machineNo', label: '整机编号', sortable: true, width: 140 },
  { key: 'prodStatus', label: '生产状态', kind: 'tag', width: 96, tones: WO_TONE },
  { key: 'status', label: '合同状态', kind: 'tag', width: 96, tones: CONTRACT_TONE },
  { key: 'shipDate', label: '发货日期', width: 120, hidden: true },
]

const config = computed<ListConfig<ContractRow>>(() => ({
  id: 'sales-contracts',
  title: '合同订单',
  rows: contracts.value,
  rowKey: 'no',
  columns,
  statusKey: 'status',
  statusOrder: ['执行中', '待发货', '已交付'],
  searchKeys: ['no', 'customer', 'machineNo', 'workOrderId'],
  searchPlaceholder: '搜合同编号或整机编号',
  filters: [{ key: 'customer', label: '客户', options: CUSTOMERS.map((c) => c.name) }],
  rowActions: [{ label: '查看', to: (r) => `/sales/contracts/${r.no}` }],
}))
</script>

<template>
  <ListPage :config="config" />
</template>
