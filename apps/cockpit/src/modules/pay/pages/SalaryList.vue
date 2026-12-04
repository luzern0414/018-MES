<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { computed, ref } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import Section from '../../../framework/Section.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { personLabel } from '../../../data/people'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import { ASSEMBLERS, DAY_WAGE, PIECE_PRICE, yuan } from '../data'
import { MONTH_OPTIONS, usePayModel } from '../model'

const { mes, currentMonth, statsOf, orphans } = usePayModel()
const picked = ref('')
const month = computed({ get: () => picked.value || currentMonth.value, set: (v: string) => (picked.value = v) })

/* 每位装配人员一行：计件、计时、绩效与合计都来自报工归属、出勤与不良品记录 */
const rows = computed(() => {
  const stats = statsOf(month.value)
  return ASSEMBLERS.map((p) => {
    const s = stats.get(p.code)!
    return {
      code: p.code,
      person: personLabel(p.code),
      team: p.team,
      month: month.value,
      qty: s.qty,
      pieceWage: s.pieceWage,
      days: s.days,
      timeWage: s.timeWage,
      bonus: s.bonus,
      total: s.total,
    }
  })
})
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'person', label: '装配人员', kind: 'link', sortable: true, width: 120, to: (r) => ({ path: `/pay/salary/${r.code}`, query: { month: r.month } }) },
  { key: 'team', label: '班组', sortable: true, width: 90 },
  { key: 'month', label: '月份', width: 64 },
  { key: 'qty', label: '计件产量（件）', kind: 'num', sortable: true, width: 130 },
  { key: 'pieceWage', label: '计件工资（元）', kind: 'num', sortable: true, width: 130, format: (r) => yuan(r.pieceWage) },
  { key: 'days', label: '出勤天数', kind: 'num', sortable: true, width: 90 },
  { key: 'timeWage', label: '计时工资（元）', kind: 'num', sortable: true, width: 130, format: (r) => yuan(r.timeWage) },
  { key: 'bonus', label: '绩效（元）', kind: 'num', sortable: true, width: 100, format: (r) => yuan(r.bonus) },
  { key: 'total', label: '合计（元）', kind: 'num', sortable: true, width: 110, format: (r) => yuan(r.total) },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'pay-salary',
  title: `工资对账单${month.value}`,
  rows: rows.value,
  rowKey: 'code',
  columns,
  searchKeys: ['code', 'person', 'team'],
  searchPlaceholder: '搜工号或班组',
  filters: [{ key: 'team', label: '班组', options: [...new Set(ASSEMBLERS.map((p) => p.team))] }],
  rowActions: [{ label: '查看明细', to: (r) => ({ path: `/pay/salary/${r.code}`, query: { month: r.month } }) }],
}))

const priceCols: MiniCol[] = [
  { key: 'step', label: '工序', width: 260 },
  { key: 'team', label: '班组', width: 120 },
  { key: 'price', label: '计件单价（元每件）', width: 180, align: 'right' },
]
const priceRows = computed<Array<Record<string, any>>>(() => {
  const steps = mes.data.routes[0].steps
  return steps.map((s) => {
    const op = mes.data.operations.find((o) => o.stepNo === s.no && o.workstationId)
    const ws = mes.rules.station(op?.workstationId)
    return { no: String(s.no), step: `第${s.no}道 ${s.name}`, team: ws ? mes.rules.teamName(ws.team) : '—', price: yuan(PIECE_PRICE[s.no] ?? 0) }
  })
})
const wageCols: MiniCol[] = [
  { key: 'person', label: '装配人员', width: 160 },
  { key: 'wage', label: '日薪（元每天）', width: 160, align: 'right' },
]
const wageRows = ASSEMBLERS.map((p) => ({ code: p.code, person: personLabel(p.code), wage: yuan(DAY_WAGE[p.code] ?? 0) }))
</script>

<template>
  <div class="page">
    <ListPage :config="config">
      <template #tools>
        <ElSelect v-model="month" class="month" size="large" aria-label="月份">
          <ElOption v-for="m in MONTH_OPTIONS" :key="m" :value="m" :label="m" />
        </ElSelect>
        <span v-if="orphans.length" class="orphan">未归属报工 {{ orphans.length }} 条</span>
      </template>
    </ListPage>

    <div class="rules">
      <Section title="工序计件单价">
        <MiniTable :columns="priceCols" :rows="priceRows" row-key="no" label="工序计件单价" />
      </Section>
      <Section title="日薪标准">
        <MiniTable :columns="wageCols" :rows="wageRows" row-key="code" label="日薪标准" />
      </Section>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--sp-6);
  min-width: 0;
}

.month {
  width: 120px;
}

.orphan {
  margin-left: var(--sp-2);
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.rules {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: var(--sp-4);
  align-items: start;
}

@media (max-width: 1279px) {
  .rules {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
