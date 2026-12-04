<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { computed, ref } from 'vue'
import { font, palette } from '../../../composables/chartTheme'
import ChartHost from '../../../framework/ChartHost.vue'
import ListPage from '../../../framework/ListPage.vue'
import Section from '../../../framework/Section.vue'
import type { Column, ListConfig, Tone } from '../../../framework/types'
import { personLabel } from '../../../data/people'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import { ASSEMBLERS, MENTOR_PERCENT, MENTORS, NO_DATA_TIER, NO_TIER, TIERS, yuan } from '../data'
import { MONTH_OPTIONS, mentorText, rateText, usePayModel } from '../model'

const { currentMonth, statsOf } = usePayModel()
const picked = ref('')
const month = computed({ get: () => picked.value || currentMonth.value, set: (v: string) => (picked.value = v) })

/* 每位装配人员一行：良品数取计件产量，不良品数取不良品记录，良品率与档位按档位表判定 */
const rows = computed(() => {
  const stats = statsOf(month.value)
  return ASSEMBLERS.map((p) => {
    const s = stats.get(p.code)!
    return {
      code: p.code,
      person: personLabel(p.code),
      team: p.team,
      good: s.qty,
      bad: s.bad,
      rate: s.rate,
      rateText: rateText(s),
      tier: s.tier,
      tierBonus: s.tierBonus,
      mentor: mentorText(p.code),
      mentorBonus: s.mentorBonus,
    }
  })
})
type Row = (typeof rows.value)[number]

const tierTone: Record<string, Tone> = { 一档: 'run', 二档: 'info', 三档: 'maint', [NO_TIER]: 'idle', [NO_DATA_TIER]: 'idle' }
const columns: Column<Row>[] = [
  { key: 'person', label: '装配人员', kind: 'link', sortable: true, width: 120, to: (r) => ({ path: `/pay/salary/${r.code}`, query: { month: month.value } }) },
  { key: 'team', label: '班组', sortable: true, width: 90 },
  { key: 'good', label: '良品数（件）', kind: 'num', sortable: true, width: 110 },
  { key: 'bad', label: '不良品数（件）', kind: 'num', sortable: true, width: 120 },
  { key: 'rate', label: '良品率', kind: 'num', sortable: true, width: 90, format: (r) => r.rateText },
  { key: 'tier', label: '阶梯档位', kind: 'tag', sortable: true, width: 100, tones: tierTone },
  { key: 'tierBonus', label: '阶梯绩效（元）', kind: 'num', sortable: true, width: 130, format: (r) => yuan(r.tierBonus), hidden: true },
  { key: 'mentor', label: '师徒关系', width: 130 },
  { key: 'mentorBonus', label: '师徒加成（元）', kind: 'num', sortable: true, width: 130, format: (r) => yuan(r.mentorBonus) },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'pay-performance',
  title: `员工绩效${month.value}`,
  rows: rows.value,
  rowKey: 'code',
  columns,
  statusKey: 'tier',
  statusOrder: [...TIERS.map((t) => t.name), NO_TIER, NO_DATA_TIER],
  searchKeys: ['code', 'person', 'team'],
  searchPlaceholder: '搜工号或班组',
  rowActions: [{ label: '查看工资', to: (r) => ({ path: `/pay/salary/${r.code}`, query: { month: month.value } }) }],
}))

