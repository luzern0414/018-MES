<script setup lang="ts">
defineProps<{ value: string | number; label: string; unit?: string }>()
</script>

<!-- 指标块：数字在上，名称与单位同一行在下，居中 -->
<template>
  <div class="stat">
    <b class="stat__num">{{ value }}</b>
    <span class="stat__label">{{ label }}<template v-if="unit">（{{ unit }}）</template></span>
  </div>
</template>

<style scoped>
.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-1);
  min-width: 120px;
  padding: var(--sp-3) var(--sp-4);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--r-3);
  text-align: center;
}

.stat__num {
  font-size: var(--fs-page);
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.stat__label {
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}
</style>
