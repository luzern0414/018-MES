<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import type { Inspection } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import { RESULT_TONE, chainOf, cn, num, rangeText, recheckState, stepText } from '../util'

const route = useRoute()
const mes = useMesStore()

const rec = computed(() => mes.data.inspections.find((i) => i.id === String(route.params.id)))
const wo = computed(() => (rec.value ? mes.rules.workOrder(rec.value.workOrderId) : undefined))
const stepName = computed(() => wo.value?.snapshot?.route.steps.find((s) => s.no === rec.value?.stepNo)?.name ?? '')
const chain = computed(() => (rec.value ? chainOf(mes.data.inspections, rec.value) : []))
const state = computed(() => (rec.value ? recheckState(mes.data.inspections, rec.value) : { ok: false, reason: '' }))
/** 链上最后一条记录决定还能不能继续复检 */
const tail = computed(() => chain.value[chain.value.length - 1])
const tailState = computed(() => (tail.value ? recheckState(mes.data.inspections, tail.value) : { ok: false, reason: '' }))

const facts = computed<Fact[]>(() => {
  const r = rec.value!
  const t = wo.value?.snapshot?.template
  return [
    { label: '检验编号', value: r.id },
    { label: '工单', value: r.workOrderId, to: `/production/orders/${r.workOrderId}` },
    { label: '整机', value: r.machineNo, to: { path: '/quality/trace', query: { q: r.machineNo } } },
    { label: '工序', value: stepText(r.stepNo, stepName.value) },
    { label: '结果', value: r.result, tone: RESULT_TONE[r.result] },
    { label: '检验时间', value: r.at },
    { label: '检验人角色', value: r.byRole },
    { label: '复检关联', value: r.parentId ? `原检验 ${r.parentId}` : '', to: r.parentId ? `/quality/inspections/${r.parentId}` : undefined },
    { label: '检验模板', value: t ? `${t.name} 版本 ${t.version}` : '' },
  ]
})

/* 读数：模板里的每个检验项都列出，没录入的显示未录入，不当作零 */
const items = computed(() => {
  const t = wo.value?.snapshot?.template.items ?? []
  const r = rec.value
  if (!r) return []
  const extra = r.readings.filter((x) => !t.some((i) => i.id === x.itemId)).map((x) => ({ id: x.itemId, name: x.name, unit: x.unit, lower: x.lower, upper: x.upper, required: false }))
  return [...t, ...extra]
})
const readingOf = (insp: Inspection, itemId: string) => insp.readings.find((x) => x.itemId === itemId)

const readingRows = computed(() =>
  items.value.map((it) => {
    const x = readingOf(rec.value!, it.id)
    return { id: it.id, name: it.name, required: it.required ? '必检' : '选检', unit: it.unit, range: rangeText(it.lower, it.upper), value: x ? num(x.value) : '', result: x ? x.result : '未录入' }
  }),
)
const readingCols: MiniCol[] = [
  { key: 'name', label: '检验项' },
  { key: 'required', label: '要求' },
  { key: 'unit', label: '单位' },
  { key: 'range', label: '标准范围' },
  { key: 'value', label: '读数', align: 'right' },
  { key: 'result', label: '结果' },
]

/* 复检链 */
const labelOf = (i: number) => (i === 0 ? '原检验' : `第${cn(i)}次复检`)
const chainRows = computed(() => chain.value.map((c, i) => ({ id: c.id, kind: labelOf(i), result: c.result, at: c.at, byRole: c.byRole, parent: c.parentId ? `原检验 ${c.parentId}` : '' })))
const chainCols: MiniCol[] = [
  { key: 'kind', label: '次序' },
  { key: 'id', label: '检验编号' },
  { key: 'result', label: '结果' },
  { key: 'at', label: '检验时间' },
  { key: 'byRole', label: '检验人角色' },
  { key: 'parent', label: '复检关联' },
]
const compareCols = computed<MiniCol[]>(() => [
  { key: 'name', label: '检验项' },
  { key: 'unit', label: '单位' },
  { key: 'range', label: '标准范围' },
  ...chain.value.map((c, i) => ({ key: c.id, label: `${labelOf(i)} ${c.id}`, align: 'right' as const })),
])
const compareRows = computed(() =>
  items.value.map((it) => {
    const row: Record<string, string> = { id: it.id, name: it.name, unit: it.unit, range: rangeText(it.lower, it.upper) }
    chain.value.forEach((c) => {
      const x = readingOf(c, it.id)
      row[c.id] = x ? `${num(x.value)}（${x.result}）` : '未录入'
    })
    return row
  }),
)
const showChain = computed(() => chain.value.length > 1 || rec.value?.result === '不合格')
const exceptionTo = computed(() => ({ path: '/quality/exceptions/new', query: { kind: '质量', wo: rec.value?.workOrderId ?? '', step: String(rec.value?.stepNo ?? ''), insp: rec.value?.id ?? '' } }))
const relatedEx = computed(() => mes.data.exceptions.filter((e) => e.kind === '质量' && rec.value && e.workOrderId === rec.value.workOrderId))
</script>

