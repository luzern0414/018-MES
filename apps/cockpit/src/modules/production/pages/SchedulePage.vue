<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Section from '../../../framework/Section.vue'
import type { WoStatus, WorkOrder } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import ReasonList from '../components/ReasonList.vue'
import { WO_STATUS_ORDER, WO_TONE, addDays, dayNum, mondayOf, shortDate } from '../data'
import '../production.css'

/*
 * 排产计划：只做规则检查与展示。
 * 时间轴按周，一张工单一条横条；工位占用表是工位乘周，同工位计划日期重叠的待开工与进行中工单标为冲突，
 * 判定与下达时的检查一致（日期区间有交集）。
 */
const mes = useMesStore()
const R = computed(() => mes.rules)

const orders = computed(() => [...mes.data.workOrders].sort((a, b) => a.planStart.localeCompare(b.planStart) || a.id.localeCompare(b.id)))

/* ---------- 周 ---------- */
const first = computed(() => mondayOf(orders.value.reduce((m, w) => (w.planStart < m ? w.planStart : m), orders.value[0]?.planStart ?? mes.today)))
const last = computed(() => addDays(mondayOf(orders.value.reduce((m, w) => (w.planEnd > m ? w.planEnd : m), orders.value[0]?.planEnd ?? mes.today)), 6))
const weeks = computed(() => {
  const n = Math.max(1, Math.round((dayNum(last.value) - dayNum(first.value) + 1) / 7))
  return Array.from({ length: n }, (_, i) => {
    const from = addDays(first.value, i * 7)
    const to = addDays(from, 6)
    return { from, to, label: shortDate(from), now: mes.today >= from && mes.today <= to }
  })
})
const cols = computed(() => `repeat(${weeks.value.length}, minmax(96px, 1fr))`)

/* ---------- 时间轴 ---------- */
const BAR: Record<WoStatus, string> = { 草稿: 'draft', 待开工: 'wait', 进行中: 'run', 待检验: 'check', 已完成: 'done' }
const bars = computed(() =>
  orders.value.map((w) => {
    const s = Math.floor((dayNum(w.planStart) - dayNum(first.value)) / 7)
    const e = Math.floor((dayNum(w.planEnd) - dayNum(first.value)) / 7)
    const span = e - s + 1
    const startDow = (dayNum(w.planStart) - dayNum(first.value)) % 7
    const endDow = (dayNum(w.planEnd) - dayNum(first.value)) % 7
    const d = R.value.delay(w, mes.today)
    return {
      w,
      range: `${shortDate(w.planStart)} 至 ${shortDate(w.planEnd)}`,
      col: `${s + 1} / ${e + 2}`,
      left: `${(startDow / 7 / span) * 100}%`,
      right: `${((6 - endDow) / 7 / span) * 100}%`,
      delay: d ? `${d.kind} ${d.days} 天` : '',
    }
  }),
)

/* ---------- 工位占用：已下达的工单按分配的工位占用 ---------- */
const CONFLICT_STATUS: WoStatus[] = ['待开工', '进行中']
const assigned = computed(() => orders.value.filter((w) => w.snapshot && Object.keys(w.assignments).length))
const uses = (w: WorkOrder, stationId: string) => Object.values(w.assignments).includes(stationId)
const inWeek = (w: WorkOrder, from: string, to: string) => w.planStart <= to && w.planEnd >= from

