<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { DOC_TONE, linesText, outboundDocs, OUTBOUND_TYPES } from '../data'

/* 出库单：领料出库由领料记录逐条派生，另有销售出库与委外发料出库；出库类型作为状态标签 */
const mes = useMesStore()

const rows = computed(() =>
  outboundDocs(mes.data.issues, mes.data.materials).map((d) => ({
    id: d.id,
    status: d.status,
    type: d.type,
    at: d.at,
    party: d.party,
    machineNo: d.machineNo ?? '',
    reviewedOn: d.reviewedOn,
    reviewer: d.reviewer,
    createdOn: d.createdOn,
    items: linesText(d),
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '出库单号', kind: 'link', sortable: true, width: 120, to: (r) => `/stock/outbound/${r.id}` },
  { key: 'status', label: '单据状态', kind: 'tag', width: 104, tones: DOC_TONE },
  { key: 'type', label: '出库类型', width: 128 },
  { key: 'at', label: '出库时间', sortable: true, width: 160 },
  { key: 'party', label: '领用方或去向', width: 152 },
  { key: 'reviewedOn', label: '审核日期', sortable: true, width: 120 },
  { key: 'reviewer', label: '审核人', width: 128 },
  { key: 'createdOn', label: '创建日期', sortable: true, width: 120 },
  { key: 'machineNo', label: '整机编号', width: 152, hidden: true },
  { key: 'items', label: '物料明细', width: 240, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'stock-outbound',
  title: '出库单',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'type',
  statusOrder: [...OUTBOUND_TYPES],
  searchKeys: ['id', 'party', 'machineNo', 'items'],
  searchPlaceholder: '搜出库单号或物料',
  filters: [{ key: 'status', label: '单据状态', options: ['待审批', '已审批'] }],
  defaultSort: { key: 'at', dir: 'desc' },
  rowActions: [{ label: '查看', to: (r) => `/stock/outbound/${r.id}` }],
  emptyText: '出库单暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
