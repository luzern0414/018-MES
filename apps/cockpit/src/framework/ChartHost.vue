<script setup lang="ts">
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { AriaComponent, GridComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { LegacyGridContainLabel } from 'echarts/features'
import type { EChartsCoreOption } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

// 图表用 SVG 渲染：图形是页面里的真实节点，和对应的文字数据一起可被读屏与脚本访问
echarts.use([BarChart, LineChart, PieChart, AriaComponent, GridComponent, MarkLineComponent, TooltipComponent, LegacyGridContainLabel, SVGRenderer])

const props = defineProps<{ option: EChartsCoreOption; label: string }>()
const emit = defineEmits<{ (e: 'ready', chart: echarts.ECharts): void; (e: 'pick', params: { dataIndex: number; name: string }): void }>()

const el = ref<HTMLDivElement>()
const chart = shallowRef<echarts.ECharts>()
let ro: ResizeObserver | null = null

onMounted(() => {
  if (!el.value) return
  chart.value = echarts.init(el.value, undefined, { renderer: 'svg' })
  chart.value.setOption(props.option)
  chart.value.on('click', (p) => emit('pick', { dataIndex: p.dataIndex as number, name: String(p.name) }))
  emit('ready', chart.value)
  ro = new ResizeObserver(() => chart.value?.resize())
  ro.observe(el.value)
})

watch(
  () => props.option,
  (opt) => chart.value?.setOption(opt, true),
  { deep: true },
)

onBeforeUnmount(() => {
  ro?.disconnect()
  chart.value?.dispose()
})
</script>

<template>
  <div ref="el" class="chart" role="img" :aria-label="label" />
</template>

<style scoped>
.chart {
  width: 100%;
  height: 100%;
  min-height: 0;
}
</style>
