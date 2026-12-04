<script setup lang="ts">
import { computed } from 'vue'
import type { OpStatus } from '../../../data/mes'

export interface StepItem {
  no: number
  name: string
  status: OpStatus
}
const props = defineProps<{ steps: StepItem[]; label: string; customerView?: boolean }>()

/* 面向客户时暂停也算进行中，不透露内部停工原因；内部查看保留四种状态 */
const state = (s: OpStatus) => (props.customerView && s === '已暂停' ? '进行中' : s)
const cls = (s: OpStatus) => ({ 已完成: 'done', 进行中: 'doing', 已暂停: 'pause', 未开始: 'todo' })[state(s)]
const tone = (s: OpStatus) => ({ 已完成: 'run', 进行中: 'info', 已暂停: 'maint', 未开始: 'idle' })[state(s)]
const rows = computed(() => props.steps.map((s) => ({ ...s, text: state(s.status), cls: cls(s.status), tone: tone(s.status) })))
</script>

<!-- 工序步骤条：十一道工序排成一行，每道有序号、名称和文字状态，窄屏横向滚动 -->
<template>
  <div class="bar" role="region" :aria-label="label" tabindex="0">
    <ol class="bar__list">
      <li v-for="s in rows" :key="s.no" class="step" :class="`is-${s.cls}`">
        <span class="step__no">{{ s.no }}</span>
        <span class="step__name">{{ s.name }}</span>
        <span class="status-tag" :class="`status-tag--${s.tone}`">{{ s.text }}</span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.bar {
  overflow-x: auto;
}

.bar__list {
  display: flex;
  min-width: 1080px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.step {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-2);
  padding: 0 var(--sp-1);
  text-align: center;
}

.step::before {
  content: '';
  position: absolute;
  top: 16px;
  left: -50%;
  width: 100%;
  height: 2px;
  background: var(--line);
}

.step:first-child::before {
  display: none;
}

.step.is-done::before,
.step.is-doing::before,
.step.is-pause::before {
  background: var(--success);
}

.step__no {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--surface);
  border: 2px solid var(--line);
  font-size: var(--fs-aux);
  font-weight: 600;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}

.is-done .step__no {
  border-color: var(--success);
  background: var(--success-tint);
  color: var(--success-ink);
}

.is-doing .step__no {
  border-color: var(--action);
  background: var(--action-tint);
  color: var(--action-press);
}

.is-pause .step__no {
  border-color: var(--warning);
  background: var(--warning-tint);
  color: var(--warning-ink);
}

.step__name {
  font-size: var(--fs-aux);
  line-height: 1.4;
  color: var(--ink);
  overflow-wrap: anywhere;
}
</style>
