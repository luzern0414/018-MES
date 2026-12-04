<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import StepBar from '../components/StepBar.vue'
import { useSalesModel } from '../model'

/* 面向客户的订单进度页：只显示整机编号、当前状态、预计交期与工序进展，不出现内部异常、领料、检验细节 */
const route = useRoute()
const { mes, contract, stepsOf } = useSalesModel()

const row = computed(() => contract(String(route.params.id)))
const wo = computed(() => (row.value ? mes.rules.workOrder(row.value.workOrderId) : undefined))
const steps = computed(() => stepsOf(wo.value))
const done = computed(() => steps.value.filter((s) => s.status === '已完成').length)

/** 面向客户的状态说明与色调 */
const state = computed(() => {
  const r = row.value
  const w = wo.value
  if (!r || !w) return { text: '—', tone: 'idle' as const }
  if (r.status === '已交付') return { text: '已交付', tone: 'run' as const }
  const map = {
    草稿: { text: '排产准备中', tone: 'idle' as const },
    待开工: { text: '待开工', tone: 'info' as const },
    进行中: { text: '装配中', tone: 'run' as const },
    待检验: { text: '待整机检验', tone: 'maint' as const },
    已完成: { text: '已完工待发货', tone: 'run' as const },
  }
  return map[w.status]
})

const stage = computed(() => {
  const s = steps.value
  const cur = s.find((x) => x.status === '进行中' || x.status === '已暂停') ?? s.find((x) => x.status === '未开始')
  return cur && wo.value && wo.value.status !== '草稿' ? `第${cur.no}道 ${cur.name}` : ''
})

const head = computed<Fact[]>(() => {
  const r = row.value
  const w = wo.value
  if (!r || !w) return []
  return [
    { label: '整机编号', value: w.machineNo },
    { label: '当前状态', value: state.value.text, tone: state.value.tone },
    { label: '当前工序', value: stage.value },
    { label: '预计交期', value: r.deliveryDate },
    { label: '完成工序', value: steps.value.length && w.status !== '草稿' ? `${done.value}/${steps.value.length} 道` : '' },
  ]
})

/* 客户能看到的进展：工序开工与完成、工单下达与完工，其余内部记录不列出 */
const progress = computed(() => {
  const w = wo.value
  if (!w) return []
  const name = (objectId: string) => mes.rules.opsOf(w.id).find((o) => o.id === objectId)
  const out: Array<{ at: string; text: string }> = []
  for (const e of mes.rules.timeline(w.machineNo)) {
    if (e.objectType === '工序' && (e.action === '开工' || e.action === '报工')) {
      const op = name(e.objectId)
      if (op) out.push({ at: e.at, text: `第${op.stepNo}道 ${op.name}${e.action === '开工' ? ' 开始装配' : ' 完成'}` })
    } else if (e.objectType === '工单' && e.action === '下达工单') out.push({ at: e.at, text: '订单已排产' })
    else if (e.objectType === '工单' && e.action === '确认完工') out.push({ at: e.at, text: '整机装配完成' })
  }
  return out.slice(0, 8)
})
const cols: MiniCol[] = [
  { key: 'at', label: '时间', width: 170 },
  { key: 'text', label: '进展' },
]
const rowsWithKey = computed(() => progress.value.map((p, i) => ({ ...p, k: `${i}` })))
</script>

<template>
  <DetailLayout :title="row && wo ? `${wo.machineNo} 订单进度` : '订单不存在'" back-to="/sales/follow">
    <template v-if="row && wo">
      <Section title="订单状态"><Facts :items="head" /></Section>
      <Section title="工序进展"><StepBar :steps="steps" label="十一道工序进展" customer-view /></Section>
      <Section title="最近进展">
        <MiniTable :columns="cols" :rows="rowsWithKey" row-key="k" label="最近进展" empty="订单暂无进展" />
      </Section>
    </template>
    <Section v-else title="订单状态"><p class="none">没有找到该订单</p></Section>
  </DetailLayout>
</template>

<style scoped>
.none {
  margin: 0;
  color: var(--ink-2);
}
</style>
