<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { DEFECTS } from '../../../data/defects'
import { personLabel } from '../../../data/people'
import { useMesStore } from '../../../stores/mes'
import { stepText } from '../util'

const mes = useMesStore()

/* 不良品记录：报工时登记，按工单、工序、工位和生产人员记录 */
const rows = computed(() =>
  DEFECTS.map((d) => ({
    id: d.id,
    workOrderId: d.workOrderId,
    machineNo: d.machineNo,
    stepNo: d.stepNo,
    step: stepText(d.stepNo, d.stepName),
    station: mes.rules.station(d.stationId)?.name ?? d.stationId,
    item: d.item,
    qty: d.qty,
    by: personLabel(d.byCode),
    at: d.at,
    handling: d.handling,
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '记录编号', sortable: true, width: 110 },
  { key: 'workOrderId', label: '工单', kind: 'link', sortable: true, width: 110, to: (r) => `/production/orders/${r.workOrderId}` },
  { key: 'machineNo', label: '整机', sortable: true, width: 150 },
  { key: 'step', label: '工序', width: 240 },
  { key: 'station', label: '工位', width: 140 },
  { key: 'item', label: '不良品项', width: 140 },
  { key: 'qty', label: '数量（件）', kind: 'num', sortable: true, width: 110 },
  { key: 'by', label: '生产人员', width: 150 },
  { key: 'at', label: '时间', sortable: true, width: 160 },
  { key: 'handling', label: '处置', kind: 'tag', width: 110, tones: { 返工: 'maint', 复检合格: 'run' } },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'quality-defects',
  title: '不良品',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'handling',
  statusOrder: ['返工', '复检合格'],
  searchKeys: ['id', 'workOrderId', 'machineNo', 'step', 'item', 'by'],
  searchPlaceholder: '搜记录编号或整机编号',
  filters: [
    { key: 'item', label: '不良品项', options: [...new Set(DEFECTS.map((d) => d.item))] },
    { key: 'step', label: '工序', options: [...new Map([...rows.value].sort((a, b) => a.stepNo - b.stepNo).map((r) => [r.step, r.step])).keys()] },
  ],
  defaultSort: { key: 'at', dir: 'desc' },
  emptyText: '不良品记录暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
