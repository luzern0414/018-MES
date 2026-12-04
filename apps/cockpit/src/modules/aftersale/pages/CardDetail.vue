<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import Btn from '../components/Btn.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import StatBlock from '../components/StatBlock.vue'
import { SERVICE_TONE, useAftersaleModel } from '../model'

/* 产品电子名片：整机编号查到出厂、质保、关键件件号、检验结果与售后记录，件号规则见 model.ts */
const route = useRoute()
const { mes, cards, orders, keyPartsOf } = useAftersaleModel()

const machineNo = computed(() => String(route.params.machineNo))
const card = computed(() => cards.value.find((c) => c.machineNo === machineNo.value))
const wo = computed(() => (card.value ? mes.rules.workOrder(card.value.workOrderId) : undefined))
const parts = computed<Array<Record<string, any>>>(() => keyPartsOf(machineNo.value))
const mine = computed<Array<Record<string, any>>>(() => orders.value.filter((o) => o.machineNo === machineNo.value))

const info = computed<Fact[]>(() => {
  const c = card.value
  if (!c) return []
  return [
    { label: '整机编号', value: c.machineNo },
    { label: '产品名称', value: c.product },
    { label: '型号代码', value: c.model },
    { label: '客户', value: c.customer },
    { label: '出厂日期', value: c.madeDate },
    { label: '交付日期', value: c.shipDate },
    { label: '质保期', value: '二十四个月' },
    { label: '质保到期日', value: c.expire },
    { label: '质保状态', value: c.warranty, tone: c.warranty === '质保期内' ? 'run' : 'idle' },
  ]
})

const partCols: MiniCol[] = [
  { key: 'name', label: '关键件', width: 150 },
  { key: 'partNo', label: '件号', width: 160 },
  { key: 'at', label: '领用时间', width: 170 },
  { key: 'by', label: '领料人', width: 160 },
]

const checks = computed<Array<Record<string, any>>>(() => {
  const w = wo.value
  if (!w) return []
  return mes.data.inspections
    .filter((i) => i.workOrderId === w.id)
    .sort((a, b) => a.stepNo - b.stepNo || a.at.localeCompare(b.at))
    .map((i) => ({
      id: i.id,
      step: `第${i.stepNo}道 ${mes.rules.opsOf(w.id).find((o) => o.stepNo === i.stepNo)?.name ?? ''}`,
      at: i.at,
      result: i.result,
      readings: i.readings.map((r) => `${r.name} ${r.value} ${r.unit}`).join('，'),
    }))
})
const checkCols: MiniCol[] = [
  { key: 'step', label: '检验工序', width: 230 },
  { key: 'at', label: '检验时间', width: 170 },
  { key: 'result', label: '结果', width: 90, align: 'center' },
  { key: 'readings', label: '读数' },
]
const passed = computed(() => checks.value.filter((c) => c.result === '合格').length)

const orderCols: MiniCol[] = [
  { key: 'no', label: '售后单号', width: 150 },
  { key: 'problem', label: '问题描述' },
  { key: 'reportedAt', label: '报修时间', width: 170 },
  { key: 'status', label: '状态', width: 100, align: 'center' },
]
</script>

<template>
  <DetailLayout :title="card ? card.machineNo : '名片不存在'" back-to="/aftersale/cards">
    <template #actions>
      <Btn v-if="card" kind="primary" :to="{ path: '/aftersale/orders', query: { q: card.machineNo } }">报修</Btn>
    </template>
    <template v-if="card">
      <Section title="产品信息"><Facts :items="info" /></Section>

      <Section title="关键件件号">
        <MiniTable :columns="partCols" :rows="parts" row-key="key" label="关键件件号清单" empty="该整机暂无关键件领料记录" />
      </Section>

      <Section title="检验结果">
        <div class="stack">
          <div class="stats">
            <StatBlock :value="card.inspection" label="整机检验状态" />
            <StatBlock :value="checks.length" label="检验记录" unit="次" />
            <StatBlock :value="passed" label="合格" unit="次" />
          </div>
          <MiniTable :columns="checkCols" :rows="checks" row-key="id" label="检验结果摘要" empty="该整机暂无检验记录">
            <template #cell="{ row, col }">
              <span v-if="col.key === 'result'" class="status-tag" :class="row.result === '合格' ? 'status-tag--run' : 'status-tag--fault'">{{ row.result }}</span>
              <template v-else>{{ row[col.key] }}</template>
            </template>
          </MiniTable>
        </div>
      </Section>

      <Section title="售后记录">
        <MiniTable :columns="orderCols" :rows="mine" row-key="no" label="整机售后记录" empty="该整机暂无售后记录">
          <template #cell="{ row, col }">
            <RouterLink v-if="col.key === 'no'" class="link" :to="`/aftersale/orders/${row.no}`">{{ row.no }}</RouterLink>
            <span v-else-if="col.key === 'status'" class="status-tag" :class="`status-tag--${SERVICE_TONE[row.status as keyof typeof SERVICE_TONE]}`">{{ row.status }}</span>
            <template v-else>{{ row[col.key] }}</template>
          </template>
        </MiniTable>
      </Section>
    </template>
    <Section v-else title="产品信息"><p class="none">没有找到该整机的名片</p></Section>
  </DetailLayout>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}

.none {
  margin: 0;
  color: var(--ink-2);
}
</style>
