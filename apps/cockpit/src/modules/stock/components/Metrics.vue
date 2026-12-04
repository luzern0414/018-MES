<script setup lang="ts">
export interface MetricItem {
  value: string | number
  name: string
  unit?: string
}
defineProps<{ items: MetricItem[]; label: string }>()
</script>

<!-- 指标块：数字在上，名称与单位同一行在下，居中 -->
<template>
  <div class="metrics" role="group" :aria-label="label">
    <div v-for="m in items" :key="m.name" class="metric">
      <strong>{{ m.value }}</strong>
      <span class="metric__name">{{ m.name }}<i v-if="m.unit">{{ m.unit }}</i></span>
    </div>
  </div>
</template>

<style scoped>
.metrics {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 240px));
  gap: var(--sp-4);
}

.metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-1);
  padding: var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-3);
  box-shadow: var(--shadow-1);
  min-width: 0;
}

strong {
  font-size: var(--fs-page);
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.metric__name {
  display: inline-flex;
  align-items: baseline;
  gap: var(--sp-1);
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.metric__name i {
  font-style: normal;
  color: var(--ink-3);
}
</style>
