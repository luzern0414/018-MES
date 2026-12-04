<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Section from '../../../framework/Section.vue'
import { STATION_SHORT } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import MiniTable, { type MiniCol } from '../components/MiniTable.vue'
import TimeLine, { type TimeItem } from '../components/TimeLine.vue'
import { EX_TONE, KIND_TONE, OP_TONE, RESULT_TONE, STATE_TONE, WO_TONE, chainOf, cn, stepText } from '../util'

const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const qs = (v: unknown) => (Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : '')
const input = ref(qs(route.query.q))
const query = ref(qs(route.query.q).trim())
watch(
  () => route.query.q,
  (v) => {
    input.value = qs(v)
    query.value = qs(v).trim()
  },
)
function run(text = input.value) {
  const v = text.trim()
  input.value = v
  query.value = v
  void router.replace({ path: '/quality/trace', query: v ? { q: v } : {} })
}

/* 整机编号或工单号都能查到同一台整机；没有匹配就是没有记录，不生成假履历 */
const found = computed(() => {
  const v = query.value.toUpperCase()
  return v ? mes.data.workOrders.find((w) => w.machineNo.toUpperCase() === v || w.id === v) : undefined
})
const w = computed(() => found.value)
const product = computed(() => mes.data.products.find((p) => p.id === w.value?.productId))
const state = computed(() => (w.value ? mes.rules.inspectionState(w.value) : null))

const facts = computed<Fact[]>(() => {
  const x = w.value!
  const prog = mes.rules.progress(x)
  const kp = mes.rules.keyParts(x)
  return [
    { label: '整机编号', value: x.machineNo },
    { label: '工单', value: x.id, to: `/production/orders/${x.id}` },
    { label: '产品名称', value: product.value?.name },
    { label: '工单状态', value: x.status, tone: WO_TONE[x.status] },
    { label: '整机检验状态', value: state.value ?? '—', tone: state.value ? STATE_TONE[state.value] : undefined },
    { label: '计划数（台）', value: x.qty },
    { label: '优先级', value: x.priority },
    { label: '计划日期', value: `${x.planStart} 至 ${x.planEnd}` },
    { label: '完成工序', value: prog.total ? `${prog.done} / ${prog.total} 道` : '未下达' },
    { label: '关键件登记', value: `${kp.registered} / ${kp.total} 种` },
    { label: '固定资料', value: x.snapshot ? `路线版本 ${x.snapshot.routeVersion}，检验模板版本 ${x.snapshot.templateVersion}` : '' },
  ]
})

/* 关键件：床身等按单件登记，件号是物料编号、年份和流水；管路组按批次；是否已登记由领料记录决定 */
const partRows = computed(() => {
  const x = w.value
  if (!x) return []
  const list = [...mes.data.materials.filter((m) => m.keyPart), ...mes.data.materials.filter((m) => !m.keyPart && m.name.includes('管路'))]
  return list.map((m) => {
    const rec = m.keyPart ? mes.data.issues.find((i) => i.machineNo === x.machineNo && i.materialId === m.id) : mes.data.issues.find((i) => i.workOrderId === x.id && i.materialId === m.id)
    return {
      id: m.id,
      name: m.name,
      unit: m.keyPart ? '单件' : '批次',
      partNo: m.keyPart && rec ? `${m.id}-${rec.at.slice(0, 4)}-${x.machineNo.slice(-4)}` : '',
      state: rec ? '已登记' : '未登记',
      issueId: rec?.id ?? '',
      at: rec?.at ?? '',
      by: rec?.by ?? '',
    }
  })
})
const partCols: MiniCol[] = [
  { key: 'id', label: '物料编号' },
  { key: 'name', label: '名称' },
  { key: 'unit', label: '追溯单位' },
  { key: 'partNo', label: '件号' },
  { key: 'state', label: '登记状态' },
  { key: 'issueId', label: '领料记录' },
  { key: 'at', label: '领料时间' },
  { key: 'by', label: '领料人' },
]

const opRows = computed(() => {
  const x = w.value
  if (!x) return []
  return mes.rules.opsOf(x.id).map((o) => {
    const reps = mes.data.reports.filter((r) => r.operationId === o.id).sort((a, b) => (a.at < b.at ? 1 : -1))
    return {
      id: o.id,
      step: stepText(o.stepNo, o.name),
      station: STATION_SHORT[o.workstationId ?? ''] ?? '',
      status: o.status,
      startedAt: o.startedAt,
      qty: `${o.reportedQty} / ${o.plannedQty}`,
      doneAt: reps[0]?.at ?? '',
      byRole: reps[0]?.byRole ?? '',
    }
  })
})
const opCols: MiniCol[] = [
  { key: 'step', label: '工序' },
  { key: 'station', label: '工位' },
  { key: 'status', label: '状态' },
  { key: 'startedAt', label: '开工时间' },
  { key: 'qty', label: '报工数量（台）', align: 'right' },
  { key: 'doneAt', label: '最近报工' },
  { key: 'byRole', label: '报工角色' },
]

const inspRows = computed(() => {
  const x = w.value
  if (!x) return []
  const all = mes.data.inspections
  return all
    .filter((i) => i.workOrderId === x.id)
    .sort((a, b) => (a.at < b.at ? -1 : 1))
    .map((i) => {
      const n = chainOf(all, i).findIndex((c) => c.id === i.id)
      return { id: i.id, step: stepText(i.stepNo, x.snapshot?.route.steps.find((s) => s.no === i.stepNo)?.name ?? ''), order: n === 0 ? '原检验' : `第${cn(n)}次复检`, result: i.result, at: i.at, byRole: i.byRole, parent: i.parentId ? `原检验 ${i.parentId}` : '' }
    })
})
const inspCols: MiniCol[] = [
  { key: 'id', label: '检验编号' },
  { key: 'step', label: '工序' },
  { key: 'order', label: '次序' },
  { key: 'result', label: '结果' },
  { key: 'at', label: '检验时间' },
  { key: 'byRole', label: '检验人角色' },
  { key: 'parent', label: '复检关联' },
]

