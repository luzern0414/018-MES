<script setup lang="ts">
import { computed } from 'vue'

/* 逐条显示未满足的条件或缺项：「名称：原因」拆成名称与原因两段 */
const props = defineProps<{ items: string[]; label: string }>()
const rows = computed(() =>
  props.items.map((s) => {
    const i = s.indexOf('：')
    return i > 0 ? { name: s.slice(0, i), reason: s.slice(i + 1) } : { name: '', reason: s }
  }),
)
</script>

<template>
  <ul v-if="rows.length" class="reasons" role="alert" :aria-label="label">
    <li v-for="(r, i) in rows" :key="i">
      <b v-if="r.name">{{ r.name }}</b>
      <span>{{ r.reason }}</span>
    </li>
  </ul>
</template>

<style scoped>
.reasons {
  list-style: none;
  margin: 0;
  padding: var(--sp-3) var(--sp-4);
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  background: var(--danger-tint);
  border: 1px solid color-mix(in srgb, var(--danger) 28%, white);
  border-radius: var(--r-2);
  font-size: var(--fs-aux);
  color: var(--danger-ink);
}

.reasons li {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-3);
}

.reasons b {
  font-weight: 600;
}
</style>
