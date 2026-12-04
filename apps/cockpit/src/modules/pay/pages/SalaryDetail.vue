<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { DEFECTS } from '../../../data/defects'
import { PEOPLE, personLabel } from '../../../data/people'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import StatBlock from '../components/StatBlock.vue'
import { MENTOR_PERCENT, MENTORS, monthKey, NO_DATA_TIER, NO_TIER, yuan } from '../data'
import { MONTH_OPTIONS, mentorText, rateText, usePayModel } from '../model'

const route = useRoute()
const router = useRouter()
const { currentMonth, statsOf } = usePayModel()

const code = computed(() => String(route.params.code))
const person = computed(() => PEOPLE.find((p) => p.code === code.value && p.role === '装配人员'))
const month = computed(() => {
  const m = String(route.query.month ?? '')
  return MONTH_OPTIONS.includes(m) ? m : currentMonth.value
})
function pick(m: string) {
  void router.replace({ path: route.path, query: { month: m } })
}

const stat = computed(() => statsOf(month.value).get(code.value))

const parts = computed<Array<Record<string, any>>>(() => {
  const s = stat.value
  if (!s) return []
  const rows: Array<Record<string, any>> = s.lines.map((l) => ({
    id: l.reportId + l.operationId,
    reportId: l.reportId,
    at: l.at,
    workOrderId: l.workOrderId,
    machineNo: l.machineNo,
    step: `第${l.stepNo}道 ${l.stepName}`,
    qty: String(l.qty),
    price: yuan(l.price),
    amount: yuan(l.amount),
  }))
  if (rows.length) rows.push({ id: 'sum', reportId: '合计', at: '', workOrderId: '', machineNo: '', step: '', qty: String(s.qty), price: '', amount: yuan(s.pieceWage) })
  return rows
})
const partCols: MiniCol[] = [
  { key: 'reportId', label: '报工编号', width: 100 },
  { key: 'at', label: '报工时间', width: 150 },
  { key: 'workOrderId', label: '工单', width: 100 },
  { key: 'machineNo', label: '整机编号', width: 130 },
  { key: 'step', label: '工序', width: 220 },
  { key: 'qty', label: '数量（件）', width: 90, align: 'right' },
  { key: 'price', label: '单价（元）', width: 110, align: 'right' },
  { key: 'amount', label: '金额（元）', width: 120, align: 'right' },
]

const defects = computed<Array<Record<string, any>>>(() =>
  DEFECTS.filter((d) => d.byCode === code.value && d.at.slice(0, 7) === monthKey(month.value)).map((d) => ({ id: d.id, at: d.at, machineNo: d.machineNo, step: `第${d.stepNo}道 ${d.stepName}`, item: d.item, qty: String(d.qty), handling: d.handling })),
)
const defectCols: MiniCol[] = [
  { key: 'id', label: '记录编号', width: 110 },
  { key: 'at', label: '登记时间', width: 160 },
  { key: 'machineNo', label: '整机编号', width: 140 },
  { key: 'step', label: '工序', width: 240 },
  { key: 'item', label: '不良品项', width: 160 },
  { key: 'qty', label: '数量（件）', width: 100, align: 'right' },
  { key: 'handling', label: '处理', width: 110 },
]

const timeFacts = computed<Fact[]>(() => {
  const s = stat.value
  return s ? [{ label: '出勤天数（天）', value: s.days }, { label: '日薪（元每天）', value: yuan(s.dayWage) }, { label: '计时工资（元）', value: yuan(s.timeWage) }] : []
})

const tierFacts = computed<Fact[]>(() => {
  const s = stat.value
  if (!s) return []
  const tone = s.tier === NO_DATA_TIER ? 'idle' : s.tier === NO_TIER ? 'maint' : 'run'
  return [
    { label: '良品数（件）', value: s.qty },
    { label: '不良品数（件）', value: s.bad },
    { label: '良品率', value: rateText(s) },
    { label: '阶梯档位', value: s.tier, tone },
    { label: '每件加成（元）', value: yuan(s.perPiece) },
    { label: '阶梯绩效（元）', value: yuan(s.tierBonus) },
  ]
})

const mentorFacts = computed<Fact[]>(() => {
  const s = stat.value
  if (!s) return []
  const list: Fact[] = [{ label: '师徒关系', value: mentorText(code.value) }]
  if (MENTORS[code.value]) {
    list.push({ label: `徒弟 ${MENTORS[code.value]} 计件工资（元）`, value: yuan(s.apprenticeWage) }, { label: '加成比例', value: `${MENTOR_PERCENT}%` }, { label: '师徒加成（元）', value: yuan(s.mentorBonus) })
  }
  return list
})
</script>

<template>
  <DetailLayout :title="person && stat ? `${personLabel(code)} ${month}工资` : '装配人员不存在'" back-to="/pay/salary">
    <template #actions>
      <ElSelect :model-value="month" class="month" size="large" aria-label="月份" @update:model-value="pick">
        <ElOption v-for="m in MONTH_OPTIONS" :key="m" :value="m" :label="m" />
      </ElSelect>
    </template>
    <template v-if="person && stat">
      <Section title="工资构成">
        <div class="stats">
          <StatBlock :value="yuan(stat.pieceWage)" label="计件工资" unit="元" />
          <StatBlock :value="yuan(stat.timeWage)" label="计时工资" unit="元" />
          <StatBlock :value="yuan(stat.bonus)" label="绩效" unit="元" />
          <StatBlock :value="yuan(stat.total)" label="合计" unit="元" />
        </div>
      </Section>

      <Section title="计件明细">
        <MiniTable :columns="partCols" :rows="parts" row-key="id" label="逐条报工乘单价" :empty="`${month}没有归属到该人员的报工`" :highlight="(r) => r.id === 'sum'" />
      </Section>

      <Section title="计时工资"><Facts :items="timeFacts" /></Section>
      <Section title="阶梯绩效"><Facts :items="tierFacts" /></Section>
      <Section title="师徒绩效"><Facts :items="mentorFacts" /></Section>

      <Section title="不良品记录">
        <MiniTable :columns="defectCols" :rows="defects" row-key="id" label="不良品记录" :empty="`${month}没有不良品记录`" />
      </Section>
    </template>
    <Section v-else title="工资构成"><p class="none">没有找到该装配人员</p></Section>
  </DetailLayout>
</template>

<style scoped>
.month {
  width: 120px;
}

.stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
}

.none {
  margin: 0;
  color: var(--ink-2);
}
</style>