<template>
  <DetailLayout v-if="rec" :title="`检验 ${rec.id}`" back-to="/quality/inspections">
    <template #actions>
      <Btn v-if="state.ok" kind="primary" :to="{ path: '/quality/inspections/new', query: { parent: rec.id } }">新增复检</Btn>
      <Btn v-if="rec.result === '不合格'" :to="exceptionTo">登记质量异常</Btn>
    </template>

    <Section title="基本信息"><Facts :items="facts" /></Section>

    <Section title="读数">
      <MiniTable :columns="readingCols" :rows="readingRows" row-key="id" label="读数">
        <template #cell="{ row, col, value }">
          <span v-if="col.key === 'result' && row.result !== '未录入'" class="status-tag" :class="`status-tag--${RESULT_TONE[row.result as string]}`">{{ row.result }}</span>
          <template v-else-if="col.key === 'result'">未录入</template>
          <template v-else>{{ value === '' ? '—' : value }}</template>
        </template>
      </MiniTable>
    </Section>

    <Section v-if="showChain" title="复检链">
      <div class="chain">
        <p v-if="tail.result === '不合格' && !tailState.ok" class="note">{{ tailState.reason }}</p>
        <MiniTable :columns="chainCols" :rows="chainRows" row-key="id" label="复检链" :highlight="(r) => r.id === rec!.id">
          <template #cell="{ row, col, value }">
            <RouterLink v-if="col.key === 'id'" class="link" :to="`/quality/inspections/${row.id}`">{{ row.id }}</RouterLink>
            <span v-else-if="col.key === 'result'" class="status-tag" :class="`status-tag--${RESULT_TONE[row.result as string]}`">{{ row.result }}</span>
            <template v-else>{{ value === '' ? '—' : value }}</template>
          </template>
        </MiniTable>
        <MiniTable v-if="chain.length > 1" :columns="compareCols" :rows="compareRows" row-key="id" label="各次读数对照">
          <template #cell="{ value }">
            <span v-if="String(value).includes('（不合格）')" class="bad">{{ value }}</span>
            <template v-else>{{ value }}</template>
          </template>
        </MiniTable>
      </div>
    </Section>

    <Section v-if="relatedEx.length" title="关联异常">
      <MiniTable
        :columns="[{ key: 'id', label: '异常编号' }, { key: 'description', label: '问题描述' }, { key: 'status', label: '状态' }, { key: 'createdAt', label: '登记时间' }]"
        :rows="relatedEx"
        row-key="id"
        label="关联异常"
      >
        <template #cell="{ row, col, value }">
          <RouterLink v-if="col.key === 'id'" class="link" :to="`/quality/exceptions/${row.id}`">{{ row.id }}</RouterLink>
          <template v-else>{{ value }}</template>
        </template>
      </MiniTable>
    </Section>
  </DetailLayout>
  <DetailLayout v-else title="检验记录" back-to="/quality/inspections">
    <Section title="查询结果"><p class="empty">未找到该检验记录</p></Section>
  </DetailLayout>
</template>

<style scoped>
.chain {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.note {
  margin: 0;
  padding: var(--sp-3) var(--sp-4);
  background: var(--warning-tint);
  border-radius: var(--r-2);
  color: var(--warning-ink);
  font-size: var(--fs-aux);
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}

.bad {
  color: var(--danger-ink);
  font-weight: 600;
}

.empty {
  margin: 0;
  color: var(--ink-2);
}
</style>
