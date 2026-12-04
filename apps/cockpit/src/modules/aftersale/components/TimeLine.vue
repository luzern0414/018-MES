<script setup lang="ts">
import type { Tone } from '../../../framework/types'

export interface TimeItem {
  key: string
  at: string
  who: string
  title: string
  tag?: string
  tone?: Tone
  note?: string
}
defineProps<{ items: TimeItem[]; label: string; maxHeight?: number; empty?: string }>()
</script>

<!-- 纵向时间线：每条带时间、操作人和对象，没有记录时只写一句事实 -->
<template>
  <div class="tl" :style="maxHeight ? { maxHeight: `${maxHeight}px` } : undefined" :tabindex="maxHeight ? 0 : undefined" role="region" :aria-label="label">
    <ol v-if="items.length" class="tl__list">
      <li v-for="it in items" :key="it.key" class="tl__item">
        <div class="tl__head">
          <time class="tl__at">{{ it.at }}</time>
          <span class="tl__who">{{ it.who }}</span>
          <span v-if="it.tag" class="status-tag" :class="`status-tag--${it.tone ?? 'idle'}`">{{ it.tag }}</span>
          <strong class="tl__title">{{ it.title }}</strong>
        </div>
        <p v-if="it.note" class="tl__note">{{ it.note }}</p>
      </li>
    </ol>
    <p v-else class="tl__empty">{{ empty ?? '暂无记录' }}</p>
  </div>
</template>

<style scoped>
.tl {
  overflow: auto;
  /* 圆点压在左侧竖线上，留出内边距避免被滚动容器裁掉一半 */
  padding-left: var(--sp-2);
}

.tl__list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 var(--sp-4);
  border-left: 2px solid var(--line);
}

.tl__item {
  position: relative;
  padding: 0 0 var(--sp-4) var(--sp-4);
}

.tl__item:last-child {
  padding-bottom: 0;
}

.tl__item::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--sp-4) - 6px);
  top: 8px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--surface);
  border: 2px solid var(--action);
}

.tl__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2) var(--sp-3);
  font-size: var(--fs-aux);
}

.tl__at {
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}

.tl__who {
  color: var(--ink-2);
}

.tl__title {
  font-size: var(--fs-body);
  font-weight: 600;
}

.tl__note {
  margin: var(--sp-1) 0 0;
  font-size: var(--fs-aux);
  color: var(--ink);
  overflow-wrap: anywhere;
}

.tl__empty {
  margin: 0;
  padding: var(--sp-4) 0;
  color: var(--ink-2);
  font-size: var(--fs-aux);
}
</style>