/* 条形图：各人良品率，按良品率从高到低，没有分母的人不画条，在图注里列出 */
const charted = computed(() => rows.value.filter((r) => r.rate !== null).sort((a, b) => (b.rate as number) - (a.rate as number) || a.code.localeCompare(b.code)))
const nodata = computed(() => rows.value.filter((r) => r.rate === null).map((r) => r.code))
const option = computed(() => {
  const p = palette()
  const list = charted.value
  return {
    animation: false,
    textStyle: { fontFamily: font },
    grid: { left: 56, right: 72, top: 8, bottom: 32 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      confine: true,
      formatter: (items: Array<{ dataIndex: number }>) => {
        const r = list[items[0].dataIndex]
        return `${r.person}<br/>良品 ${r.good} 件，不良品 ${r.bad} 件<br/>良品率 ${r.rateText}`
      },
    },
    xAxis: { type: 'value', min: 0, max: 100, interval: 20, axisLabel: { formatter: '{value}%', color: p.ink2, fontSize: 12 }, splitLine: { lineStyle: { color: p.line } } },
    yAxis: { type: 'category', inverse: true, data: list.map((r) => r.code), axisLabel: { color: p.ink, fontSize: 14 }, axisLine: { lineStyle: { color: p.line } }, axisTick: { show: false } },
    series: [
      {
        type: 'bar',
        barWidth: 16,
        itemStyle: { color: p.action, borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', color: p.ink, fontSize: 12, formatter: (d: { dataIndex: number }) => list[d.dataIndex].rateText },
        data: list.map((r) => r.rate),
      },
    ],
  }
})
const chartHeight = computed(() => Math.max(160, charted.value.length * 28 + 48))

const tierCols: MiniCol[] = [
  { key: 'name', label: '档位', width: 80 },
  { key: 'rate', label: '月良品率', width: 120, align: 'right' },
  { key: 'qty', label: '月产量', width: 100, align: 'right' },
  { key: 'bonus', label: '每件加成（元）', width: 150, align: 'right' },
]
const tierRows: Array<Record<string, any>> = [
  ...TIERS.map((t) => ({ name: t.name, rate: `不低于 ${t.minRate}%`, qty: `不少于 ${t.minQty} 件`, bonus: yuan(t.perPiece) })),
  { name: NO_TIER, rate: '其余', qty: '其余', bonus: yuan(0) },
]
const mentorFacts: Fact[] = [{ label: '师傅加成', value: `徒弟当月计件工资的 ${MENTOR_PERCENT}%` }]
const pairCols: MiniCol[] = [
  { key: 'master', label: '师傅', width: 150 },
  { key: 'student', label: '徒弟', width: 150 },
  { key: 'team', label: '班组', width: 100 },
]
const pairRows: Array<Record<string, any>> = Object.entries(MENTORS).map(([m, a]) => ({ master: personLabel(m), student: personLabel(a), team: ASSEMBLERS.find((p) => p.code === m)?.team ?? '—' }))
</script>

<template>
  <div class="page">
    <div class="top">
      <Section title="良品率对比">
        <div>
          <p class="cap">单位 百分比，统计范围 {{ month }}，装配人员 {{ rows.length }} 人<template v-if="nodata.length">，无数据 {{ nodata.join(' ') }}</template></p>
          <div class="chart" :style="{ height: `${chartHeight}px` }"><ChartHost :option="option" :label="`${month}各装配人员良品率条形图`" /></div>
        </div>
      </Section>
      <Section title="阶梯档位">
        <MiniTable :columns="tierCols" :rows="tierRows" row-key="name" label="阶梯绩效档位表" />
      </Section>
    </div>

    <ListPage :config="config">
      <template #tools>
        <ElSelect v-model="month" class="month" size="large" aria-label="月份">
          <ElOption v-for="m in MONTH_OPTIONS" :key="m" :value="m" :label="m" />
        </ElSelect>
      </template>
    </ListPage>

    <Section title="师徒绩效">
      <div class="pair">
        <Facts :items="mentorFacts" />
        <MiniTable :columns="pairCols" :rows="pairRows" row-key="master" label="师徒对应表" />
      </div>
    </Section>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--sp-6);
  min-width: 0;
}

.top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--sp-4);
  align-items: start;
}

.cap {
  margin: 0 0 var(--sp-2);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.pair {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.chart {
  width: 100%;
}

.month {
  width: 120px;
}

@media (max-width: 1279px) {
  .top {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
