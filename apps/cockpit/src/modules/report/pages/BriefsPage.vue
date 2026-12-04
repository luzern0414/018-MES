<script setup lang="ts">
import { computed } from 'vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import DataTable from '../components/DataTable.vue'
import MetricRow from '../components/MetricRow.vue'
import { briefMetrics, monthByTeam, orderProgressRows, type Ctx } from '../data'
import type { Col } from '../types'

const mes = useMesStore()
const ctx = computed<Ctx>(() => ({ data: mes.data, rules: mes.rules, today: mes.today }))

const metrics = computed(() => briefMetrics(ctx.value))
const orders = computed(() => orderProgressRows(ctx.value))
const month = computed(() => monthByTeam(ctx.value))
const monthLabel = computed(() => `${month.value.month.slice(0, 4)} 年 ${Number(month.value.month.slice(5, 7))} 月`)

const orderCols: Col[] = [
  { key: 'id', label: '工单编号' },
  { key: 'machineNo', label: '整机编号' },
  { key: 'status', label: '状态' },
  { key: 'text', label: '完成工序数' },
  { key: 'current', label: '当前工序' },
]
const monthCols: Col[] = [
  { key: 'team', label: '班组' },
  { key: 'times', label: '报工次数', align: 'right' },
  { key: 'qty', label: '完成数', align: 'right' },
  { key: 'steps', label: '完成工序数', align: 'right' },
]
const tones: Record<string, string> = { 草稿: 'idle', 待开工: 'info', 进行中: 'run', 待检验: 'maint', 已完成: 'run' }
</script>

<template>
  <div class="page">
    <MetricRow :items="metrics" label="生产指标" />

    <div class="pair">
      <Section title="工单进度表">
        <DataTable caption="工单进度表" :columns="orderCols" :rows="orders">
          <template #cell-id="{ row }">
            <RouterLink class="link" :to="`/production/orders/${row.id}`">{{ row.id }}</RouterLink>
          </template>
          <template #cell-status="{ row }">
            <span class="status-tag" :class="`status-tag--${tones[row.status] ?? 'idle'}`">{{ row.status }}</span>
          </template>
          <template #cell-text="{ row }">
            <span class="prog">
              <i v-if="row.ratio !== null"><b :style="{ width: `${Math.round(row.ratio * 100)}%` }" /></i>
              {{ row.text }}
            </span>
          </template>
        </DataTable>
        <ul class="scope">
          <li>统计范围：全部工单</li>
          <li>单位：道</li>
        </ul>
      </Section>

      <Section title="本月报工汇总">
        <DataTable caption="本月报工汇总" :columns="monthCols" :rows="month.rows" :footer="month.total" />
        <ul class="scope">
          <li>统计范围：{{ monthLabel }}报工记录，按工序所在工位的班组</li>
          <li>单位：次、件、道</li>
        </ul>
      </Section>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sp-4);
  align-items: start;
}

@media (min-width: 1360px) {
  .pair {
    grid-template-columns: minmax(0, 8fr) minmax(0, 5fr);
  }
}

.scope {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-1) var(--sp-4);
  list-style: none;
  margin: var(--sp-3) 0 0;
  padding: 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}

.prog {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
}

.prog i {
  width: 96px;
  height: 6px;
  border-radius: 3px;
  background: var(--zone);
  overflow: hidden;
}

.prog b {
  display: block;
  height: 100%;
  background: var(--action);
}
</style>