interface Conflict {
  stationId: string
  a: WorkOrder
  b: WorkOrder
  from: string
  to: string
}
const conflicts = computed<Conflict[]>(() => {
  const out: Conflict[] = []
  const pool = assigned.value.filter((w) => CONFLICT_STATUS.includes(w.status))
  for (const s of mes.data.workstations) {
    const mine = pool.filter((w) => uses(w, s.id))
    for (let i = 0; i < mine.length; i++) {
      for (let j = i + 1; j < mine.length; j++) {
        const a = mine[i]
        const b = mine[j]
        if (a.planStart <= b.planEnd && a.planEnd >= b.planStart) out.push({ stationId: s.id, a, b, from: a.planStart > b.planStart ? a.planStart : b.planStart, to: a.planEnd < b.planEnd ? a.planEnd : b.planEnd })
      }
    }
  }
  return out
})
const conflictLines = computed(() => conflicts.value.map((c) => `${R.value.station(c.stationId)?.name}：工单 ${c.a.id} 与 ${c.b.id} 计划日期重叠 ${shortDate(c.from)} 至 ${shortDate(c.to)}`))

/* 窄屏时横向滚动，打开后把当前周移到可见位置 */
const ganttWrap = ref<HTMLElement>()
const occWrap = ref<HTMLElement>()
onMounted(() => {
  for (const el of [ganttWrap.value, occWrap.value]) {
    const now = el?.querySelector<HTMLElement>('.is-now')
    if (el && now) el.scrollLeft = Math.max(0, now.offsetLeft - el.clientWidth / 2 + now.offsetWidth / 2)
  }
})

const grid = computed(() =>
  mes.data.workstations.map((s) => ({
    s,
    team: R.value.teamName(s.team),
    cells: weeks.value.map((wk) => {
      const mine = assigned.value.filter((w) => uses(w, s.id) && inWeek(w, wk.from, wk.to))
      const conflict = conflicts.value.some((c) => c.stationId === s.id && c.from <= wk.to && c.to >= wk.from)
      return { ids: mine.map((w) => w.id), conflict, now: wk.now }
    }),
  })),
)
</script>

<template>
  <div class="sch" :style="{ '--cols': cols, '--cols-n': weeks.length }">
    <Section title="排产时间轴">
      <ul class="legend" aria-label="状态颜色">
        <li v-for="st in WO_STATUS_ORDER" :key="st"><i class="sw" :class="`bar--${BAR[st]}`" />{{ st }}</li>
      </ul>
      <div ref="ganttWrap" class="pd-wrap">
        <div class="gantt">
          <div class="gantt__row gantt__head">
            <div class="gantt__label">工单</div>
            <div class="gantt__track">
              <div v-for="wk in weeks" :key="wk.from" class="gantt__week" :class="{ 'is-now': wk.now }">
                {{ wk.label }}<small v-if="wk.now">本周</small>
              </div>
            </div>
          </div>
          <div v-for="b in bars" :key="b.w.id" class="gantt__row">
            <div class="gantt__label">
              <RouterLink class="pd-link" :to="`/production/orders/${b.w.id}`">{{ b.w.id }}</RouterLink>
              <span class="gantt__sub">{{ b.w.machineNo }}</span>
              <span class="gantt__tags">
                <span class="status-tag" :class="`status-tag--${WO_TONE[b.w.status]}`">{{ b.w.status }}</span>
                <span v-if="b.delay" class="status-tag status-tag--fault">延期 {{ b.delay }}</span>
              </span>
            </div>
            <div class="gantt__track">
              <div v-for="(wk, i) in weeks" :key="wk.from" class="gantt__cell" :class="{ 'is-now': wk.now }" :style="{ gridColumn: i + 1 }" />
              <div class="bar" :class="`bar--${BAR[b.w.status]}`" :style="{ gridColumn: b.col, marginLeft: b.left, marginRight: b.right }" :title="`工单 ${b.w.id} 计划 ${b.range}`">
                {{ b.range }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>

    <Section title="工位冲突">
      <p v-if="!conflictLines.length" class="pd-empty">没有工位冲突</p>
      <ReasonList v-else :items="conflictLines" label="工位冲突" />
    </Section>

    <Section title="工位占用">
      <div ref="occWrap" class="pd-wrap">
        <table class="pd-table occ">
          <caption class="sr-only">工位占用</caption>
          <thead>
            <tr>
              <th scope="col" class="occ__label">工位</th>
              <th v-for="wk in weeks" :key="wk.from" scope="col" :class="{ 'is-now': wk.now }">{{ wk.label }}<small v-if="wk.now">本周</small></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in grid" :key="g.s.id">
              <th scope="row" class="occ__label">
                {{ g.s.name }}
                <small>{{ g.team }}</small>
              </th>
              <td v-for="(c, i) in g.cells" :key="i" :class="{ 'is-conflict': c.conflict, 'is-now': c.now }">
                <span v-if="!c.ids.length" class="sr-only">空闲</span>
                <template v-else>
                  <RouterLink v-for="id in c.ids" :key="id" class="pd-link occ__wo" :to="`/production/orders/${id}`">{{ id }}</RouterLink>
                  <span v-if="c.conflict" class="status-tag status-tag--fault">冲突</span>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Section>
  </div>
</template>

<style scoped>
.sch {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.legend {
  list-style: none;
  margin: 0 0 var(--sp-3);
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-4);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.legend li {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
}

.sw {
  width: 16px;
  height: 16px;
  border-radius: var(--r-1);
  border: 1px solid;
}

.gantt {
  min-width: calc(220px + var(--cols-n) * 96px);
  font-size: var(--fs-aux);
}

.gantt__row {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  border-bottom: 1px solid var(--line);
}

.gantt__row:last-child {
  border-bottom: 0;
}

.gantt__label {
  position: sticky;
  left: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  justify-content: center;
  padding: var(--sp-3);
  background: var(--surface);
  border-right: 1px solid var(--line);
  min-height: 80px;
}

.gantt__head .gantt__label {
  min-height: 48px;
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
}

.gantt__sub {
  color: var(--ink-3);
}

.gantt__tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-1);
}

