<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'

const mes = useMesStore()

/* 操作日志取 MES 事件记录；有整机编号的记录可回到对应工单 */
const rows = computed(() => {
  const byMachine = new Map(mes.data.workOrders.map((w) => [w.machineNo, w.id]))
  return mes.data.events.map((e) => ({
    id: e.id,
    at: e.at,
    actor: e.actor,
    objectType: e.objectType,
    objectId: e.objectId,
    action: e.action,
    detail: e.detail,
    machineNo: e.machineNo,
    orderId: byMachine.get(e.machineNo) ?? '',
  }))
})
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'at', label: '时间', sortable: true, width: 150 },
  { key: 'actor', label: '操作人', sortable: true, width: 140 },
  { key: 'objectType', label: '对象类型', width: 90 },
  { key: 'objectId', label: '对象编号', sortable: true, width: 130 },
  { key: 'action', label: '动作', sortable: true, width: 100 },
  { key: 'machineNo', label: '整机编号', sortable: true, width: 140 },
  { key: 'detail', label: '详情', width: 200 },
  { key: 'id', label: '记录编号', sortable: true, width: 110, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'system-logs',
  title: '操作日志',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'objectType',
  statusOrder: ['工单', '工序', '物料', '检验', '异常', '数据'],
  searchKeys: ['machineNo', 'objectId', 'actor', 'action', 'detail', 'id'],
  searchPlaceholder: '搜整机编号或对象编号',
  filters: [{ key: 'action', label: '动作', options: [...new Set(mes.data.events.map((e) => e.action))] }],
  rowActions: [{ label: '查看工单', to: (r) => `/production/orders/${r.orderId}`, show: (r) => !!r.orderId }],
  defaultSort: { key: 'at', dir: 'desc' },
  pageSize: 20,
}))
</script>

<template>
  <ListPage :config="config" />
</template>
