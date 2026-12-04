<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { requiredText, versionText } from '../data'

const mes = useMesStore()

const rows = computed(() =>
  mes.data.routes.map((r) => ({
    id: r.id,
    name: r.name,
    steps: r.steps.length,
    required: requiredText(r),
    version: r.version,
    products: mes.data.products.filter((p) => p.routeId === r.id).map((p) => p.name).join('、') || '—',
    orders: mes.data.workOrders.filter((w) => w.snapshot?.route.id === r.id).length,
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '路线编号', kind: 'link', sortable: true, width: 110, to: (r) => `/basic/routes/${r.id}` },
  { key: 'name', label: '路线名称', sortable: true, width: 200 },
  { key: 'steps', label: '工序数', kind: 'num', width: 100, format: (r) => `${r.steps} 道` },
  { key: 'required', label: '必检工序', width: 160 },
  { key: 'version', label: '版本', width: 100, sortable: true, format: (r) => versionText(r.version) },
  { key: 'products', label: '关联产品', width: 200 },
  { key: 'orders', label: '已下达工单数', kind: 'num', width: 130, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'basic-routes',
  title: '工艺路线',
  rows: rows.value,
  rowKey: 'id',
  columns,
  searchKeys: ['id', 'name'],
  searchPlaceholder: '搜路线编号或名称',
  rowActions: [{ label: '查看', to: (r) => `/basic/routes/${r.id}` }],
}))
</script>

<template>
  <ListPage :config="config" />
</template>
