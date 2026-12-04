<script setup lang="ts">
import { computed } from 'vue'
import { STATION_SHORT } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import { useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()
const mes = useMesStore()
const sel = computed(() => twin.selected)
const steps = computed(() => {
  const w = sel.value.wo
  if (!w) return []
  const R = mes.rules
  const required = new Set((w.snapshot?.route.steps ?? []).filter((s) => s.requiredInspection).map((s) => s.no))
  return R.opsOf(w.id).map((o) => ({ no: o.stepNo, name: o.name, status: o.status, station: STATION_SHORT[o.workstationId ?? ''] ?? '—', here: o.workstationId === sel.value.station.id, required: required.has(o.stepNo), reported: `${o.reportedQty}/${o.plannedQty}` }))
})
const mark: Record<string, string> = { 已完成: 'done', 进行中: 'current', 已暂停: 'paused', 未开始: 'todo' }
</script>

<template>
  <section class="module" aria-labelledby="steps-title">
    <h2 id="steps-title" class="module__title">工序进度</h2>
    <div class="card rail">
      <template v-if="sel.wo">
        <p class="rail__object">
          <span class="rail__name">{{ sel.wo.machineNo }}</span>
          <span class="rail__machine">已完成 {{ sel.progress?.done }}/{{ sel.progress?.total }} 道</span>
        </p>
        <ol class="steps">
          <li v-for="s in steps" :key="s.no" class="step" :class="[`step--${mark[s.status]}`, { 'is-here': s.here }]" :aria-current="s.status === '进行中' ? 'step' : undefined">
            <span class="step__mark" aria-hidden="true" />
            <span class="step__no">{{ s.no }}</span>
            <span class="step__name">{{ s.name }}</span>
            <span v-if="s.required" class="step__req">必检</span>
            <span class="sr-only">{{ s.status }}，{{ s.station }}</span>
            <span v-if="s.here" class="step__sub">{{ s.station }}　{{ s.status }}</span>
          </li>
        </ol>
      </template>
      <p v-else class="rail__empty">该工位当前没有任务</p>
    </div>
  </section>
</template>

<style scoped>
.rail {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--sp-4);
  max-height: 100%;
  overflow: auto;
}

.rail__object {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding-bottom: var(--sp-2);
  border-bottom: 1px solid var(--line);
  line-height: 1.4;
}

.rail__name {
  font-size: var(--fs-body);
  font-weight: 600;
}

.rail__machine {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.rail__empty {
  margin: 0;
  padding: var(--sp-4) 0;
  text-align: center;
  color: var(--ink-2);
}

.steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.step {
  position: relative;
  display: grid;
  grid-template-columns: 12px 18px 1fr auto;
  grid-template-areas:
    'mark no name req'
    '. . sub sub';
  align-items: center;
  column-gap: var(--sp-2);
  padding: 3px 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.step:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 5px;
  top: 22px;
  bottom: -3px;
  width: 2px;
  background: var(--line);
}

.step--done:not(:last-child)::after {
  background: var(--action-edge);
}

.step__mark {
  grid-area: mark;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid var(--edge);
  background: #fff;
}

.step--done .step__mark {
  border-color: var(--action);
  background: var(--action);
}

.step--current .step__mark {
  border-color: var(--action);
  box-shadow: 0 0 0 3px var(--action-tint);
}

.step--paused .step__mark {
  border-color: var(--warning);
}

.step__no {
  grid-area: no;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.step__name {
  grid-area: name;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.step__req {
  grid-area: req;
  font-size: var(--fs-mini);
  color: var(--action-press);
  border: 1px solid var(--action-edge);
  border-radius: var(--r-1);
  padding: 0 4px;
}

.step__sub {
  grid-area: sub;
  font-size: var(--fs-mini);
  color: var(--action-press);
}

.step--current,
.step--done {
  color: var(--ink);
}

.step--current .step__name,
.step.is-here .step__name {
  font-weight: 600;
}

.step--paused .step__sub {
  color: var(--warning-ink);
}
</style>
