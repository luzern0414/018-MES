<script setup lang="ts">
defineProps<{ value: string | number; name: string; unit?: string; flat?: boolean; note?: string }>()
</script>

<!-- 指标块：数字在上，名称与单位同一行在下，居中 -->
<template>
  <div class="metric" :class="{ 'is-flat': flat }">
    <strong>{{ value }}</strong>
    <span class="metric__name">{{ name }}<i v-if="unit">{{ unit }}</i></span>
    <span v-if="note" class="metric__note">{{ note }}</span>
  </div>
</template>

<style scoped>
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

.metric.is-flat {
  background: var(--bg);
  border-color: transparent;
  box-shadow: none;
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

.metric__note {
  font-size: var(--fs-mini);
  color: var(--ink-3);
}

.metric__name i {
  font-style: normal;
  color: var(--ink-3);
}
</style>
