<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import StatBlock from '../components/StatBlock.vue'
import { yuan } from '../data'
import { CONTRACT_TONE, WO_TONE, useSalesModel } from '../model'

const route = useRoute()
const { customers, contracts } = useSalesModel()

const row = computed(() => customers.value.find((c) => c.id === String(route.params.id)))
const mine = computed<Array<Record<string, any>>>(() => contracts.value.filter((c) => c.customerId === String(route.params.id)))

const info = computed<Fact[]>(() => {
  const r = row.value
  return r
    ? [
        { label: '客户', value: r.name },
        { label: '地区', value: r.region },
        { label: '客户联系人角色', value: r.contactRole },
        { label: '负责销售', value: r.seller },
      ]
    : []
})

const cols: MiniCol[] = [
  { key: 'no', label: '合同编号', width: 150 },
  { key: 'amount', label: '合同金额（元）', width: 150, align: 'right' },
  { key: 'signDate', label: '签订日期', width: 120 },
  { key: 'deliveryDate', label: '交货日期', width: 120 },
  { key: 'machineNo', label: '整机编号', width: 150 },
  { key: 'prodStatus', label: '生产状态', width: 100, align: 'center' },
  { key: 'status', label: '合同状态', width: 100, align: 'center' },
]
</script>

<template>
  <DetailLayout :title="row ? row.name : '客户不存在'" back-to="/sales/customers">
    <template v-if="row">
      <Section title="客户信息"><Facts :items="info" /></Section>
      <Section title="合同汇总">
        <div class="stats">
          <StatBlock :value="row.count" label="合同数" unit="份" />
          <StatBlock :value="yuan(row.total)" label="累计合同金额" unit="元" />
          <StatBlock :value="row.active" label="在执行合同数" unit="份" />
        </div>
      </Section>
      <Section title="合同列表">
        <MiniTable :columns="cols" :rows="mine" row-key="no" label="客户合同" empty="该客户暂无合同">
          <template #cell="{ row: r, col }">
            <RouterLink v-if="col.key === 'no'" class="link" :to="`/sales/contracts/${r.no}`">{{ r.no }}</RouterLink>
            <template v-else-if="col.key === 'amount'">{{ yuan(r.amount) }}</template>
            <span v-else-if="col.key === 'prodStatus'" class="status-tag" :class="`status-tag--${WO_TONE[r.prodStatus as keyof typeof WO_TONE] ?? 'idle'}`">{{ r.prodStatus }}</span>
            <span v-else-if="col.key === 'status'" class="status-tag" :class="`status-tag--${CONTRACT_TONE[r.status as keyof typeof CONTRACT_TONE]}`">{{ r.status }}</span>
            <template v-else>{{ r[col.key] }}</template>
          </template>
        </MiniTable>
      </Section>
    </template>
    <Section v-else title="客户信息"><p class="none">没有找到该客户</p></Section>
  </DetailLayout>
</template>

<style scoped>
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
