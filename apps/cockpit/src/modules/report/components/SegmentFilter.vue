<script setup lang="ts">
/* 单行筛选：一组互斥选项，选中项常显；形态沿用列表页的状态标签 */
defineProps<{ label: string; options: string[]; modelValue: string }>()
defineEmits<{ (e: 'update:modelValue', v: string): void }>()
</script>

<template>
  <div class="seg">
    <span class="seg__label">{{ label }}</span>
    <div class="seg__group" role="radiogroup" :aria-label="label">
      <button v-for="o in options" :key="o" type="button" class="seg__item" :class="{ 'is-active': modelValue === o }" role="radio" :aria-checked="modelValue === o" @click="$emit('update:modelValue', o)">{{ o }}</button>
    </div>
  </div>
</template>

<style scoped>
.seg {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  min-width: 0;
}

.seg__label {
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.seg__group {
  display: flex;
  gap: var(--sp-2);
}

.seg__item {
  height: 36px;
  padding: 0 var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: var(--fs-aux);
  white-space: nowrap;
}

.seg__item:hover {
  background: var(--zone);
}

.seg__item.is-active {
  background: var(--action-tint);
  border-color: var(--action);
  color: var(--action-press);
  font-weight: 600;
}
</style>
