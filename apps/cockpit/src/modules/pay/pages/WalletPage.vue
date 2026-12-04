<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { computed, ref, watch } from 'vue'
import Section from '../../../framework/Section.vue'
import { PEOPLE, personLabel } from '../../../data/people'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import StatBlock from '../components/StatBlock.vue'
import { ASSEMBLERS, MENTOR_PERCENT, MENTORS, NO_DATA_TIER, yuan } from '../data'
import { MONTH_OPTIONS, rateText, usePayModel } from '../model'

const { mes, currentMonth, statsOf } = usePayModel()

/* 默认工人：当前角色对应的装配人员虚拟工号，当前角色不是装配人员时取 A01；切换角色后重新取默认 */
const defaultCode = computed(() => PEOPLE.find((p) => p.role === mes.role && ASSEMBLERS.some((a) => a.code === p.code))?.code ?? 'A01')
const pickedCode = ref('')
const pickedMonth = ref('')
watch(
  () => mes.role,
  () => (pickedCode.value = ''),
)
const code = computed({ get: () => pickedCode.value || defaultCode.value, set: (v: string) => (pickedCode.value = v) })
const month = computed({ get: () => pickedMonth.value || currentMonth.value, set: (v: string) => (pickedMonth.value = v) })
const prefix = computed(() => (month.value === currentMonth.value ? '本月' : month.value))

const stats = computed(() => statsOf(month.value))
const me = computed(() => stats.value.get(code.value)!)
const person = computed(() => ASSEMBLERS.find((p) => p.code === code.value)!)

/* 班组内排名：同班组全部成员按当月收入从高到低排，收入相同并列，名次是比自己高的人数加一 */
const team = computed(() =>
  ASSEMBLERS.filter((p) => p.team === person.value.team)
    .map((p) => {
      const s = stats.value.get(p.code)!
      return { code: p.code, person: personLabel(p.code), qty: s.qty, total: s.total }
    })
    .sort((a, b) => b.total - a.total || a.code.localeCompare(b.code)),
)
const rankOf = (total: number) => team.value.filter((t) => t.total > total).length + 1
const rank = computed(() => rankOf(me.value.total))
const teamRows = computed<Array<Record<string, any>>>(() => team.value.map((t) => ({ code: t.code, rank: String(rankOf(t.total)), person: t.person, qty: String(t.qty), total: yuan(t.total) })))
const teamCols: MiniCol[] = [
  { key: 'rank', label: '名次', width: 70, align: 'center' },
  { key: 'person', label: '装配人员', width: 150 },
  { key: 'qty', label: '产量（件）', width: 110, align: 'right' },
  { key: 'total', label: '收入（元）', width: 130, align: 'right' },
]

/* 收入构成：每一项写明基数与算式，合计等于四项相加 */
const parts = computed<Array<Record<string, any>>>(() => {
  const s = me.value
  return [
    { key: 'piece', item: '计件工资', basis: `${s.qty} 件`, amount: yuan(s.pieceWage) },
    { key: 'time', item: '计时工资', basis: `${s.days} 天 乘 ${yuan(s.dayWage)} 元`, amount: yuan(s.timeWage) },
    { key: 'tier', item: '阶梯绩效', basis: s.tier === NO_DATA_TIER ? '无数据' : `${s.tier} ${s.qty} 件 乘 ${yuan(s.perPiece)} 元`, amount: yuan(s.tierBonus) },
    { key: 'mentor', item: '师徒加成', basis: MENTORS[code.value] ? `徒弟 ${MENTORS[code.value]} 计件工资 ${yuan(s.apprenticeWage)} 元的 ${MENTOR_PERCENT}%` : '无', amount: yuan(s.mentorBonus) },
    { key: 'sum', item: '合计', basis: '', amount: yuan(s.total) },
  ]
})
const partCols: MiniCol[] = [
  { key: 'item', label: '项目', width: 100 },
  { key: 'basis', label: '基数' },
  { key: 'amount', label: '金额（元）', width: 120, align: 'right' },
]

/* 近期明细：当月归属到该工人的报工，最近的在前 */
const recent = computed<Array<Record<string, any>>>(() =>
  [...me.value.lines]
    .sort((a, b) => b.at.localeCompare(a.at) || b.stepNo - a.stepNo)
    .map((l) => ({ id: l.reportId + l.operationId, at: l.at, machineNo: l.machineNo, step: `第${l.stepNo}道 ${l.stepName}`, qty: String(l.qty), price: yuan(l.price), amount: yuan(l.amount) })),
)
const recentCols: MiniCol[] = [
  { key: 'at', label: '报工时间', width: 160 },
  { key: 'machineNo', label: '整机编号', width: 140 },
  { key: 'step', label: '工序', width: 240 },
  { key: 'qty', label: '数量（件）', width: 100, align: 'right' },
  { key: 'price', label: '单价（元）', width: 130, align: 'right' },
  { key: 'amount', label: '金额（元）', width: 140, align: 'right' },
]
</script>

<template>
  <div class="page">
    <div class="bar" role="group" aria-label="账本筛选">
      <label class="pick">
        <span>工人</span>
        <ElSelect v-model="code" class="pick__sel" size="large" aria-label="工人">
          <ElOption v-for="p in ASSEMBLERS" :key="p.code" :value="p.code" :label="personLabel(p.code)" />
        </ElSelect>
      </label>
      <label class="pick">
        <span>月份</span>
        <ElSelect v-model="month" class="pick__sel pick__sel--month" size="large" aria-label="月份">
          <ElOption v-for="m in MONTH_OPTIONS" :key="m" :value="m" :label="m" />
        </ElSelect>
      </label>
    </div>

    <Section :title="`${prefix}账本`">
      <div class="stats">
        <StatBlock :value="me.qty" :label="`${prefix}产量`" unit="件" />
        <StatBlock :value="yuan(me.total)" :label="`${prefix}收入`" unit="元" />
        <StatBlock :value="`第 ${rank} 名`" label="班组内排名" :unit="`${person.team}共 ${team.length} 人`" />
        <StatBlock :value="rateText(me)" label="良品率" />
      </div>
    </Section>

    <div class="two">
      <Section title="收入构成">
        <MiniTable :columns="partCols" :rows="parts" row-key="key" label="收入构成" :highlight="(r) => r.key === 'sum'" />
      </Section>
      <Section title="班组收入排名">
        <MiniTable :columns="teamCols" :rows="teamRows" row-key="code" label="班组收入排名" :highlight="(r) => r.code === code" />
      </Section>
    </div>

    <Section title="近期明细">
      <MiniTable :columns="recentCols" :rows="recent" row-key="id" label="近期报工明细" :empty="`${month}没有报工明细`" />
    </Section>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.bar {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: var(--sp-6);
}

.pick {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.pick__sel {
  width: 180px;
}

.pick__sel--month {
  width: 120px;
}

.stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
}

.two {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--sp-4);
  align-items: start;
}

@media (max-width: 1279px) {
  .two {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
