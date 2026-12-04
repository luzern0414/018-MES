<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { REPAIR_STATUS_ORDER, repairViews } from '../data'

/* 报修工单：状态由响应、维修与验收三步推出；与异常对应的报修单随异常处理进度变化 */
const mes = useMesStore()
const stationName = (id: string) => mes.data.workstations.find((s) => s.id === id)?.name ?? id

const rows = computed(() =>
  repairViews(mes.data.exceptions).map((r) => ({
    id: r.id,
    device: r.deviceName,
    station: stationName(r.stationId),
    desc: r.desc,
    reporter: r.reporter,
    reportedAt: r.reportedAt,
    status: r.status,
    handler: r.handler || '—',
    exceptionId: r.exceptionId ?? '',
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '报修单号', kind: 'link', sortable: true, width: 112, to: (r) => `/equipment/repairs/${r.id}` },
  { key: 'status', label: '状态', kind: 'tag', width: 96, tones: { 待响应: 'fault', 维修中: 'maint', 待验收: 'info', 已关闭: 'run' } },
  { key: 'device', label: '设备', width: 184 },
  { key: 'station', label: '所在工位', width: 160 },
  { key: 'desc', label: '故障描述', width: 224 },
  { key: 'reporter', label: '报修人', width: 136 },
  { key: 'reportedAt', label: '报修时间', sortable: true, width: 160 },
  { key: 'handler', label: '处理人', width: 136 },
  { key: 'exceptionId', label: '关联异常', width: 112, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'equipment-repairs',
  title: '报修工单',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: REPAIR_STATUS_ORDER,
  searchKeys: ['id', 'device', 'station', 'desc', 'reporter', 'exceptionId'],
  searchPlaceholder: '搜报修单号或设备',
  defaultSort: { key: 'reportedAt', dir: 'desc' },
  createTo: '/equipment/repairs/new',
  createLabel: '报修登记',
  rowActions: [{ label: '查看', to: (r) => `/equipment/repairs/${r.id}` }],
  emptyText: '报修工单暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
