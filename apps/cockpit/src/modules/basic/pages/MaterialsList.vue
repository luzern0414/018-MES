<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { traceUnit } from '../data'

const mes = useMesStore()

/* 现存量取仓库当前记录；每台用量取产品用料清单，累计领用取领料记录 */
const rows = computed(() =>
  mes.data.materials.map((m) => {
    const perMachine = mes.data.boms.flatMap((b) => b.lines).find((l) => l.materialId === m.id)?.qty ?? 0
    return {
      id: m.id,
      name: m.name,
      unit: m.unit,
      kind: m.keyPart ? '关键件' : '非关键件',
      trace: traceUnit(m),
      stock: m.stock,
      perMachine,
      issued: mes.data.issues.filter((i) => i.materialId === m.id).reduce((s, i) => s + i.qty, 0),
    }
  }),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '物料编号', sortable: true, width: 110 },
  { key: 'name', label: '物料名称', sortable: true, width: 180 },
  { key: 'unit', label: '单位', width: 80 },
  { key: 'kind', label: '类别', kind: 'tag', width: 120, tones: { 关键件: 'info', 非关键件: 'idle' } },
  { key: 'trace', label: '追溯单位', width: 110 },
  { key: 'stock', label: '现存量', kind: 'num', width: 110, sortable: true, format: (r) => `${r.stock} ${r.unit}` },
  { key: 'perMachine', label: '每台用量', kind: 'num', width: 110, format: (r) => `${r.perMachine} ${r.unit}`, hidden: true },
  { key: 'issued', label: '累计领用', kind: 'num', width: 110, format: (r) => `${r.issued} ${r.unit}`, hidden: true },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'basic-materials',
  title: '物料',
  rows: rows.value,
  rowKey: 'id',
  columns,
  pageSize: 20,
  statusKey: 'kind',
  statusOrder: ['关键件', '非关键件'],
  searchKeys: ['id', 'name'],
  searchPlaceholder: '搜物料编号或名称',
  filters: [{ key: 'trace', label: '追溯单位', options: ['单件', '批次'] }],
}))
</script>

<template>
  <ListPage :config="config" />
</template>
