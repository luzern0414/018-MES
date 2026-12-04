<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

withDefaults(defineProps<{ to?: RouteLocationRaw; kind?: 'primary' | 'default' | 'danger'; small?: boolean; disabled?: boolean; type?: 'button' | 'submit' }>(), { kind: 'default', type: 'button' })
</script>

<!-- 带名称的按钮或链接：有 to 时是链接，否则是按钮 -->
<template>
  <RouterLink v-if="to" class="btn" :class="[`btn--${kind}`, { 'btn--small': small }]" :to="to"><slot /></RouterLink>
  <button v-else class="btn" :class="[`btn--${kind}`, { 'btn--small': small }]" :type="type" :disabled="disabled"><slot /></button>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--sp-2);
  height: 40px;
  padding: 0 var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
  color: var(--ink);
  font-size: var(--fs-aux);
  text-decoration: none;
  white-space: nowrap;
}

.btn:hover {
  background: var(--action-tint);
  border-color: var(--action-edge);
}

.btn--small {
  height: 32px;
  padding: 0 var(--sp-3);
}

.btn--primary {
  background: var(--action);
  border-color: var(--action);
  color: var(--surface);
}

.btn--primary:hover {
  background: var(--action-press);
  border-color: var(--action-press);
}

.btn--danger {
  color: var(--danger-ink);
  border-color: var(--danger);
}

.btn--danger:hover {
  background: var(--danger-tint);
  border-color: var(--danger);
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