const exRows = computed(() =>
  w.value
    ? mes.data.exceptions
        .filter((e) => e.workOrderId === w.value!.id)
        .map((e) => ({ id: e.id, kind: e.kind, description: e.description, blocking: e.blocking ? '阻断' : '不阻断', status: e.status, createdAt: e.createdAt }))
    : [],
)
const exCols: MiniCol[] = [
  { key: 'id', label: '异常编号' },
  { key: 'kind', label: '类型' },
  { key: 'description', label: '问题描述' },
  { key: 'blocking', label: '阻断标记' },
  { key: 'status', label: '状态' },
  { key: 'createdAt', label: '登记时间' },
]

/* 追溯时间线：只取明确关联到该整机的事件，按时间从早到晚 */
const events = computed<TimeItem[]>(() =>
  w.value
    ? [...mes.rules.timeline(w.value.machineNo)].reverse().map((e) => ({ key: e.id, at: e.at, who: e.actor, title: e.action, tag: e.objectType, tone: 'idle' as const, note: `对象 ${e.objectId}${e.detail ? `，${e.detail}` : ''}` }))
    : [],
)
const machines = computed(() => mes.data.workOrders.map((x) => x.machineNo))
</script>

<template>
  <div class="trace">
    <div class="card finder">
      <form class="finder__form" role="search" @submit.prevent="run()">
        <input v-model="input" class="finder__input" type="search" aria-label="整机编号或工单号" placeholder="输入整机编号或工单号后回车" autocomplete="off" />
        <Btn kind="primary" type="submit">查询</Btn>
      </form>
      <ul class="finder__list" aria-label="全部整机编号">
        <li v-for="m in machines" :key="m">
          <button class="chip" :class="{ 'is-active': found?.machineNo === m }" type="button" @click="run(m)">{{ m }}</button>
        </li>
      </ul>
    </div>

    <template v-if="query && !w">
      <Section title="查询结果"><p class="empty">未找到该整机编号的记录</p></Section>
    </template>

    <template v-if="w">
      <Section title="整机履历"><Facts :items="facts" /></Section>

      <Section title="关键件">
        <MiniTable :columns="partCols" :rows="partRows" row-key="id" label="关键件">
          <template #cell="{ row, col, value }">
            <span v-if="col.key === 'state'" class="status-tag" :class="row.state === '已登记' ? 'status-tag--run' : 'status-tag--idle'">{{ row.state }}</span>
            <template v-else>{{ value === '' ? '—' : value }}</template>
          </template>
        </MiniTable>
      </Section>

      <Section title="工序记录">
        <MiniTable :columns="opCols" :rows="opRows" row-key="id" label="工序记录" empty="该工单尚未下达，没有工序记录">
          <template #cell="{ row, col, value }">
            <span v-if="col.key === 'status'" class="status-tag" :class="`status-tag--${OP_TONE[row.status as keyof typeof OP_TONE]}`">{{ row.status }}</span>
            <template v-else>{{ value === '' ? '—' : value }}</template>
          </template>
        </MiniTable>
      </Section>

      <Section title="检验记录">
        <MiniTable :columns="inspCols" :rows="inspRows" row-key="id" label="检验记录" empty="该整机没有检验记录">
          <template #cell="{ row, col, value }">
            <RouterLink v-if="col.key === 'id'" class="link" :to="`/quality/inspections/${row.id}`">{{ row.id }}</RouterLink>
            <span v-else-if="col.key === 'result'" class="status-tag" :class="`status-tag--${RESULT_TONE[row.result as string]}`">{{ row.result }}</span>
            <template v-else>{{ value === '' ? '—' : value }}</template>
          </template>
        </MiniTable>
      </Section>

      <Section title="异常">
        <MiniTable :columns="exCols" :rows="exRows" row-key="id" label="异常" empty="该整机没有异常记录">
          <template #cell="{ row, col, value }">
            <RouterLink v-if="col.key === 'id'" class="link" :to="`/quality/exceptions/${row.id}`">{{ row.id }}</RouterLink>
            <span v-else-if="col.key === 'kind'" class="status-tag" :class="`status-tag--${KIND_TONE[row.kind as string]}`">{{ row.kind }}</span>
            <span v-else-if="col.key === 'status'" class="status-tag" :class="`status-tag--${EX_TONE[row.status as keyof typeof EX_TONE]}`">{{ row.status }}</span>
            <template v-else>{{ value === '' ? '—' : value }}</template>
          </template>
        </MiniTable>
      </Section>

      <Section title="追溯时间线">
        <TimeLine :items="events" label="追溯时间线" :max-height="520" empty="该整机没有追溯事件" />
      </Section>
    </template>
  </div>
</template>

<style scoped>
.trace {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.finder {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.finder__form {
  display: flex;
  gap: var(--sp-3);
}

.finder__input {
  flex: 1;
  min-width: 0;
  height: 40px;
  padding: 0 var(--sp-3);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
  font-size: var(--fs-body);
}

.finder__input:focus {
  outline: 0;
  border-color: var(--ink-2);
}

.finder__list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.chip {
  height: 36px;
  padding: 0 var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: var(--fs-aux);
  white-space: nowrap;
}

.chip:hover {
  background: var(--zone);
}

.chip.is-active {
  background: var(--action-tint);
  border-color: var(--action);
  color: var(--action-press);
  font-weight: 600;
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}

.empty {
  margin: 0;
  color: var(--ink-2);
}
</style>
