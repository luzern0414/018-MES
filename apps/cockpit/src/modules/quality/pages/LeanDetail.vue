<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { personLabel } from '../../../data/people'
import { useMesStore } from '../../../stores/mes'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import { COOP_KINDS, LEAN_ISSUES, LEAN_MEETINGS, LEAN_POINTS, LEAN_SEGMENTS, SELF_CAUSES, segmentStates } from '../data'
import { stepText } from '../util'

const route = useRoute()
const mes = useMesStore()

const it = computed(() => LEAN_ISSUES.find((i) => i.id === String(route.params.id)))
const states = computed(() => (it.value ? segmentStates(it.value.stage) : []))
const stageTone = { 问题发现: 'fault', 问题分析: 'maint', 跨部门整改: 'info', 周会复盘: 'idle', 已闭环: 'run' } as const

const facts = computed<Fact[]>(() => {
  const i = it.value!
  return [
    { label: '问题编号', value: i.id },
    { label: '阶段', value: i.stage, tone: stageTone[i.stage] },
    { label: '来源', value: i.source },
    { label: '来源范围', value: i.source === '售后反馈' ? '外部' : '内部' },
    { label: '工单', value: i.workOrderId, to: `/production/orders/${i.workOrderId}` },
    { label: '整机', value: i.machineNo, to: { path: '/quality/trace', query: { q: i.machineNo } } },
    { label: '工序', value: stepText(i.stepNo, i.stepName) },
    { label: '工位', value: mes.rules.station(i.stationId)?.name },
    { label: '责任部门', value: i.dept },
    { label: '发现人', value: personLabel(i.foundBy) },
    { label: '发现时间', value: i.foundAt },
    { label: '问题描述', value: i.description, wide: true },
  ]
})

/* 问题分析整改：自我原因与协同反馈的类别逐项列出有或无 */
const analysisFacts = computed<Fact[]>(() => {
  const i = it.value!
  return [
    { label: '分析时间', value: i.analyzedAt },
    { label: '原因说明', value: i.selfNote, wide: true },
    { label: '下次如何避免', value: i.avoid, wide: true },
  ]
})
const reached = (n: number) => states.value[n] !== '未开始'

const coopRows = computed(() =>
  (it.value?.coop ?? []).map((c, n) => ({ id: String(n), kind: c.kind, dept: c.dept, plan: c.plan || '待提交', owner: personLabel(c.ownerCode), submittedAt: c.submittedAt })),
)
const coopCols: MiniCol[] = [
  { key: 'kind', label: '协同类别' },
  { key: 'dept', label: '责任部门' },
  { key: 'plan', label: '整改方案' },
  { key: 'owner', label: '落地责任人' },
  { key: 'submittedAt', label: '提交时间' },
]

const pointRows = computed(() =>
  LEAN_POINTS.filter((p) => p.issueId === it.value?.id).map((p) => ({
    id: p.id,
    meeting: LEAN_MEETINGS.find((m) => m.id === p.meetingId)?.date ?? '',
    text: p.text,
    dept: p.dept,
    owner: personLabel(p.ownerCode),
    plannedAt: p.plannedAt,
    landedAt: p.landedAt,
  })),
)
const pointCols: MiniCol[] = [
  { key: 'meeting', label: '会议时间' },
  { key: 'text', label: '提升点' },
  { key: 'dept', label: '责任部门' },
  { key: 'owner', label: '落地责任人' },
  { key: 'plannedAt', label: '计划落地' },
  { key: 'state', label: '落地情况' },
]
</script>

<template>
  <DetailLayout v-if="it" :title="`质量问题 ${it.id}`" back-to="/quality/lean">
    <Section title="闭环进度">
      <ol class="flow" aria-label="闭环进度">
        <li v-for="(name, n) in LEAN_SEGMENTS" :key="name" class="flow__step" :class="{ 'is-done': states[n] === '已完成', 'is-now': states[n] === '进行中' }" :aria-current="states[n] === '进行中' ? 'step' : undefined">
          <b class="flow__no">{{ n + 1 }}</b>
          <span class="flow__name">{{ name }}</span>
          <span class="status-tag" :class="states[n] === '已完成' ? 'status-tag--run' : states[n] === '进行中' ? 'status-tag--info' : 'status-tag--idle'">{{ states[n] }}</span>
        </li>
      </ol>
    </Section>

    <Section title="问题发现与收集"><Facts :items="facts" /></Section>

    <Section title="问题分析整改">
      <div v-if="reached(1)" class="analysis">
        <div class="row">
          <span class="row__label">自我原因</span>
          <span v-for="c in SELF_CAUSES" :key="c" class="status-tag" :class="it.selfCauses.includes(c) ? 'status-tag--maint' : 'status-tag--idle'">{{ c }} {{ it.selfCauses.includes(c) ? '有' : '无' }}</span>
        </div>
        <div class="row">
          <span class="row__label">协同反馈</span>
          <span v-for="k in COOP_KINDS" :key="k" class="status-tag" :class="it.coop.some((c) => c.kind === k) ? 'status-tag--info' : 'status-tag--idle'">{{ k }} {{ it.coop.some((c) => c.kind === k) ? '有' : '无' }}</span>
        </div>
        <Facts :items="analysisFacts" />
      </div>
      <p v-else class="empty">尚未进入问题分析</p>
    </Section>

    <Section title="跨部门协同">
      <MiniTable v-if="reached(2) && coopRows.length" :columns="coopCols" :rows="coopRows" row-key="id" label="各部门整改方案">
        <template #cell="{ col, value }">
          <span v-if="col.key === 'plan' && value === '待提交'" class="status-tag status-tag--maint">待提交</span>
          <template v-else>{{ value === '' ? '—' : value }}</template>
        </template>
      </MiniTable>
      <p v-else-if="reached(2)" class="empty">没有需要协同的部门</p>
      <p v-else class="empty">尚未进入跨部门协同</p>
    </Section>

    <Section title="会议复盘">
      <MiniTable v-if="pointRows.length" :columns="pointCols" :rows="pointRows" row-key="id" label="会议提升点">
        <template #cell="{ row, col, value }">
          <span v-if="col.key === 'state'" class="status-tag" :class="row.landedAt ? 'status-tag--run' : 'status-tag--maint'">{{ row.landedAt ? `已落地 ${row.landedAt}` : '待落地' }}</span>
          <template v-else>{{ value }}</template>
        </template>
      </MiniTable>
      <p v-else class="empty">尚未进入会议复盘</p>
    </Section>
  </DetailLayout>
  <DetailLayout v-else title="质量问题" back-to="/quality/lean">
    <Section title="查询结果"><p class="empty">未找到该质量问题</p></Section>
  </DetailLayout>
</template>

<style scoped>
.flow {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--sp-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.flow__step {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  min-width: 0;
  padding: var(--sp-3) var(--sp-4);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--r-3);
}

.flow__step.is-now {
  background: var(--action-tint);
  border-color: var(--action);
}

.flow__step.is-done {
  background: var(--success-tint);
  border-color: var(--success);
}

.flow__no {
  display: grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--surface);
  border: 2px solid var(--line);
  font-size: var(--fs-aux);
}

.is-now .flow__no {
  border-color: var(--action);
  color: var(--action-press);
}

.is-done .flow__no {
  border-color: var(--success);
  color: var(--success-ink);
}

.flow__name {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-body);
  font-weight: 600;
}

.analysis {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2) var(--sp-3);
}

.row__label {
  min-width: 80px;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.empty {
  margin: 0;
  color: var(--ink-2);
  font-size: var(--fs-aux);
}
</style>
