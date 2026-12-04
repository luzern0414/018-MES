<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { PEOPLE } from '../../../data/people'
import { DEPTS } from '../../../data/org'
import { useMesStore } from '../../../stores/mes'
import { userRows } from '../data'

const mes = useMesStore()

const rows = computed(() => userRows(mes.data.teams.map((t) => t.name)))
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'label', label: '用户', sortable: true, width: 180 },
  { key: 'code', label: '虚拟工号', sortable: true, width: 120 },
  { key: 'role', label: '角色', width: 130 },
  { key: 'dept', label: '部门', width: 140 },
  { key: 'team', label: '班组', width: 120 },
  { key: 'status', label: '状态', kind: 'tag', width: 100, tones: { 启用: 'run', 停用: 'idle' } },
]

const roles = [...new Set(PEOPLE.map((p) => p.role))]
const config = computed<ListConfig<Row>>(() => ({
  id: 'system-users',
  title: '用户',
  rows: rows.value,
  rowKey: 'code',
  columns,
  statusKey: 'role',
  statusOrder: roles,
  searchKeys: ['label', 'code', 'role', 'dept', 'team'],
  searchPlaceholder: '搜工号或角色',
  filters: [{ key: 'dept', label: '部门', options: DEPTS.filter((d) => PEOPLE.some((p) => p.dept === d.name)).map((d) => d.name) }],
  defaultSort: { key: 'code', dir: 'asc' },
  pageSize: 20,
}))
</script>

<template>
  <ListPage :config="config" />
</template>
