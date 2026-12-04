<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { IN_PROGRESS, pendingIn, SAFETY } from '../data'

/*
 * 库存余额：现存量取自共享仓库的物料，占用是已下达未完成工单的剩余需求，
 * 可用量等于现存量减占用，可用量低于安全库存为低于安全库存，现存量为零为无库存。
 */
const mes = useMesStore()

const rows = computed(() => {
  const open = mes.data.workOrders.filter((w) => IN_PROGRESS.includes(w.status))
  return mes.data.materials.map((m) => {
    const occupied = open.reduce((s, w) => s + (mes.rules.shortage(w.id).find((x) => x.materialId === m.id)?.remain ?? 0), 0)
    const available = m.stock - occupied
    const safety = SAFETY[m.id] ?? 0
    const status = m.stock <= 0 ? '无库存' : available < safety ? '低于安全库存' : '正常'
    return { id: m.id, name: m.name, key: m.keyPart ? '是' : '否', stock: m.stock, occupied, available, safety, status, unit: m.unit, pending: pendingIn(m.id) }
  })
})
type Row = (typeof rows.value)[number]

const withUnit = (n: number, r: Row) => `${n} ${r.unit}`
const columns: Column<Row>[] = [
  { key: 'name', label: '物料名称', width: 160, sortable: true },
  { key: 'key', label: '关键件', kind: 'tag', width: 96, tones: { 是: 'info', 否: 'idle' } },
  { key: 'stock', label: '现存量', kind: 'num', width: 112, sortable: true, format: (r) => withUnit(r.stock, r) },
  { key: 'occupied', label: '已被在制工单占用的剩余需求', kind: 'num', width: 240, sortable: true, format: (r) => withUnit(r.occupied, r) },
  { key: 'available', label: '可用量', kind: 'num', width: 112, sortable: true, format: (r) => withUnit(r.available, r) },
  { key: 'safety', label: '安全库存', kind: 'num', width: 112, sortable: true, format: (r) => withUnit(r.safety, r) },
  { key: 'status', label: '库存状态', kind: 'tag', width: 136, tones: { 正常: 'run', 低于安全库存: 'maint', 无库存: 'fault' } },
  { key: 'pending', label: '待审批入库', kind: 'num', width: 136, hidden: true, format: (r) => withUnit(r.pending, r) },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'stock-balance',
  title: '库存余额',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: ['正常', '低于安全库存', '无库存'],
  searchKeys: ['name'],
  searchPlaceholder: '搜物料名称',
  pageSize: 20,
  emptyText: '库存余额暂无数据',
}))
</script>

<template>
  <ListPage :config="config" />
</template>
