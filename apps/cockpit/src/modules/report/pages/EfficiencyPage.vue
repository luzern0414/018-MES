<script setup lang="ts">
import { computed } from 'vue'
import { font, palette } from '../../../composables/chartTheme'
import ChartHost from '../../../framework/ChartHost.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import ChartAndTable from '../components/ChartAndTable.vue'
import ChartLegend from '../components/ChartLegend.vue'
import DataTable from '../components/DataTable.vue'
import { efficiency, pctText, type Ctx } from '../data'
import type { Col, LegendItem } from '../types'

const mes = useMesStore()
const ctx = computed<Ctx>(() => ({ data: mes.data, rules: mes.rules, today: mes.today }))
const workers = computed(() => efficiency(ctx.value))

/* 表头写明口径：完成数按班组内人员平均分摊并取整 */
const columns: Col[] = [
  { key: 'label', label: '装配人员' },
  { key: 'team', label: '班组' },
  { key: 'done', label: '完成工序数（道）\n班内平均分摊取整', align: 'right' },
  { key: 'good', label: '良品数（件）', align: 'right' },
  { key: 'bad', label: '不良品数（件）', align: 'right' },
  { key: 'rate', label: '不良率', align: 'right' },
]
const rows = computed(() => workers.value.map((w) => ({ ...w, rate: pctText(w.rate) })))
const total = computed(() => {
  const w = workers.value
  const bad = w.reduce((s, x) => s + x.bad, 0)
  const good = w.reduce((s, x) => s + x.good, 0)
  return { label: '合计', team: '', done: w.reduce((s, x) => s + x.done, 0), good, bad, rate: pctText(good + bad ? Math.round((bad / (good + bad)) * 1000) / 10 : null) }
})
const hasData = computed(() => workers.value.some((w) => w.good + w.bad > 0))

const colors = computed(() => palette())
const legend = computed<LegendItem[]>(() => [
  { label: '良品数', color: colors.value.action },
  { label: '不良品数', color: colors.value.danger },
])
const scopeNotes = [
  '统计范围：全部已完成工序与不良品记录',
  '统计口径：班组取工序所在工位的班组，班组的完成工序数与良品数在班内装配人员间平均分摊并取整，余数按工号先后各加一',
  '不良品数取不良品记录里的报工人员，不良率为不良品数除以良品数与不良品数之和',
  '单位：道、件',
]

const option = computed(() => {
  const p = colors.value
  const list = workers.value
  const surface = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || 'white'
  const num = { show: true, color: p.ink, fontSize: 12, formatter: (a: { value: number }) => (a.value ? String(a.value) : '') }
  return {
    animation: false,
    textStyle: { fontFamily: font, fontSize: 12 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${v} 件` },
    grid: { left: 8, right: 24, top: 16, bottom: 8, containLabel: true },
    xAxis: { type: 'value', minInterval: 1, axisLabel: { color: p.ink2, fontSize: 12, formatter: (v: number) => `${v} 件` }, splitLine: { lineStyle: { color: p.line } } },
    yAxis: { type: 'category', inverse: true, data: list.map((w) => w.label), axisLabel: { color: p.ink, fontSize: 12 }, axisTick: { show: false }, axisLine: { lineStyle: { color: p.line } } },
    series: [
      { name: '良品数', type: 'bar', stack: 'sum', data: list.map((w) => w.good), barMaxWidth: 22, itemStyle: { color: p.action }, label: { ...num, position: 'inside', color: surface } },
      { name: '不良品数', type: 'bar', stack: 'sum', data: list.map((w) => w.bad), barMaxWidth: 22, itemStyle: { color: p.danger, borderRadius: [0, 4, 4, 0] }, label: { ...num, position: 'right' } },
    ],
  }
})
</script>

<template>
  <div class="page">
    <Section title="装配人员良品与不良品">
      <p v-if="!hasData" class="none">报工记录暂无数据</p>
      <ChartAndTable v-else :scope="scopeNotes" :ratio="[4, 7]">
        <template #legend><ChartLegend :items="legend" /></template>
        <template #chart><ChartHost :option="option" label="装配人员良品数与不良品数条形图" /></template>
        <template #table><DataTable caption="装配人员完成工序数与不良率" :columns="columns" :rows="rows" :footer="total" /></template>
      </ChartAndTable>
    </Section>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.none {
  margin: 0;
  padding: var(--sp-8) 0;
  text-align: center;
  color: var(--ink-2);
}
</style>
