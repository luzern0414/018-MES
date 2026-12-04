<script setup lang="ts">
import { locate } from '../nav/nav'
import { useRoute } from 'vue-router'

const route = useRoute()
const name = locate(route.path)?.item.label ?? ''
</script>

<template>
  <section class="placeholder">
    <h2>{{ name }}</h2>
  </section>
</template>

<style scoped>
.placeholder {
  display: grid;
  place-items: center;
  min-height: 50vh;
  color: var(--ink-3);
}
</style>
