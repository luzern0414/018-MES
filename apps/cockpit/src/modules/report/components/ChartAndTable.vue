<script setup lang="ts">
/* 图与文字数据并排：宽屏左图右表，窄屏上图下表；统计范围和单位写在图下方 */
const props = defineProps<{ scope: string[]; ratio?: [number, number] }>()
</script>

<template>
  <div class="ct" :style="{ '--cols': `minmax(0, ${props.ratio?.[0] ?? 5}fr) minmax(0, ${props.ratio?.[1] ?? 6}fr)` }">
    <div class="ct__chart">
      <slot name="legend" />
      <div class="ct__canvas"><slot name="chart" /></div>
      <ul class="ct__scope">
        <li v-for="s in scope" :key="s">{{ s }}</li>
      </ul>
    </div>
    <div class="ct__table"><slot name="table" /></div>
  </div>
</template>

<style scoped>
.ct {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sp-4);
}

.ct__chart {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  min-width: 0;
}

.ct__canvas {
  height: 360px;
  min-width: 0;
}

.ct__scope {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-1) var(--sp-4);
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.ct__table {
  min-width: 0;
  align-self: start;
}

@media (min-width: 1360px) {
  .ct {
    grid-template-columns: var(--cols);
  }
}
</style>
