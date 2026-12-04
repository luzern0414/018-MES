<script setup lang="ts">
defineProps<{ label: string; error?: string }>()
</script>

<!-- 表单字段：名称在上，输入在中，错误紧跟在输入下方 -->
<template>
  <div class="field" :class="{ 'has-error': !!error }">
    <span class="field__label">{{ label }}</span>
    <slot />
    <p v-if="error" class="field__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  min-width: 0;
}

.field__label {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.field__error {
  margin: 0;
  font-size: var(--fs-aux);
  color: var(--danger-ink);
}

.has-error :deep(.el-input__wrapper),
.has-error :deep(.el-textarea__inner),
.has-error :deep(.el-select__wrapper) {
  box-shadow: 0 0 0 1px var(--danger) inset;
}
</style>
