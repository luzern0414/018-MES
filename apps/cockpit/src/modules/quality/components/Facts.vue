<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { Tone } from '../../../framework/types'

export interface Fact {
  label: string
  value?: string | number | null
  to?: RouteLocationRaw
  tone?: Tone
  /** 长文字占满一行 */
  wide?: boolean
}
defineProps<{ items: Fact[] }>()
const show = (v: Fact['value']) => (v === null || v === undefined || v === '' ? '—' : String(v))
</script>

<!-- 字段与取值：名称在上，取值在下；有色调的取值带文字标签 -->
<template>
  <dl class="facts">
    <div v-for="f in items" :key="f.label" class="fact" :class="{ 'fact--wide': f.wide }">
      <dt>{{ f.label }}</dt>
      <dd>
        <span v-if="f.tone && f.value" class="status-tag" :class="`status-tag--${f.tone}`">{{ f.value }}</span>
        <RouterLink v-else-if="f.to && f.value" class="fact__link" :to="f.to">{{ show(f.value) }}</RouterLink>
        <template v-else>{{ show(f.value) }}</template>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: var(--sp-4) var(--sp-6);
  margin: 0;
}

.fact {
  min-width: 0;
}

.fact--wide {
  grid-column: 1 / -1;
}

.fact dt {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.fact dd {
  margin: var(--sp-1) 0 0;
  font-size: var(--fs-body);
  overflow-wrap: anywhere;
}

.fact__link {
  color: var(--action-press);
  text-decoration: none;
}

.fact__link:hover {
  text-decoration: underline;
}
</style>
