<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { SERVICE_TONE, useAftersaleModel, type OrderRow } from '../model'

const { orders } = useAftersaleModel()

const columns: Column<OrderRow>[] = [
  { key: 'no', label: '售后单号', kind: 'link', sortable: true, width: 124, to: (r) => `/aftersale/orders/${r.no}` },
  { key: 'machineNo', label: '整机编号', sortable: true, width: 132 },
  { key: 'customer', label: '客户', width: 76 },
  { key: 'problem', label: '问题描述', width: 196 },
  { key: 'responder', label: '响应人', width: 110 },
  { key: 'progress', label: '服务进度', kind: 'progress', sortable: true, width: 190, format: (r) => r.progressText },
  { key: 'rating', label: '客户评价', width: 80 },
  { key: 'status', label: '状态', kind: 'tag', width: 88, tones: SERVICE_TONE },
  { key: 'reportedAt', label: '报修时间', sortable: true, width: 160, hidden: true },
]

const config = computed<ListConfig<OrderRow>>(() => ({
  id: 'aftersale-orders',
  title: '售后工单',
  rows: orders.value,
  rowKey: 'no',
  columns,
  statusKey: 'status',
  statusOrder: ['待响应', '服务中', '待评价', '已关闭'],
  searchKeys: ['no', 'machineNo', 'customer', 'problem'],
  searchPlaceholder: '搜售后单号或整机编号',
  rowActions: [{ label: '查看', to: (r) => `/aftersale/orders/${r.no}` }],
  defaultSort: { key: 'reportedAt', dir: 'desc' },
}))
</script>

<template>
  <ListPage :config="config" />
</template>
