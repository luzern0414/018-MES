<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import TimeLine, { type TimeItem } from '../components/TimeLine.vue'
import { EX_TONE, KIND_TONE, RESULT_TONE, actorOf, recheckState, stepText } from '../util'

const route = useRoute()
const mes = useMesStore()

const ex = computed(() => mes.data.exceptions.find((e) => e.id === String(route.params.id)))
const wo = computed(() => (ex.value?.workOrderId ? mes.rules.workOrder(ex.value.workOrderId) : undefined))

const facts = computed<Fact[]>(() => {
  const e = ex.value!
  return [
    { label: '异常编号', value: e.id },
    { label: '类型', value: e.kind, tone: KIND_TONE[e.kind] },
    { label: '状态', value: e.status, tone: EX_TONE[e.status] },
    { label: '阻断标记', value: e.blocking ? '阻断' : '不阻断', tone: e.blocking ? 'fault' : 'idle' },
    { label: '关联工单', value: e.workOrderId, to: e.workOrderId ? `/production/orders/${e.workOrderId}` : undefined },
    { label: '整机', value: wo.value?.machineNo, to: wo.value ? { path: '/quality/trace', query: { q: wo.value.machineNo } } : undefined },
    { label: '工位', value: mes.rules.station(e.workstationId)?.name },
    { label: '处理人角色', value: e.handler },
    { label: '登记时间', value: e.createdAt },
    { label: '问题描述', value: e.description, wide: true },
    { label: '影响', value: e.impact, wide: true },
  ]
})
const outcome = computed<Fact[]>(() => [
  { label: '处理措施', value: ex.value?.measure, wide: true },
  { label: '复核结论', value: ex.value?.conclusion, wide: true },
])

const timeline = computed<TimeItem[]>(() =>
  (ex.value?.history ?? []).map((h, i) => {
    const title = h.status === '待处理' ? '登记' : h.status === '处理中' ? (h.note.startsWith('驳回') ? '驳回' : '开始处理') : h.status === '待复核' ? '提交处理措施' : '复核关闭'
    return { key: `${i}`, at: h.at, who: actorOf(h.byRole), title, tag: h.status, tone: EX_TONE[h.status], note: h.note === title ? '' : h.note }
  }),
)

/* 质量异常关联的检验：同一工单下的检验记录与复检 */
const inspections = computed(() => {
  const e = ex.value
  if (!e || e.kind !== '质量' || !e.workOrderId) return []
  return mes.data.inspections
    .filter((i) => i.workOrderId === e.workOrderId)
    .sort((a, b) => (a.at < b.at ? -1 : 1))
    .map((i) => ({ id: i.id, step: stepText(i.stepNo, wo.value?.snapshot?.route.steps.find((s) => s.no === i.stepNo)?.name ?? ''), result: i.result, at: i.at, parent: i.parentId ? `原检验 ${i.parentId}` : '' }))
})
const inspCols: MiniCol[] = [
  { key: 'id', label: '检验编号' },
  { key: 'step', label: '工序' },
  { key: 'result', label: '结果' },
  { key: 'at', label: '检验时间' },
  { key: 'parent', label: '复检关联' },
]
const hasPassedRecheck = computed(() => mes.data.inspections.some((i) => ex.value && i.workOrderId === ex.value.workOrderId && i.result === '合格' && i.parentId))
/** 可以继续复检的不合格记录：最近一条且没有复检、没到次数上限 */
const recheckTarget = computed(() => {
  const e = ex.value
  if (!e || e.kind !== '质量') return undefined
  return mes.data.inspections
    .filter((i) => i.workOrderId === e.workOrderId && i.result === '不合格')
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .find((i) => recheckState(mes.data.inspections, i).ok)
})
</script>

<template>
  <DetailLayout v-if="ex" :title="`异常 ${ex.id}`" back-to="/quality/exceptions">
    <template #actions>
      <Btn v-if="ex.kind === '质量' && ex.status !== '已关闭' && recheckTarget" :to="{ path: '/quality/inspections/new', query: { parent: recheckTarget.id } }">新增复检</Btn>
      <Btn v-if="ex.status === '待处理' || ex.status === '处理中'" kind="primary" :to="`/quality/exceptions/${ex.id}/handle`">提交处理措施</Btn>
      <Btn v-if="ex.status === '待复核'" kind="primary" :to="`/quality/exceptions/${ex.id}/review`">复核</Btn>
    </template>

    <Section title="基本信息"><Facts :items="facts" /></Section>

    <Section v-if="ex.measure || ex.conclusion" title="处理与复核"><Facts :items="outcome" /></Section>

    <Section v-if="ex.kind === '质量'" title="关联检验">
      <div class="insp">
        <p class="line">
          <span>合格复检</span>
          <span class="status-tag" :class="hasPassedRecheck ? 'status-tag--run' : 'status-tag--idle'">{{ hasPassedRecheck ? '已有' : '没有' }}</span>
        </p>
        <MiniTable :columns="inspCols" :rows="inspections" row-key="id" label="关联检验" empty="该工单没有检验记录">
          <template #cell="{ row, col, value }">
            <RouterLink v-if="col.key === 'id'" class="link" :to="`/quality/inspections/${row.id}`">{{ row.id }}</RouterLink>
            <span v-else-if="col.key === 'result'" class="status-tag" :class="`status-tag--${RESULT_TONE[row.result as string]}`">{{ row.result }}</span>
            <template v-else>{{ value === '' ? '—' : value }}</template>
          </template>
        </MiniTable>
      </div>
    </Section>

    <Section title="历史时间线"><TimeLine :items="timeline" label="历史时间线" /></Section>
  </DetailLayout>
  <DetailLayout v-else title="异常记录" back-to="/quality/exceptions">
    <Section title="查询结果"><p class="empty">未找到该异常记录</p></Section>
  </DetailLayout>
</template>

<style scoped>
.insp {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.line {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  margin: 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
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
