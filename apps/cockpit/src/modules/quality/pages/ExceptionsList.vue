<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { EX_TONE, KIND_TONE } from '../util'

const mes = useMesStore()

const rows = computed(() =>
  mes.data.exceptions.map((e) => ({
    id: e.id,
    kind: e.kind,
    workOrderId: e.workOrderId,
    station: mes.rules.station(e.workstationId)?.name ?? '',
    description: e.description,
    impact: e.impact,
    blocking: e.blocking ? '阻断' : '不阻断',
    handler: e.handler,
    status: e.status,
    createdAt: e.createdAt,
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '异常编号', kind: 'link', sortable: true, width: 110, to: (r) => `/quality/exceptions/${r.id}` },
  { key: 'kind', label: '类型', kind: 'tag', width: 90, tones: KIND_TONE },
  { key: 'workOrderId', label: '关联工单', kind: 'link', width: 110, to: (r) => `/production/orders/${r.workOrderId}`, format: (r) => r.workOrderId || '—' },
  { key: 'station', label: '工位' },
  { key: 'description', label: '问题描述' },
  { key: 'impact', label: '影响' },
  { key: 'blocking', label: '阻断标记', kind: 'tag', width: 100, tones: { 阻断: 'fault', 不阻断: 'idle' } },
  { key: 'handler', label: '处理人角色', width: 120 },
  { key: 'status', label: '状态', kind: 'tag', width: 100, sortable: true, tones: EX_TONE },
  { key: 'createdAt', label: '登记时间', sortable: true, width: 160 },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'quality-exceptions',
  title: '异常处理',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: ['待处理', '处理中', '待复核', '已关闭'],
  searchKeys: ['id', 'workOrderId', 'station', 'description', 'impact'],
  searchPlaceholder: '搜异常编号或问题描述',
  filters: [
    { key: 'kind', label: '类型', options: ['设备', '缺料', '质量'] },
    { key: 'blocking', label: '阻断', options: ['阻断', '不阻断'] },
  ],
  rowActions: [
    { label: '查看', to: (r) => `/quality/exceptions/${r.id}` },
    { label: '处理', to: (r) => `/quality/exceptions/${r.id}/handle`, show: (r) => r.status === '待处理' || r.status === '处理中' },
    { label: '复核', to: (r) => `/quality/exceptions/${r.id}/review`, show: (r) => r.status === '待复核' },
  ],
  createTo: '/quality/exceptions/new',
  createLabel: '登记异常',
  defaultSort: { key: 'createdAt', dir: 'desc' },
  emptyText: '异常记录暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
