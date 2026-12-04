<script setup lang="ts">
import { computed, ref } from 'vue'
import { font, palette } from '../../../composables/chartTheme'
import ChartHost from '../../../framework/ChartHost.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import ChartAndTable from '../components/ChartAndTable.vue'
import ChartLegend from '../components/ChartLegend.vue'
import DataTable from '../components/DataTable.vue'
import SegmentFilter from '../components/SegmentFilter.vue'
import { pareto, type Ctx, type ParetoBy } from '../data'
import type { Col, LegendItem } from '../types'

const mes = useMesStore()
const ctx = computed<Ctx>(() => ({ data: mes.data, rules: mes.rules, today: mes.today }))

const by = ref<ParetoBy>('不良品项')
const result = computed(() => pareto(ctx.value, by.value))

const columns = computed<Col[]>(() => [
  { key: 'name', label: by.value },
  { key: 'qty', label: '数量（件）', align: 'right' },
  { key: 'share', label: '占比', align: 'right' },
  { key: 'cum', label: '累计占比', align: 'right' },
  { key: 'mark', label: '重点项', align: 'center' },
])
const rows = computed(() => result.value.items.map((i) => ({ ...i, share: `${i.share.toFixed(1)}%`, cum: `${i.cum.toFixed(1)}%`, mark: i.key ? '是' : '否' })))
const footer = computed(() => ({ name: '合计', qty: result.value.total, share: '100.0%', cum: '', mark: '' }))

/** 累计占比首次达到百分之八十的项为止，由数据算出 */
const keyText = computed(() => {
  const r = result.value
  if (!r.total) return '无数据'
  return `累计占比超过百分之八十的项：${r.keys.map((k) => k.name).join('、')}，合计占不良品总数的 ${r.keyShare?.toFixed(1)}%`
})

const colors = computed(() => palette())
const legend = computed<LegendItem[]>(() => [
  { label: '重点项数量', color: colors.value.action },
  { label: '其余项数量', color: colors.value.actionEdge },
  { label: '累计占比', color: colors.value.ink2, shape: 'line' },
  { label: '百分之八十参考线', color: colors.value.danger, shape: 'dash' },
])
const scopeNotes = computed(() => [`统计范围：全部不良品记录，共 ${result.value.total} 件`, `统计口径：按${by.value}汇总，数量降序`, '单位：件、百分比'])

const option = computed(() => {
  const p = colors.value
  const items = result.value.items
  // 左轴最大值取五的倍数，与右轴百分比刻度对齐，网格线不错位
  const maxQty = Math.max(...items.map((i) => i.qty))
  const top = Math.ceil((maxQty + 1) / 5) * 5
  const many = items.length > 6
  return {
    animation: false,
    textStyle: { fontFamily: font, fontSize: 12 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: many ? 80 : 8, right: 8, top: 40, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category',
      data: items.map((i) => i.name),
      axisLabel: many ? { color: p.ink, fontSize: 12, interval: 0, rotate: 30 } : { color: p.ink, fontSize: 12, interval: 0, width: 76, overflow: 'break', lineHeight: 16 },
      axisTick: { show: false },
      axisLine: { lineStyle: { color: p.line } },
    },
    yAxis: [
      { type: 'value', min: 0, max: top, interval: top / 5, name: '数量（件）', nameTextStyle: { color: p.ink2, fontSize: 12, align: 'left' }, axisLabel: { color: p.ink2, fontSize: 12 }, splitLine: { lineStyle: { color: p.line } } },
      { type: 'value', min: 0, max: 100, interval: 20, name: '累计占比（%）', nameTextStyle: { color: p.ink2, fontSize: 12, align: 'right' }, axisLabel: { color: p.ink2, fontSize: 12, formatter: '{value}%' }, splitLine: { show: false } },
    ],
    series: [
      {
        name: '数量',
        type: 'bar',
        yAxisIndex: 0,
        tooltip: { valueFormatter: (v: number) => `${v} 件` },
        barMaxWidth: 40,
        data: items.map((i) => ({ value: i.qty, itemStyle: { color: i.key ? p.action : p.actionEdge, borderRadius: [4, 4, 0, 0] } })),
        label: { show: true, position: 'top', color: p.ink, fontSize: 12 },
      },
      {
        name: '累计占比',
        type: 'line',
        yAxisIndex: 1,
        tooltip: { valueFormatter: (v: number) => `${v}%` },
        data: items.map((i) => i.cum),
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: { color: p.ink2, width: 2 },
        itemStyle: { color: p.ink2 },
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: p.danger, type: 'dashed', width: 2 },
          label: { show: true, formatter: '80%', position: 'insideEndTop', color: p.danger, fontSize: 12 },
          data: [{ yAxis: 80 }],
        },
      },
    ],
  }
})
</script>

<template>
  <div class="page">
    <div class="filters">
      <SegmentFilter v-model="by" label="统计维度" :options="['不良品项', '工序', '班组']" />
    </div>

    <Section :title="`${by}柏拉图`">
      <p v-if="!result.total" class="none">不良品记录暂无数据</p>
      <template v-else>
        <ChartAndTable :scope="scopeNotes" :ratio="[6, 5]">
          <template #legend><ChartLegend :items="legend" /></template>
          <template #chart><ChartHost :option="option" :label="`${by}柏拉图`" /></template>
          <template #table><DataTable :caption="`${by}不良品数量与累计占比`" :columns="columns" :rows="rows" :footer="footer" /></template>
        </ChartAndTable>
        <p class="focus">{{ keyText }}</p>
      </template>
    </Section>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.filters {
  display: flex;
  align-items: center;
}

.none {
  margin: 0;
  padding: var(--sp-8) 0;
  text-align: center;
  color: var(--ink-2);
}

.focus {
  margin: var(--sp-4) 0 0;
  padding: var(--sp-3) var(--sp-4);
  background: var(--action-tint);
  border: 1px solid var(--action-edge);
  border-radius: var(--r-2);
  font-size: var(--fs-body);
  font-weight: 600;
  color: var(--action-press);
}
</style>
