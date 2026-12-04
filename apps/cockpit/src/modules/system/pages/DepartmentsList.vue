<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { departmentRows } from '../data'

/* 列表参照参考系统的部门页：部门编码、部门名称、用户名称、创建时间、创建人、最后更新时间 */
const rows = computed(() => departmentRows())
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'code', label: '部门编码', sortable: true, width: 100 },
  { key: 'name', label: '部门名称', sortable: true, width: 130 },
  { key: 'parent', label: '上级部门', width: 110 },
  { key: 'users', label: '用户数', kind: 'num', sortable: true, width: 80 },
  { key: 'userNames', label: '用户名称', width: 300 },
  { key: 'createdAt', label: '创建时间', sortable: true, width: 150 },
  { key: 'creator', label: '创建人', width: 130 },
  { key: 'updatedAt', label: '最后更新时间', width: 160, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'system-departments',
  title: '部门',
  rows: rows.value,
  rowKey: 'code',
  columns,
  searchKeys: ['code', 'name', 'userNames'],
  searchPlaceholder: '搜部门编码或名称',
  defaultSort: { key: 'code', dir: 'asc' },
  pageSize: 20,
}))
</script>

<template>
  <ListPage :config="config" />
</template>
