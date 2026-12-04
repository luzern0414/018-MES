<script setup lang="ts">
import { computed } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import Section from '../../../framework/Section.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { personLabel } from '../../../data/people'
import { useMesStore } from '../../../stores/mes'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import StatBlock from '../components/StatBlock.vue'
import { LEAN_ISSUES, LEAN_SOURCES, LEAN_STAGES, currentMeeting, pointsOf } from '../data'
import { stepText } from '../util'

const mes = useMesStore()

const rows = computed(() =>
  LEAN_ISSUES.map((i) => ({
    id: i.id,
    title: i.title,
    source: i.source,
    workOrderId: i.workOrderId,
    machineNo: i.machineNo,
    step: stepText(i.stepNo, i.stepName),
    dept: i.dept,
    foundBy: personLabel(i.foundBy),
    foundAt: i.foundAt,
    stage: i.stage,
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'id', label: '问题编号', kind: 'link', sortable: true, width: 110, to: (r) => `/quality/lean/${r.id}` },
  { key: 'title', label: '问题', width: 220 },
  { key: 'source', label: '来源', kind: 'tag', width: 110, tones: { 质检巡检: 'info', 设计: 'maint', 售后反馈: 'fault', 物料: 'idle' } },
  { key: 'workOrderId', label: '工单', kind: 'link', sortable: true, width: 110, to: (r) => `/production/orders/${r.workOrderId}` },
  { key: 'machineNo', label: '整机', width: 150 },
  { key: 'step', label: '工序', width: 240 },
  { key: 'dept', label: '责任部门', width: 120 },
  { key: 'foundBy', label: '发现人', width: 150 },
  { key: 'foundAt', label: '发现时间', sortable: true, width: 160 },
  { key: 'stage', label: '阶段', kind: 'tag', width: 110, tones: { 问题发现: 'fault', 问题分析: 'maint', 跨部门整改: 'info', 周会复盘: 'idle', 已闭环: 'run' } },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'quality-lean',
  title: '精益生产',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'stage',
  statusOrder: LEAN_STAGES,
  searchKeys: ['id', 'title', 'workOrderId', 'machineNo', 'dept'],
  searchPlaceholder: '搜问题编号或整机编号',
  filters: [
    { key: 'source', label: '来源', options: LEAN_SOURCES },
    { key: 'dept', label: '责任部门', options: [...new Set(LEAN_ISSUES.map((i) => i.dept))] },
  ],
  rowActions: [{ label: '查看', to: (r) => `/quality/lean/${r.id}` }],
  defaultSort: { key: 'foundAt', dir: 'desc' },
  emptyText: '质量问题暂无数据',
}))

/* 每周精益会议：提升点数全部由提升点列表统计 */
const meeting = computed(() => currentMeeting(mes.today))
const points = computed(() => (meeting.value ? pointsOf(meeting.value.id) : []))
const landed = computed(() => points.value.filter((p) => !!p.landedAt).length)
const total = computed(() => points.value.length)
const pending = computed(() => total.value - landed.value)
const percent = computed(() => (total.value ? Math.round((landed.value / total.value) * 100) : null))
const weekday = (d: string) => '周' + '日一二三四五六'[new Date(`${d}T00:00:00`).getDay()]

const pointRows = computed(() =>
  points.value.map((p) => ({
    id: p.id,
    text: p.text,
    issueId: p.issueId,
    dept: p.dept,
    owner: personLabel(p.ownerCode),
    plannedAt: p.plannedAt,
    state: p.landedAt ? '已落地' : '待落地',
    landedAt: p.landedAt,
  })),
)
const pointCols: MiniCol[] = [
  { key: 'text', label: '提升点' },
  { key: 'issueId', label: '关联问题' },
  { key: 'dept', label: '责任部门' },
  { key: 'owner', label: '落地责任人' },
  { key: 'plannedAt', label: '计划落地' },
  { key: 'state', label: '落地情况' },
]
</script>

<template>
  <div class="stack">
    <Section title="每周精益会议">
      <div v-if="meeting" class="meet">
        <div class="meet__top">
          <div class="meet__stats">
            <StatBlock :value="total" label="提升点总数" unit="个" />
            <StatBlock :value="landed" label="已落地" unit="个" />
            <StatBlock :value="pending" label="待落地" unit="个" />
          </div>
          <div class="meet__prog">
            <p class="meet__line">
              <span>会议时间 {{ meeting.date }} {{ weekday(meeting.date) }}</span>
              <span>落地进度 {{ percent === null ? '无数据' : `${landed} / ${total} 个，${percent}%` }}</span>
            </p>
            <div class="bar" role="progressbar" aria-label="提升点落地进度" aria-valuemin="0" :aria-valuemax="total" :aria-valuenow="landed" :aria-valuetext="percent === null ? '无数据' : `已落地 ${landed} 个，共 ${total} 个`">
              <i :style="{ width: `${percent ?? 0}%` }" />
            </div>
          </div>
        </div>
        <MiniTable :columns="pointCols" :rows="pointRows" row-key="id" label="本次会议提升点">
          <template #cell="{ row, col, value }">
            <RouterLink v-if="col.key === 'issueId'" class="link" :to="`/quality/lean/${row.issueId}`">{{ row.issueId }}</RouterLink>
            <span v-else-if="col.key === 'state'" class="status-tag" :class="row.landedAt ? 'status-tag--run' : 'status-tag--maint'">{{ row.landedAt ? `已落地 ${row.landedAt}` : '待落地' }}</span>
            <template v-else>{{ value }}</template>
          </template>
        </MiniTable>
      </div>
      <p v-else class="empty">没有已召开的会议</p>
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

.meet {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.meet__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-4) var(--sp-6);
}

.meet__stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
}

.meet__prog {
  flex: 1;
  min-width: 280px;
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}

.meet__line {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--sp-2) var(--sp-4);
  margin: 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.bar {
  height: 12px;
  border-radius: 6px;
  background: var(--zone);
  overflow: hidden;
}

.bar i {
  display: block;
  height: 100%;
  background: var(--action);
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}

.empty {
  margin: 0;
  color: var(--ink-2);
}
</style>
