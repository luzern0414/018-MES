<script setup lang="ts">
/* 指标块：数字在上，名称与单位同一行在下，居中；没有分母时数值位置写「无数据」 */
import type { Metric } from '../types'
defineProps<{ items: Metric[]; label: string }>()
</script>

<template>
  <ul class="metrics" :aria-label="label">
    <li v-for="m in items" :key="m.label" class="metric">
      <b class="metric__value" :class="{ 'is-empty': typeof m.value === 'string' }">{{ m.value }}</b>
      <span class="metric__name">{{ m.label }}<em v-if="m.unit">（{{ m.unit }}）</em></span>
    </li>
  </ul>
</template>

<style scoped>
.metrics {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: var(--sp-3);
}

.metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--sp-1);
  padding: var(--sp-4) var(--sp-3);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-3);
  box-shadow: var(--shadow-1);
  text-align: center;
}

.metric__value {
  font-size: var(--fs-page);
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}

.metric__value.is-empty {
  font-size: var(--fs-body);
  font-weight: 600;
  color: var(--ink-2);
  line-height: 2.1;
}

.metric__name {
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.metric__name em {
  font-style: normal;
  color: var(--ink-3);
}
</style>
