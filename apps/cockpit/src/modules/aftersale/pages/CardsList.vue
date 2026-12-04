<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useAftersaleModel, type CardRow } from '../model'

const { cards } = useAftersaleModel()

const columns: Column<CardRow>[] = [
  { key: 'machineNo', label: '整机编号', kind: 'link', sortable: true, width: 132, to: (r) => `/aftersale/cards/${r.machineNo}` },
  { key: 'product', label: '产品名称', width: 140 },
  { key: 'model', label: '型号代码', width: 90 },
  { key: 'customer', label: '客户', width: 80 },
  { key: 'madeDate', label: '出厂日期', sortable: true, width: 110 },
  { key: 'shipDate', label: '交付日期', sortable: true, width: 110, hidden: true },
  { key: 'expire', label: '质保到期', sortable: true, width: 110 },
  { key: 'warranty', label: '质保状态', kind: 'tag', width: 100, tones: { 质保期内: 'run', 已过保: 'idle' } },
  { key: 'keyParts', label: '关键件登记', kind: 'num', width: 110, hidden: true },
  { key: 'inspection', label: '检验结果', kind: 'tag', width: 96, tones: { 合格: 'run', 不合格: 'fault', 检验中: 'info', 待检: 'idle' } },
]

const config = computed<ListConfig<CardRow>>(() => ({
  id: 'aftersale-cards',
  title: '产品电子名片',
  rows: cards.value,
  rowKey: 'machineNo',
  columns,
  searchKeys: ['machineNo', 'customer', 'product'],
  searchPlaceholder: '搜整机编号或客户',
  filters: [{ key: 'warranty', label: '质保状态', options: ['质保期内', '已过保'] }],
  rowActions: [
    { label: '查看名片', to: (r) => `/aftersale/cards/${r.machineNo}` },
    { label: '报修', to: (r) => ({ path: '/aftersale/orders', query: { q: r.machineNo } }) },
  ],
  emptyText: '暂无已交付整机',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
