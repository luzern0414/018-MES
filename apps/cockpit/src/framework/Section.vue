<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<!-- 模块：标题在卡外上方左对齐，卡内只放内容 -->
<template>
  <section class="module" :aria-label="title">
    <h2 class="module__title">{{ title }}</h2>
    <div class="card"><slot /></div>
  </section>
</template>

<style scoped>
.module {
  pointer-events: auto;
}
</style>
