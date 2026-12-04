<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { templatesNow, versionText } from '../data'
import { versionsOf } from '../store'

const mes = useMesStore()

/* 每份检验模板取当前最高版本；最近保存时间来自本地保存的版本，初始资料没有保存时间 */
const rows = computed(() =>
  templatesNow(mes.data).map((t) => {
    const last = versionsOf(t.id, mes.data.templates)[0]
    return {
      id: t.id,
      name: t.name,
      items: t.items.length,
      required: t.items.filter((i) => i.required).length,
      version: t.version,
      products: mes.data.products.filter((p) => p.templateId === t.id).map((p) => p.name).join('、') || '—',
      savedAt: last?.at || '',
    }
  }),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '模板编号', kind: 'link', sortable: true, width: 110, to: (r) => `/basic/templates/${r.id}` },
  { key: 'name', label: '模板名称', sortable: true, width: 260 },
  { key: 'items', label: '检验项数', kind: 'num', width: 110, format: (r) => `${r.items} 项` },
  { key: 'required', label: '必检项数', kind: 'num', width: 110, format: (r) => `${r.required} 项` },
  { key: 'version', label: '版本', width: 100, sortable: true, format: (r) => versionText(r.version) },
  { key: 'products', label: '关联产品', width: 200 },
  { key: 'savedAt', label: '最近保存', width: 160, sortable: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'basic-templates',
  title: '检验模板',
  rows: rows.value,
  rowKey: 'id',
  columns,
  searchKeys: ['id', 'name'],
  searchPlaceholder: '搜模板编号或名称',
  rowActions: [
    { label: '查看', to: (r) => `/basic/templates/${r.id}` },
    { label: '编辑', to: (r) => `/basic/templates/${r.id}/edit` },
  ],
  createTo: '/basic/templates/new',
  createLabel: '新建检验模板',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
