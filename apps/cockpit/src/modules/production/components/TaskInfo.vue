<script setup lang="ts">
import { computed } from 'vue'
import { STATION_SHORT } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import { OP_TONE, opTitle, qtyText } from '../data'
import KeyValues, { type KeyValue } from './KeyValues.vue'

/* 任务信息：暂停与报工页顶部显示所选工序的关键字段 */
const props = defineProps<{ opId: string }>()
const mes = useMesStore()

const items = computed<KeyValue[]>(() => {
  const R = mes.rules
  const o = mes.data.operations.find((x) => x.id === props.opId)
  if (!o) return []
  const w = R.workOrder(o.workOrderId)
  const st = R.station(o.workstationId)
  return [
    { label: '任务编号', text: o.id },
    { label: '工单', text: o.workOrderId, to: `/production/orders/${o.workOrderId}` },
    { label: '整机编号', text: w?.machineNo ?? '—' },
    { label: '工序', text: opTitle(o) },
    { label: '工位', text: st ? (STATION_SHORT[st.id] ?? st.name) : '—' },
    { label: '班组', text: st ? R.teamName(st.team) : '—' },
    { label: '状态', text: o.status, tone: OP_TONE[o.status] },
    { label: '已报数/计划数', text: qtyText(o) },
    { label: '开工时间', text: o.startedAt || '—' },
  ]
})
</script>

<template>
  <KeyValues :items="items" />
</template>
