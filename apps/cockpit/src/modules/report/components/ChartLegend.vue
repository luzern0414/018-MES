<script setup lang="ts">
/* 图例：色块旁必须有文字，颜色不是唯一信息 */
import type { LegendItem } from '../types'
defineProps<{ items: LegendItem[] }>()
</script>

<template>
  <ul class="legend">
    <li v-for="i in items" :key="i.label">
      <i :class="`is-${i.shape ?? 'bar'}`" :style="{ '--c': i.color }" aria-hidden="true" />{{ i.label }}
    </li>
  </ul>
</template>

<style scoped>
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-4);
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.legend li {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  white-space: nowrap;
}

.legend i {
  display: inline-block;
}

.legend i.is-bar {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  background: var(--c);
}

.legend i.is-line {
  width: 20px;
  height: 0;
  border-top: 2px solid var(--c);
}

.legend i.is-dash {
  width: 20px;
  height: 0;
  border-top: 2px dashed var(--c);
}
</style>
