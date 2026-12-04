<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import Section from '../../../framework/Section.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { STATION_SHORT } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import { OP_TONE, RESULT_TONE, recheckState, stepText } from '../util'

const mes = useMesStore()

/* 检验记录：每条一行，复检用 parentId 关联原不合格记录 */
const rows = computed(() =>
  mes.data.inspections.map((i) => ({
    id: i.id,
    workOrderId: i.workOrderId,
    machineNo: i.machineNo,
    step: stepText(i.stepNo, mes.rules.workOrder(i.workOrderId)?.snapshot?.route.steps.find((s) => s.no === i.stepNo)?.name ?? ''),
    result: i.result,
    at: i.at,
    byRole: i.byRole,
    parentId: i.parentId,
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '检验编号', kind: 'link', sortable: true, width: 120, to: (r) => `/quality/inspections/${r.id}`, badge: (r) => (r.parentId ? { text: '复检', tone: 'info' } : null) },
  { key: 'workOrderId', label: '工单', kind: 'link', sortable: true, width: 110, to: (r) => `/production/orders/${r.workOrderId}` },
  { key: 'machineNo', label: '整机', sortable: true, width: 150 },
  { key: 'step', label: '工序', width: 240 },
  { key: 'result', label: '结果', kind: 'tag', width: 100, sortable: true, tones: RESULT_TONE },
  { key: 'at', label: '检验时间', sortable: true, width: 160 },
  { key: 'byRole', label: '检验人角色', width: 120 },
  { key: 'parentId', label: '复检关联', width: 130, format: (r) => (r.parentId ? `原检验 ${r.parentId}` : '—') },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'quality-inspections',
  title: '工序质检',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'result',
  statusOrder: ['合格', '不合格'],
  searchKeys: ['id', 'workOrderId', 'machineNo', 'step'],
  searchPlaceholder: '搜检验编号或整机编号',
  filters: [{ key: 'step', label: '工序', options: mes.data.routes[0].steps.filter((s) => s.requiredInspection).map((s) => stepText(s.no, s.name)) }],
  rowActions: [
    { label: '查看', to: (r) => `/quality/inspections/${r.id}` },
    {
      label: '新增复检',
      to: (r) => ({ path: '/quality/inspections/new', query: { parent: r.id } }),
      show: (r) => {
        const rec = mes.data.inspections.find((i) => i.id === r.id)
        return !!rec && recheckState(mes.data.inspections, rec).ok
      },
    },
  ],
  createTo: '/quality/inspections/new',
  createLabel: '录入检验',
  emptyText: '检验记录暂无数据',
}))

/* 待检验任务：必检工序已完成或进行中，且还没有合格检验 */
const pending = computed(() => {
  const out: Array<{ key: string; workOrderId: string; machineNo: string; stepNo: number; step: string; station: string; opStatus: string; note: string; to: { path: string; query: Record<string, string> } | null }> = []
  for (const w of mes.data.workOrders) {
    if (!w.snapshot) continue
    for (const s of w.snapshot.route.steps.filter((x) => x.requiredInspection)) {
      const op = mes.rules.opsOf(w.id).find((o) => o.stepNo === s.no)
      if (!op || !['已完成', '进行中'].includes(op.status)) continue
      const mine = mes.data.inspections.filter((i) => i.workOrderId === w.id && i.stepNo === s.no)
      if (mine.some((i) => i.result === '合格')) continue
      const last = [...mine].sort((a, b) => (a.at < b.at ? 1 : -1))[0]
      let note = '尚未检验'
      let to: { path: string; query: Record<string, string> } | null = { path: '/quality/inspections/new', query: { wo: w.id, step: String(s.no) } }
      if (last) {
        const st = recheckState(mes.data.inspections, last)
        note = `最近一次不合格 ${last.id}`
        to = st.ok ? { path: '/quality/inspections/new', query: { parent: last.id } } : null
        if (!st.ok) note = `${note}，转生产主管决定`
      }
      out.push({ key: `${w.id}-${s.no}`, workOrderId: w.id, machineNo: w.machineNo, stepNo: s.no, step: stepText(s.no, s.name), station: STATION_SHORT[op.workstationId ?? ''] ?? '—', opStatus: op.status, note, to })
    }
  }
  return out
})
const pendingCols: MiniCol[] = [
  { key: 'workOrderId', label: '工单' },
  { key: 'machineNo', label: '整机' },
  { key: 'step', label: '工序' },
  { key: 'station', label: '工位' },
  { key: 'opStatus', label: '工序状态' },
  { key: 'note', label: '检验情况' },
  { key: 'ops', label: '操作' },
]
</script>

<template>
  <div class="stack">
    <Section title="待检验任务">
      <MiniTable :columns="pendingCols" :rows="pending" row-key="key" label="待检验任务" empty="没有待检验的工序">
        <template #cell="{ row, col }">
          <RouterLink v-if="col.key === 'workOrderId'" class="link" :to="`/production/orders/${row.workOrderId}`">{{ row.workOrderId }}</RouterLink>
          <span v-else-if="col.key === 'opStatus'" class="status-tag" :class="`status-tag--${OP_TONE[row.opStatus as keyof typeof OP_TONE]}`">{{ row.opStatus }}</span>
          <template v-else-if="col.key === 'ops'">
            <Btn v-if="row.to" small :to="row.to">{{ row.note === '尚未检验' ? '录入检验' : '录入复检' }}</Btn>
            <span v-else>—</span>
          </template>
          <template v-else>{{ row[col.key as keyof typeof row] }}</template>
        </template>
      </MiniTable>
    </Section>
    <ListPage :config="config" />
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}
</style>
