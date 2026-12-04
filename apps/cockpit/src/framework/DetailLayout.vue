<script setup lang="ts">
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { icon } from '../composables/icons'

const props = defineProps<{ title: string; backTo?: RouteLocationRaw }>()
const router = useRouter()
function back() {
  if (props.backTo) void router.push(props.backTo)
  else if (window.history.length > 1) router.back()
  else void router.push('/home')
}
</script>

<!-- 详情页与独立填写页的版式：返回只在左上，标题单行，右侧放当前页的直接操作 -->
<template>
  <article class="detail">
    <header class="detail__head">
      <button class="detail__back" type="button" aria-label="返回" @click="back">
        <img v-if="icon('ui', 'back')" :src="icon('ui', 'back')" alt="" />
        <span v-else>返回</span>
      </button>
      <h1 class="detail__title">{{ title }}</h1>
      <div class="detail__actions"><slot name="actions" /></div>
    </header>
    <div class="detail__body"><slot /></div>
  </article>
</template>

<style scoped>
.detail__head {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  margin-bottom: var(--sp-4);
}

.detail__back {
  display: grid;
  place-items: center;
  min-width: 40px;
  height: 40px;
  padding: 0 var(--sp-2);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
}

.detail__back:hover {
  background: var(--action-tint);
  border-color: var(--action-edge);
}

.detail__back img {
  width: 22px;
  height: 22px;
}

.detail__title {
  margin: 0;
  flex: 1;
  min-width: 0;
  font-size: var(--fs-page);
  font-weight: 700;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.detail__actions {
  display: flex;
  gap: var(--sp-2);
}

.detail__body {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}
</style>
