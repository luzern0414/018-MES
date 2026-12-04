<script setup lang="ts">
import { computed } from 'vue'
import { useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()
const sel = computed(() => twin.selected)
const events = computed(() => twin.timeline.slice(0, 30))
</script>

<template>
  <section class="module" aria-labelledby="trace-title">
    <h2 id="trace-title" class="module__title">追溯记录</h2>
    <div class="card trace">
      <template v-if="sel.wo">
        <p class="trace__head">
          <span class="trace__no">{{ sel.wo.machineNo }}</span>
          <span>检验 {{ sel.inspection ?? '—' }}</span>
          <span>关键件已登记 {{ sel.keyParts?.registered }}/{{ sel.keyParts?.total }}</span>
        </p>
        <ol v-if="events.length" class="trace__list">
          <li v-for="e in events" :key="e.id">
            <time>{{ e.at.slice(5) }}</time>
            <span class="trace__act">{{ e.action }}<em v-if="e.detail">　{{ e.detail }}</em></span>
            <span class="trace__who">{{ e.actor }}</span>
          </li>
        </ol>
        <p v-else class="trace__empty">该整机还没有记录</p>
      </template>
      <p v-else class="trace__empty">该工位当前没有整机</p>
    </div>
  </section>
</template>

<style scoped>
.trace {
  padding: var(--sp-2) var(--sp-3);
  max-height: 100%;
  overflow: auto;
}

.trace__head {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-1) var(--sp-3);
  margin: 0 0 var(--sp-1);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.trace__no {
  font-weight: 600;
  color: var(--ink);
}

.trace__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.trace__list li {
  display: grid;
  grid-template-columns: 96px 1fr auto;
  gap: var(--sp-2);
  padding: 4px 0;
  border-bottom: 1px solid var(--line);
  font-size: var(--fs-aux);
  line-height: 1.4;
}

.trace__list li:last-child {
  border-bottom: 0;
}

.trace__list time {
  white-space: nowrap;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}

.trace__act {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trace__act em {
  font-style: normal;
  color: var(--ink-2);
}

.trace__who {
  color: var(--ink-3);
  font-size: var(--fs-mini);
  white-space: nowrap;
}

.trace__empty {
  margin: 0;
  padding: var(--sp-4) 0;
  text-align: center;
  color: var(--ink-2);
}
</style>
