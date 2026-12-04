<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/* 带名称的按钮或链接：有目标地址时是链接，否则是按钮 */
defineProps<{ to?: RouteLocationRaw; primary?: boolean; disabled?: boolean; submit?: boolean }>()
</script>

<template>
  <RouterLink v-if="to" class="btn" :class="{ 'btn--primary': primary }" :to="to"><slot /></RouterLink>
  <button v-else class="btn" :class="{ 'btn--primary': primary }" :type="submit ? 'submit' : 'button'" :disabled="disabled"><slot /></button>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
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

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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
</style>
