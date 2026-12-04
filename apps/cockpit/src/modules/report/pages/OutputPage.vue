<script setup lang="ts">
import { computed, ref } from 'vue'
import { palette, font } from '../../../composables/chartTheme'
import ChartHost from '../../../framework/ChartHost.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import ChartAndTable from '../components/ChartAndTable.vue'
import DataTable from '../components/DataTable.vue'
import SegmentFilter from '../components/SegmentFilter.vue'
import { outputRows, type Ctx, type OutputBy, type OutputScope } from '../data'
import type { Col } from '../types'

const mes = useMesStore()
const ctx = computed<Ctx>(() => ({ data: mes.data, rules: mes.rules, today: mes.today }))

const by = ref<OutputBy>('按班组')
const scope = ref<OutputScope>('全部')
const result = computed(() => outputRows(ctx.value, by.value, scope.value))
const kind = computed(() => (by.value === '按班组' ? '班组' : '工序'))

const columns = computed<Col[]>(() => [
  { key: 'name', label: kind.value },
  { key: 'times', label: '报工次数（次）', align: 'right' },
  { key: 'qty', label: '完成数（件）', align: 'right' },
])
const footer = computed(() => ({ name: '合计', times: result.value.records, qty: result.value.total }))

const monthText = computed(() => `${mes.today.slice(0, 4)} 年 ${Number(mes.today.slice(5, 7))} 月`)
const scopeNotes = computed(() => [
  `统计范围：${scope.value === '全部' ? '全部报工记录' : `${monthText.value}报工记录`}，共 ${result.value.records} 条`,
  `统计口径：按工序所在工位的${by.value === '按班组' ? '班组' : '工序'}汇总`,
  '单位：件',
])

const option = computed(() => {
  const p = palette()
  const names = result.value.rows.map((r) => r.name)
  return {
    animation: false,
    textStyle: { fontFamily: font, fontSize: 12 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${v} 件` },
    grid: { left: 8, right: 56, top: 16, bottom: 8, containLabel: true },
    xAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: p.ink2, fontSize: 12, formatter: (v: number) => `${v} 件` },
      splitLine: { lineStyle: { color: p.line } },
    },
    yAxis: { type: 'category', inverse: true, data: names, axisLabel: { color: p.ink, fontSize: 12 }, axisLine: { lineStyle: { color: p.line } }, axisTick: { show: false } },
    series: [{ name: '完成数', type: 'bar', data: result.value.rows.map((r) => r.qty), barMaxWidth: 24, itemStyle: { color: p.action, borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', color: p.ink, fontSize: 12 } }],
  }
})
const label = computed(() => `${kind.value}完成数条形图`)
</script>

<template>
  <div class="page">
    <div class="filters">
      <SegmentFilter v-model="by" label="统计维度" :options="['按班组', '按工序']" />
      <SegmentFilter v-model="scope" label="统计范围" :options="['全部', '本月']" />
    </div>

    <Section :title="`${kind}完成数`">
      <p v-if="!result.records" class="none">报工记录暂无数据</p>
      <ChartAndTable v-else :scope="scopeNotes">
        <template #chart><ChartHost :option="option" :label="label" /></template>
        <template #table><DataTable :caption="`${kind}完成数`" :columns="columns" :rows="result.rows" :footer="footer" /></template>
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

.filters {
  display: flex;
  align-items: center;
  gap: var(--sp-6);
  flex-wrap: nowrap;
  overflow-x: auto;
}

.none {
  margin: 0;
  padding: var(--sp-8) 0;
  text-align: center;
  color: var(--ink-2);
}
</style>
