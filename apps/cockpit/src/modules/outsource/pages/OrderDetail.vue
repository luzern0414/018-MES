<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import type { Column, Tone } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import KeyValues, { type KeyValue } from '../../stock/components/KeyValues.vue'
import MiniTable from '../../stock/components/MiniTable.vue'
import { CASTINGS, orderViews, percent, statementViews, yuan, type RecvRec, type SendRec } from '../data'

/* 委外订单详情：基本信息、逾期提醒、发退料明细、收退货明细与结算进度 */
const route = useRoute()
const mes = useMesStore()

const id = computed(() => String(route.params.id))
const order = computed(() => orderViews(mes.today).find((o) => o.id === id.value))
const STATUS_TONE: Record<string, Tone> = { 待发料: 'maint', 加工中: 'info', 已收货: 'run', 逾期: 'fault' }

const info = computed<KeyValue[]>(() => {
  const o = order.value
  if (!o) return []
  return [
    { label: '订单号', text: o.id },
    { label: '状态', text: o.status, tone: STATUS_TONE[o.status] },
    { label: '供应商', text: o.supplier },
    { label: '物料', text: o.name },
    { label: '订购数量', text: `${o.qty} ${o.unit}` },
    { label: '关联工单', text: o.workOrderId, to: `/production/orders/${o.workOrderId}` },
    { label: '下单日期', text: o.orderedOn },
    { label: '约定交期', text: o.due },
    { label: '单价', text: yuan(o.price) },
    { label: '订单金额', text: yuan(o.amount) },
    { label: '收货进度', text: `${o.good}/${o.qty} ${o.unit}` },
    { label: '良品率', text: o.rate === null ? '无数据' : percent(o.rate) },
  ]
})

/* 逾期提醒：逾期天数、发料与收货情况，以及对工单开工的影响 */
const alarm = computed<KeyValue[]>(() => {
  const o = order.value
  if (!o || o.status !== '逾期') return []
  const w = mes.rules.workOrder(o.workOrderId)
  const d = w ? mes.rules.delay(w, mes.today) : null
  return [
    { label: '提醒', text: `逾期 ${o.overdueDays} 天`, tone: 'fault' },
    { label: '约定交期', text: o.due },
    { label: '发料情况', text: o.sent > 0 ? `已发料 ${o.sent} ${o.unit}` : '未发料' },
    { label: '收货情况', text: `已收合格 ${o.good} ${o.unit}` },
    { label: '关联工单', text: w ? `${w.id} ${d ? `${d.kind} ${d.days} 天` : w.status}` : o.workOrderId, to: `/production/orders/${o.workOrderId}` },
  ]
})

type SendRow = SendRec & { kind: string; item: string; date: string }
const sendRows = computed<SendRow[]>(() => (order.value?.sends ?? []).map((s) => ({ ...s, kind: '发料', item: CASTINGS[order.value!.materialId].blank, date: s.at })))
const sendColumns: Column<SendRow>[] = [
  { key: 'id', label: '发料单号', width: 112 },
  { key: 'date', label: '发料时间', width: 160 },
  { key: 'kind', label: '类型', kind: 'tag', width: 88, tones: { 发料: 'info' } },
  { key: 'item', label: '物料', width: 120 },
  { key: 'qty', label: '数量', kind: 'num', width: 88, format: (r) => `${r.qty} ${order.value?.unit ?? ''}` },
  { key: 'by', label: '经办人', width: 128 },
]

type RecvRow = RecvRec & { received: number | null; goodQty: number | null }
const recvRows = computed<RecvRow[]>(() => (order.value?.receipts ?? []).map((r) => ({ ...r, received: r.kind === '收货' ? r.qty : null, goodQty: r.kind === '收货' ? r.good : null })))
const qty = (v: number | null) => (v === null ? '—' : `${v} ${order.value?.unit ?? ''}`)
const recvColumns: Column<RecvRow>[] = [
  { key: 'id', label: '单号', width: 104 },
  { key: 'at', label: '时间', width: 160 },
  { key: 'kind', label: '类型', kind: 'tag', width: 88, tones: { 收货: 'run', 退货: 'maint' } },
  { key: 'received', label: '收货数量', kind: 'num', width: 104, format: (r) => qty(r.received) },
  { key: 'goodQty', label: '合格数量', kind: 'num', width: 104, format: (r) => qty(r.goodQty) },
  { key: 'bad', label: '不良数量', kind: 'num', width: 104, format: (r) => qty(r.bad) },
  { key: 'note', label: '备注', width: 200 },
  { key: 'by', label: '经办人', width: 128 },
]

/* 结算进度：订单进入的对账单与已结算金额 */
const lines = computed(() =>
  statementViews().flatMap((s) => s.lines.filter((l) => l.orderId === id.value).map((l) => ({ code: `${s.id}-${l.orderId}`, statementId: s.id, month: s.month, status: s.status, amount: l.amount, settled: l.settled, settledOn: l.settledOn }))),
)
type LineRow = (typeof lines.value)[number]
const lineColumns: Column<LineRow>[] = [
  { key: 'statementId', label: '对账单号', kind: 'link', width: 136, to: (r) => `/outsource/statements/${r.statementId}` },
  { key: 'month', label: '月份', width: 104 },
  { key: 'status', label: '对账状态', kind: 'tag', width: 104, tones: { 待对账: 'maint', 已对账: 'info', 已结算: 'run' } },
  { key: 'amount', label: '应付金额', kind: 'num', width: 144, format: (r) => yuan(r.amount) },
  { key: 'settled', label: '已结算金额', kind: 'num', width: 144, format: (r) => yuan(r.settled) },
  { key: 'settledOn', label: '结算日期', width: 120 },
]
const settleInfo = computed<KeyValue[]>(() => {
  const o = order.value
  if (!o) return []
  return [
    { label: '订单金额', text: yuan(o.amount) },
    { label: '已结算金额', text: yuan(o.settled) },
    { label: '结算进度', text: percent(o.settleProgress) },
  ]
})
</script>

<template>
  <DetailLayout v-if="order" :title="`委外订单 ${order.id}`" back-to="/outsource/orders">
    <Section title="基本信息"><KeyValues :items="info" /></Section>
    <Section v-if="alarm.length" title="逾期提醒"><KeyValues :items="alarm" /></Section>
    <Section title="发退料明细"><MiniTable label="发退料明细" :columns="sendColumns" :rows="sendRows" row-key="id" empty="尚未发料" /></Section>
    <Section title="收退货明细"><MiniTable label="收退货明细" :columns="recvColumns" :rows="recvRows" row-key="id" empty="尚未收货" /></Section>
    <Section title="结算进度">
      <KeyValues :items="settleInfo" />
      <MiniTable class="ord__lines" label="结算明细" :columns="lineColumns" :rows="lines" row-key="code" empty="尚未生成对账单" />
    </Section>
  </DetailLayout>
  <DetailLayout v-else title="委外订单" back-to="/outsource/orders">
    <p class="ord__missing">没有找到委外订单 {{ id }}</p>
  </DetailLayout>
</template>

<style scoped>
.ord__lines {
  margin-top: var(--sp-4);
}

.ord__missing {
  display: grid;
  place-items: center;
  min-height: 240px;
  color: var(--ink-2);
}
</style>
