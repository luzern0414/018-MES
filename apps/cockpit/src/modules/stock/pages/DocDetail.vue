<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import type { Column } from '../../../framework/types'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import KeyValues, { type KeyValue } from '../components/KeyValues.vue'
import MiniTable from '../components/MiniTable.vue'
import { DOC_TONE, INBOUND_DOCS, outboundDocs, type DocLine } from '../data'

/* 入库单与出库单共用的详情：基本信息与明细行，路径决定方向 */
const route = useRoute()
const mes = useMesStore()

const inbound = computed(() => route.path.startsWith('/stock/inbound'))
const id = computed(() => String(route.params.id))
const listPath = computed(() => (inbound.value ? '/stock/inbound' : '/stock/outbound'))
const doc = computed(() => (inbound.value ? INBOUND_DOCS : outboundDocs(mes.data.issues, mes.data.materials)).find((d) => d.id === id.value))
const word = computed(() => (inbound.value ? '入库' : '出库'))

const info = computed<KeyValue[]>(() => {
  const d = doc.value
  if (!d) return []
  const list: KeyValue[] = [
    { label: `${word.value}单号`, text: d.id },
    { label: '单据状态', text: d.status, tone: DOC_TONE[d.status] },
    { label: `${word.value}类型`, text: d.type },
    { label: `${word.value}时间`, text: d.at },
    { label: inbound.value ? '供应商或来源' : '领用方或去向', text: d.party },
  ]
  if (d.workOrderId) list.push({ label: '关联工单', text: d.workOrderId, to: `/production/orders/${d.workOrderId}` })
  if (d.machineNo) list.push({ label: '整机编号', text: d.machineNo })
  if (d.orderId) list.push({ label: '委外订单', text: d.orderId, to: `/outsource/orders/${d.orderId}` })
  if (d.issueId) list.push({ label: '领料记录', text: d.issueId })
  list.push(
    { label: '创建日期', text: d.createdOn },
    { label: '创建人', text: d.creator },
    { label: '审核日期', text: d.reviewedOn || '—' },
    { label: '审核人', text: d.reviewer || '—' },
  )
  return list
})

type Line = DocLine & { code: string }
const lines = computed<Line[]>(() => (doc.value?.lines ?? []).map((l, i) => ({ ...l, code: `${doc.value!.id}-${i}` })))
const columns: Column<Line>[] = [
  { key: 'name', label: '物料', width: 200 },
  { key: 'qty', label: '数量', kind: 'num', width: 96 },
  { key: 'unit', label: '单位', width: 96 },
]
</script>

<template>
  <DetailLayout v-if="doc" :title="`${word}单 ${doc.id}`" :back-to="listPath">
    <Section title="基本信息"><KeyValues :items="info" /></Section>
    <Section :title="`${word}明细`"><MiniTable :label="`${word}明细`" :columns="columns" :rows="lines" row-key="code" /></Section>
  </DetailLayout>
  <DetailLayout v-else :title="`${word}单`" :back-to="listPath">
    <p class="doc__missing">没有找到{{ word }}单 {{ id }}</p>
  </DetailLayout>
</template>

<style scoped>
.doc__missing {
  display: grid;
  place-items: center;
  min-height: 240px;
  color: var(--ink-2);
}
</style>