.gantt__track {
  display: grid;
  grid-template-columns: var(--cols);
  align-items: center;
}

.gantt__head .gantt__track {
  background: var(--bg);
}

.gantt__week {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  color: var(--ink-2);
  font-weight: 600;
  border-left: 1px solid var(--line);
  font-variant-numeric: tabular-nums;
}

.gantt__week small,
.occ th small {
  font-size: var(--fs-mini);
  font-weight: 500;
  color: var(--action-press);
}

.gantt__cell {
  grid-row: 1;
  align-self: stretch;
  min-height: 80px;
  border-left: 1px solid var(--line);
}

.is-now {
  background: var(--action-tint);
}

.bar {
  grid-row: 1;
  z-index: 1;
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 var(--sp-2);
  border: 1px solid;
  border-radius: var(--r-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}

.bar--draft {
  background: var(--idle-tint);
  border-color: var(--idle);
  color: var(--idle-ink);
}

.bar--wait {
  background: var(--action-tint);
  border-color: var(--action);
  color: var(--action-press);
}

.bar--run {
  background: var(--success-tint);
  border-color: var(--success);
  color: var(--success-ink);
}

.bar--check {
  background: var(--warning-tint);
  border-color: var(--warning);
  color: var(--warning-ink);
}

.bar--done {
  background: var(--zone);
  border-color: var(--edge);
  color: var(--ink-2);
}

.occ {
  min-width: calc(180px + var(--cols-n) * 96px);
}

.occ th,
.occ td {
  border-left: 1px solid var(--line);
  text-align: center;
  vertical-align: top;
  min-width: 96px;
}

.occ th small {
  display: block;
}

.occ .occ__label {
  position: sticky;
  left: 0;
  z-index: 1;
  min-width: 180px;
  text-align: left;
  border-left: 0;
  background: var(--surface);
  font-weight: 600;
  color: var(--ink);
}

.occ .occ__label small {
  display: block;
  color: var(--ink-3);
  font-weight: 400;
  font-size: var(--fs-mini);
}

thead .occ__label {
  background: var(--bg);
}

.occ td {
  display: table-cell;
}

.occ td.is-conflict {
  background: var(--danger-tint);
}

.occ__wo {
  display: block;
}
</style>
