<script setup lang="ts">
import { useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()
const cond: Record<string, string> = { inProgress: '进行中', waiting: '待开工', toInspect: '待检验', exception: '有未关闭异常' }
const tone: Record<string, string> = { 草稿: 'status-tag--idle', 待开工: 'status-tag--info', 进行中: 'status-tag--run', 待检验: 'status-tag--maint', 已完成: 'status-tag--run' }
</script>

<template>
  <section class="module" aria-labelledby="wo-title">
    <h2 id="wo-title" class="module__title">工单进度</h2>
    <div class="card wo">
      <p v-if="twin.filter" class="wo__cond">
        <span>条件 {{ cond[twin.filter] }}</span>
        <button type="button" class="wo__clear" @click="twin.filter = null">清空条件</button>
      </p>
      <ul v-if="twin.woRows.length" class="wo__list">
        <li v-for="r in twin.woRows" :key="r.wo.id">
          <button type="button" class="wo__row" :disabled="!r.stationId" :aria-label="`${r.wo.machineNo}，${r.wo.status}`" @click="r.stationId && twin.select(r.stationId)">
            <span class="wo__head">
              <span class="wo__no">{{ r.wo.machineNo }}</span>
              <span class="status-tag" :class="tone[r.wo.status]">{{ r.wo.status }}</span>
              <span v-if="r.delay" class="status-tag status-tag--fault">{{ r.delay }}</span>
            </span>
            <span class="wo__prog">
              <i v-if="r.progress.total"><b :style="{ width: `${Math.round((r.progress.done / r.progress.total) * 100)}%` }" /></i>
              <span>{{ r.progress.total ? `${r.progress.done}/${r.progress.total} 道` : '未下达' }}</span>
            </span>
          </button>
        </li>
      </ul>
      <p v-else class="wo__empty">没有符合条件的工单</p>
    </div>
  </section>
</template>

<style scoped>
.wo {
  padding: var(--sp-2) var(--sp-3);
  max-height: 100%;
  overflow: auto;
}

.wo__cond {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 0 var(--sp-1);
  font-size: var(--fs-aux);
  color: var(--action-press);
}

.wo__clear {
  background: none;
  border: 0;
  color: var(--action-press);
  text-decoration: underline;
  font-size: var(--fs-aux);
}

.wo__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.wo__row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: var(--sp-2) var(--sp-1);
  text-align: left;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  border-radius: 0;
}

.wo__row:not(:disabled):hover {
  background: var(--action-tint);
}

.wo__row:disabled {
  cursor: default;
}

li:last-child .wo__row {
  border-bottom: 0;
}

.wo__head {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}

.wo__no {
  font-size: var(--fs-aux);
  font-weight: 600;
  white-space: nowrap;
}

.wo__prog {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-mini);
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}

.wo__prog i {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--zone);
  overflow: hidden;
}

.wo__prog b {
  display: block;
  height: 100%;
  background: var(--action);
}

.wo__empty {
  margin: 0;
  padding: var(--sp-4) 0;
  text-align: center;
  color: var(--ink-2);
}
</style>
