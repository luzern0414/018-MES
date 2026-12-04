<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { DOC_TONE, INBOUND_DOCS, INBOUND_TYPES, linesText } from '../data'

/* 入库单：状态标签是待审批与已审批，入库类型是单行筛选；明细在详情页 */
const rows = computed(() =>
  INBOUND_DOCS.map((d) => ({
    id: d.id,
    status: d.status,
    type: d.type,
    at: d.at,
    party: d.party,
    reviewedOn: d.reviewedOn,
    reviewer: d.reviewer,
    createdOn: d.createdOn,
    creator: d.creator,
    items: linesText(d),
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '入库单号', kind: 'link', sortable: true, width: 120, to: (r) => `/stock/inbound/${r.id}` },
  { key: 'status', label: '单据状态', kind: 'tag', width: 104, tones: DOC_TONE },
  { key: 'type', label: '入库类型', width: 128 },
  { key: 'at', label: '入库时间', sortable: true, width: 160 },
  { key: 'party', label: '供应商或来源', width: 144 },
  { key: 'reviewedOn', label: '审核日期', sortable: true, width: 120 },
  { key: 'reviewer', label: '审核人', width: 128 },
  { key: 'createdOn', label: '创建日期', sortable: true, width: 120 },
  { key: 'creator', label: '创建人', width: 128, hidden: true },
  { key: 'items', label: '物料明细', width: 280, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'stock-inbound',
  title: '入库单',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: ['待审批', '已审批'],
  searchKeys: ['id', 'party', 'items'],
  searchPlaceholder: '搜入库单号或物料',
  filters: [{ key: 'type', label: '入库类型', options: [...INBOUND_TYPES] }],
  defaultSort: { key: 'at', dir: 'desc' },
  rowActions: [{ label: '查看', to: (r) => `/stock/inbound/${r.id}` }],
  emptyText: '入库单暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
