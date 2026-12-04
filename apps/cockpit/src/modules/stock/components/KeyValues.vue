<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { Tone } from '../../../framework/types'

export interface KeyValue {
  label: string
  text: string
  /** 有色调时按状态标签显示 */
  tone?: Tone
  to?: RouteLocationRaw
}
defineProps<{ items: KeyValue[] }>()
</script>

<!-- 基本信息：名称在上、内容在下的网格 -->
<template>
  <dl class="kv">
    <div v-for="it in items" :key="it.label" class="kv__item">
      <dt>{{ it.label }}</dt>
      <dd>
        <span v-if="it.tone" class="status-tag" :class="`status-tag--${it.tone}`">{{ it.text }}</span>
        <RouterLink v-else-if="it.to" class="kv__link" :to="it.to">{{ it.text }}</RouterLink>
        <template v-else>{{ it.text }}</template>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.kv {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: var(--sp-4) var(--sp-6);
  margin: 0;
}

.kv__item {
  min-width: 0;
}

dt {
  font-size: var(--fs-aux);
  color: var(--ink-3);
}

dd {
  margin: var(--sp-1) 0 0;
  min-height: 24px;
  display: flex;
  align-items: center;
  overflow-wrap: anywhere;
}

.kv__link {
  color: var(--action-press);
  text-decoration: none;
}

.kv__link:hover {
  text-decoration: underline;
}
</style>
