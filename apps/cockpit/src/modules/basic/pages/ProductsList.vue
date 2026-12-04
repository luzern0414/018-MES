<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { templatesNow, versionText } from '../data'

const mes = useMesStore()

const rows = computed(() => {
  const templates = templatesNow(mes.data)
  return mes.data.products.map((p) => {
    const route = mes.data.routes.find((r) => r.id === p.routeId)
    const tpl = templates.find((t) => t.id === p.templateId)
    return {
      id: p.id,
      name: p.name,
      model: p.model,
      route: route ? `${route.name}（${versionText(route.version)}）` : '—',
      template: tpl ? `${tpl.name}（${versionText(tpl.version)}）` : '—',
      version: p.version,
      orders: mes.data.workOrders.filter((w) => w.productId === p.id).length,
      bomLines: mes.data.boms.find((b) => b.productId === p.id)?.lines.length ?? 0,
    }
  })
})
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '产品编号', kind: 'link', sortable: true, width: 110, to: (r) => `/basic/products/${r.id}` },
  { key: 'name', label: '产品名称', sortable: true, width: 180 },
  { key: 'model', label: '型号', width: 160 },
  { key: 'route', label: '工艺路线', width: 260 },
  { key: 'template', label: '检验模板', width: 300 },
  { key: 'version', label: '版本', width: 90, format: (r) => versionText(r.version), sortable: true },
  { key: 'orders', label: '关联工单数', kind: 'num', width: 120, hidden: true },
  { key: 'bomLines', label: '用料种数', kind: 'num', width: 110, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'basic-products',
  title: '产品',
  rows: rows.value,
  rowKey: 'id',
  columns,
  searchKeys: ['id', 'name', 'model'],
  searchPlaceholder: '搜产品编号或名称',
  rowActions: [{ label: '查看', to: (r) => `/basic/products/${r.id}` }],
}))
</script>

<template>
  <ListPage :config="config" />
</template>
