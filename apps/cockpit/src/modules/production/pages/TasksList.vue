<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import Section from '../../../framework/Section.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { STATION_SHORT } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import ReasonList from '../components/ReasonList.vue'
import { OP_STATUS_ORDER, OP_TONE, opTitle, qtyText } from '../data'
import '../production.css'

const mes = useMesStore()

/* 每道工序一条任务；任务编号沿用工序编号。进行中和已暂停的排在前面 */
const rank: Record<string, number> = { 进行中: 0, 已暂停: 1, 未开始: 2, 已完成: 3 }
const rows = computed(() => {
  const R = mes.rules
  return mes.data.operations
    .map((o) => {
      const w = R.workOrder(o.workOrderId)
      const st = R.station(o.workstationId)
      return {
        id: o.id,
        workOrderId: o.workOrderId,
        machineNo: w?.machineNo ?? '—',
        stepNo: o.stepNo,
        step: opTitle(o),
        station: st ? (STATION_SHORT[st.id] ?? st.name) : '—',
        team: st ? R.teamName(st.team) : '—',
        status: o.status,
        qty: qtyText(o),
        startedAt: o.startedAt,
        pauseReason: o.pauseReason,
      }
    })
    .sort((a, b) => rank[a.status] - rank[b.status] || a.workOrderId.localeCompare(b.workOrderId) || a.stepNo - b.stepNo)
})
type Row = (typeof rows.value)[number]

const teams = computed(() => [...new Set(rows.value.map((r) => r.team).filter((t) => t !== '—'))])
const stationNames = computed(() => [...new Set(rows.value.map((r) => r.station).filter((t) => t !== '—'))])

/* 开工与恢复被拒时，把不满足的条件逐条显示在列表上方 */
const blocked = ref<{ title: string; reasons: string[] } | null>(null)
function startTask(r: Row) {
  const errs = mes.start(r.id)
  if (errs.length) {
    blocked.value = { title: `${r.workOrderId} ${r.step}`, reasons: errs }
    return
  }
  blocked.value = null
  ElMessage.success(`${r.step}已开工`)
}
function resumeTask(r: Row) {
  const errs = mes.resume(r.id)
  if (errs.length) {
    blocked.value = { title: `${r.workOrderId} ${r.step}`, reasons: errs }
    return
  }
  blocked.value = null
  ElMessage.success(`${r.step}已恢复`)
}

const columns: Column<Row>[] = [
  { key: 'id', label: '任务编号', sortable: true, width: 140 },
  { key: 'workOrderId', label: '工单', kind: 'link', sortable: true, width: 110, to: (r) => `/production/orders/${r.workOrderId}` },
  { key: 'machineNo', label: '整机编号', width: 150 },
  { key: 'step', label: '工序', width: 240 },
  { key: 'station', label: '工位', width: 100 },
  { key: 'team', label: '班组', width: 100 },
  { key: 'status', label: '状态', kind: 'tag', width: 100, tones: OP_TONE },
  { key: 'qty', label: '已报数/计划数', width: 130, align: 'right' },
  { key: 'startedAt', label: '开工时间', sortable: true, width: 160 },
  { key: 'pauseReason', label: '暂停原因', width: 160 },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'production-tasks',
  title: '任务',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'status',
  statusOrder: OP_STATUS_ORDER,
  searchKeys: ['id', 'workOrderId', 'machineNo', 'step'],
  searchPlaceholder: '搜任务编号、工单或工序',
  filters: [
    { key: 'team', label: '班组', options: teams.value },
    { key: 'station', label: '工位', options: stationNames.value },
  ],
  rowActions: [
    { label: '开工', run: startTask, show: (r) => r.status === '未开始' },
    { label: '暂停', to: (r) => ({ path: `/production/tasks/${r.id}/pause` }), show: (r) => r.status === '进行中' },
    { label: '恢复', run: resumeTask, show: (r) => r.status === '已暂停' },
    { label: '报工', to: (r) => ({ path: `/production/tasks/${r.id}/report` }), show: (r) => r.status === '进行中' },
  ],
}))
</script>

<template>
  <div class="tasks">
    <Section v-if="blocked" title="开工条件未满足">
      <p class="tasks__target">{{ blocked.title }}</p>
      <ReasonList :items="blocked.reasons" label="未满足的条件" />
      <div class="pd-foot"><Btn @click="blocked = null">关闭</Btn></div>
    </Section>
    <ListPage :config="config" />
  </div>
</template>

<style scoped>
.tasks {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.tasks__target {
  margin: 0 0 var(--sp-3);
  font-weight: 600;
}
</style>
