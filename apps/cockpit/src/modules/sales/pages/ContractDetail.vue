<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import StatBlock from '../components/StatBlock.vue'
import StepBar from '../components/StepBar.vue'
import { yuan } from '../data'
import { CONTRACT_TONE, INVOICE_TONE, WO_TONE, useSalesModel } from '../model'

const route = useRoute()
const { mes, contract, invoicesOf, money, stepsOf } = useSalesModel()

const row = computed(() => contract(String(route.params.id)))
const wo = computed(() => (row.value ? mes.rules.workOrder(row.value.workOrderId) : undefined))
const steps = computed(() => stepsOf(wo.value))
const invoices = computed(() => (row.value ? invoicesOf(row.value.raw) : []))
const sums = computed(() => (row.value ? money(row.value.raw) : { issued: 0, paid: 0, unissued: 0, unpaid: 0 }))

const info = computed<Fact[]>(() => {
  const r = row.value
  if (!r) return []
  return [
    { label: '合同编号', value: r.no },
    { label: '客户', value: r.customer, to: `/sales/customers/${r.customerId}` },
    { label: '合同金额（元）', value: yuan(r.amount) },
    { label: '签订日期', value: r.signDate },
    { label: '交货日期', value: r.deliveryDate },
    { label: '发货日期', value: r.shipDate },
    { label: '合同状态', value: r.status, tone: CONTRACT_TONE[r.status] },
    { label: '负责销售', value: r.seller },
  ]
})

const orderInfo = computed<Fact[]>(() => {
  const w = wo.value
  const r = row.value
  if (!w || !r) return []
  return [
    { label: '关联工单', value: w.id, to: `/production/orders/${w.id}` },
    { label: '整机编号', value: w.machineNo },
    { label: '生产状态', value: w.status, tone: WO_TONE[w.status] },
    { label: '计划开始', value: w.planStart },
    { label: '计划结束', value: w.planEnd },
    { label: '完工时间', value: w.completedAt },
  ]
})

const invCols: MiniCol[] = [
  { key: 'no', label: '发票编号', width: 140 },
  { key: 'kind', label: '款项', width: 100 },
  { key: 'amount', label: '金额（元）', width: 150, align: 'right' },
  { key: 'issuedDate', label: '开票日期', width: 120 },
  { key: 'paidDate', label: '回款日期', width: 120 },
  { key: 'status', label: '状态', width: 100, align: 'center' },
]
const invRows = computed<Array<Record<string, any>>>(() => invoices.value.map((i) => ({ ...i, amountText: yuan(i.amount) })))
</script>

<template>
  <DetailLayout :title="row ? row.no : '合同不存在'" back-to="/sales/contracts">
    <template v-if="row && wo">
      <Section title="合同信息"><Facts :items="info" /></Section>

      <Section title="关联工单进度">
        <div class="stack">
          <div class="head">
            <Facts class="head__facts" :items="orderInfo" />
            <StatBlock :value="`${row.progress.done}/${row.progress.total || 0}`" label="完成工序" unit="道" />
          </div>
          <StepBar :steps="steps" label="工序进度" />
        </div>
      </Section>

      <Section title="开票与回款">
        <div class="stack">
          <div class="stats">
            <StatBlock :value="yuan(row.amount)" label="合同金额" unit="元" />
            <StatBlock :value="yuan(sums.issued)" label="已开票金额" unit="元" />
            <StatBlock :value="yuan(sums.paid)" label="已回款金额" unit="元" />
            <StatBlock :value="yuan(sums.unpaid)" label="待回款金额" unit="元" />
            <StatBlock :value="yuan(sums.unissued)" label="未开票金额" unit="元" />
          </div>
          <MiniTable :columns="invCols" :rows="invRows" row-key="no" label="发票明细" empty="该合同暂无发票">
            <template #cell="{ row: r, col }">
              <span v-if="col.key === 'status'" class="status-tag" :class="`status-tag--${INVOICE_TONE[r.status]}`">{{ r.status }}</span>
              <template v-else-if="col.key === 'amount'">{{ r.amountText }}</template>
              <template v-else>{{ r[col.key] || '—' }}</template>
            </template>
          </MiniTable>
        </div>
      </Section>
    </template>
    <Section v-else title="合同信息"><p class="none">没有找到该合同</p></Section>
  </DetailLayout>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-6);
  flex-wrap: wrap;
}

.head__facts {
  flex: 1;
  min-width: 320px;
}

.stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
}

.none {
  margin: 0;
  color: var(--ink-2);
}
</style>
