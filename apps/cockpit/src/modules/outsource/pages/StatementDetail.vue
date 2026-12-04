<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import type { Column, Tone } from '../../../framework/types'
import KeyValues, { type KeyValue } from '../../stock/components/KeyValues.vue'
import MiniTable from '../../stock/components/MiniTable.vue'
import { percent, statementViews, yuan } from '../data'

/* 委外对账单详情：基本信息与对账明细，每行是当月收到合格件的一张订单 */
const route = useRoute()
const id = computed(() => String(route.params.id))
const statement = computed(() => statementViews().find((s) => s.id === id.value))
const TONE: Record<string, Tone> = { 待对账: 'maint', 已对账: 'info', 已结算: 'run' }

const info = computed<KeyValue[]>(() => {
  const s = statement.value
  if (!s) return []
  return [
    { label: '对账单号', text: s.id },
    { label: '状态', text: s.status, tone: TONE[s.status] },
    { label: '供应商', text: s.supplier },
    { label: '月份', text: s.month },
    { label: '对账日期', text: s.confirmedOn || '—' },
    { label: '应付金额', text: yuan(s.payable) },
    { label: '已结算金额', text: yuan(s.settled) },
    { label: '未结算金额', text: yuan(s.payable - s.settled) },
    { label: '结算进度', text: s.payable ? percent(s.settled / s.payable) : '无数据' },
  ]
})

const lines = computed(() => (statement.value?.lines ?? []).map((l) => ({ ...l, code: `${statement.value!.id}-${l.orderId}` })))
type Row = (typeof lines.value)[number]
const columns: Column<Row>[] = [
  { key: 'orderId', label: '订单号', kind: 'link', width: 104, to: (r) => `/outsource/orders/${r.orderId}` },
  { key: 'name', label: '物料', width: 96 },
  { key: 'receivedOn', label: '收货日期', width: 120 },
  { key: 'qty', label: '合格数量', kind: 'num', width: 104, format: (r) => `${r.qty} ${r.unit}` },
  { key: 'price', label: '单价', kind: 'num', width: 136, format: (r) => yuan(r.price) },
  { key: 'amount', label: '应付金额', kind: 'num', width: 136, format: (r) => yuan(r.amount) },
  { key: 'settled', label: '已结算金额', kind: 'num', width: 136, format: (r) => yuan(r.settled) },
  { key: 'settledOn', label: '结算日期', width: 120 },
]
</script>

<template>
  <DetailLayout v-if="statement" :title="`对账单 ${statement.id}`" back-to="/outsource/statements">
    <Section title="基本信息"><KeyValues :items="info" /></Section>
    <Section title="对账明细"><MiniTable label="对账明细" :columns="columns" :rows="lines" row-key="code" empty="对账单暂无明细" /></Section>
  </DetailLayout>
  <DetailLayout v-else title="对账单" back-to="/outsource/statements">
    <p class="st__missing">没有找到对账单 {{ id }}</p>
  </DetailLayout>
</template>

<style scoped>
.st__missing {
  display: grid;
  place-items: center;
  min-height: 240px;
  color: var(--ink-2);
}
</style>
