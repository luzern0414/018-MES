<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { CUSTOMERS, yuan } from '../data'
import { useSalesModel } from '../model'

const { customers } = useSalesModel()
type Row = (typeof customers.value)[number]

const columns: Column<Row>[] = [
  { key: 'name', label: '客户', kind: 'link', sortable: true, width: 110, to: (r) => `/sales/customers/${r.id}` },
  { key: 'region', label: '地区', sortable: true, width: 120 },
  { key: 'contactRole', label: '客户联系人角色', width: 150 },
  { key: 'seller', label: '负责销售', width: 140 },
  { key: 'count', label: '合同数', kind: 'num', sortable: true, width: 100 },
  { key: 'total', label: '累计合同金额（元）', kind: 'num', sortable: true, width: 190, format: (r) => yuan(r.total) },
  { key: 'active', label: '在执行合同数', kind: 'num', sortable: true, width: 130 },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'sales-customers',
  title: '客户管理',
  rows: customers.value,
  rowKey: 'id',
  columns,
  searchKeys: ['name', 'region', 'seller'],
  searchPlaceholder: '搜客户或地区',
  filters: [{ key: 'region', label: '地区', options: [...new Set(CUSTOMERS.map((c) => c.region))] }],
  rowActions: [{ label: '查看', to: (r) => `/sales/customers/${r.id}` }],
}))
</script>

<template>
  <ListPage :config="config" />
</template>
