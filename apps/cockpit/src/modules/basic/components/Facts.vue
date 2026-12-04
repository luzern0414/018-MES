<script setup lang="ts">
/* 资料身份：编号、名称、版本等字段成对显示，值可以是链接 */
import type { Fact } from '../types'
defineProps<{ items: Fact[] }>()
</script>

<template>
  <dl class="facts">
    <div v-for="(f, i) in items" :key="`${f.label}${i}`" class="facts__item">
      <dt>{{ f.label }}</dt>
      <dd>
        <RouterLink v-if="f.to" class="link" :to="f.to">{{ f.value }}</RouterLink>
        <template v-else>{{ f.value || '—' }}</template>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--sp-4);
  margin: 0;
}

.facts__item {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  min-width: 0;
}

dt {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

dd {
  margin: 0;
  font-size: var(--fs-body);
  overflow-wrap: anywhere;
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}
</style>
