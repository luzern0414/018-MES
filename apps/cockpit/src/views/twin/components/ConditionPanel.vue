<script setup lang="ts">
import { computed } from 'vue'
import { useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()
const sel = computed(() => twin.selected)
/* 作业中和计划占用看开工条件；等待检验的整机看完工缺项 */
const waiting = computed(() => sel.value.occState === '等待检验')
const title = computed(() => (waiting.value ? '完工条件' : '开工条件'))
const head = computed(() => {
  const s = sel.value
  if (!s.op) return ''
  if (waiting.value) return `${s.wo?.machineNo} 全部工序已完成`
  return `第${s.op.stepNo}道 ${s.op.name}`
})
const sub = computed(() => {
  const s = sel.value
  if (!s.op || waiting.value) return ''
  const report = s.op.status === '未开始' ? '' : `报工 ${s.op.reportedQty}/${s.op.plannedQty} 件`
  return [s.op.status, report, s.op.pauseReason].filter(Boolean).join('　')
})
</script>

<template>
  <section class="module" aria-labelledby="cond-title">
    <h2 id="cond-title" class="module__title">{{ title }}</h2>
    <div class="card cond">
      <p v-if="!sel.op" class="cond__empty">该工位当前没有任务</p>
      <template v-else>
        <p class="cond__head">{{ head }}<span v-if="sub" class="cond__sub">{{ sub }}</span></p>
        <ul v-if="!waiting" class="cond__list">
          <li v-for="c in sel.conditions" :key="c.name" :class="c.ok ? 'is-ok' : 'is-bad'">
            <span class="status-tag" :class="c.ok ? 'status-tag--run' : 'status-tag--fault'">{{ c.ok ? '满足' : '不满足' }}</span>
            <span class="cond__name">{{ c.name }}</span>
            <span v-if="!c.ok" class="cond__reason">{{ c.reason }}</span>
          </li>
        </ul>
        <ul v-else class="cond__list">
          <li v-if="!sel.gaps.length" class="is-ok"><span class="status-tag status-tag--run">满足</span><span class="cond__name">可以确认完工</span></li>
          <li v-for="g in sel.gaps" :key="g" class="is-bad"><span class="status-tag status-tag--fault">缺项</span><span class="cond__name">{{ g }}</span></li>
        </ul>
      </template>
    </div>
  </section>
</template>

<style scoped>
.cond {
  padding: var(--sp-2) var(--sp-3);
  max-height: 100%;
  overflow: auto;
}

.cond__head {
  margin: 0 0 var(--sp-1);
  font-size: var(--fs-aux);
  font-weight: 600;
  color: var(--ink);
}

.cond__sub {
  display: block;
  font-weight: 400;
  color: var(--ink-2);
  font-size: var(--fs-mini);
}

.cond__empty {
  margin: 0;
  padding: var(--sp-4) 0;
  text-align: center;
  color: var(--ink-2);
}

.cond__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cond__list li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-2);
  font-size: var(--fs-aux);
}

.cond__name {
  font-weight: 500;
}

.cond__reason {
  color: var(--danger-ink);
  font-size: var(--fs-mini);
}
</style>
