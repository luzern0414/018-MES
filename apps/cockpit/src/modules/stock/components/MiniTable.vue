<script setup lang="ts" generic="T extends Record<string, any>">
import type { RouteLocationRaw } from 'vue-router'
import type { Column, Tone } from '../../../framework/types'

/* 详情页里的明细表：列定义沿用列表页的写法，没有排序与分页；带名称的行操作进入对应页面 */
const props = defineProps<{
  label: string
  columns: Column<T>[]
  rows: T[]
  rowKey: string
  empty?: string
  actions?: Array<{ label: string; to: (row: T) => RouteLocationRaw; show?: (row: T) => boolean }>
}>()

const text = (row: T, col: Column<T>): string => {
  if (col.format) return col.format(row)
  const v = row[col.key]
  if (col.kind === 'progress') return `${Math.round((Number(v) || 0) * 100)}%`
  return v === null || v === undefined || v === '' ? '—' : String(v)
}
const tone = (col: Column<T>, row: T): Tone => col.tones?.[String(row[col.key])] ?? 'idle'
const align = (col: Column<T>) => col.align ?? (col.kind === 'num' ? 'right' : 'left')
</script>

<template>
  <div class="mt" role="region" :aria-label="label" tabindex="0">
    <table class="mt__table">
      <caption class="sr-only">{{ label }}</caption>
      <thead>
        <tr>
          <th class="mt__idx" scope="col">序号</th>
          <th v-for="c in props.columns" :key="c.key" scope="col" :style="{ textAlign: align(c), minWidth: c.width ? `${c.width}px` : undefined }">{{ c.label }}</th>
          <th v-if="actions?.length" scope="col">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in rows" :key="String(row[rowKey])">
          <td class="mt__idx">{{ i + 1 }}</td>
          <td v-for="c in props.columns" :key="c.key" :style="{ textAlign: align(c) }" :class="{ 'is-num': c.kind === 'num' }">
            <span v-if="c.kind === 'tag'" class="status-tag" :class="`status-tag--${tone(c, row)}`">{{ text(row, c) }}</span>
            <span v-else-if="c.kind === 'progress'" class="mt__prog"><i><b :style="{ width: `${Math.round((Number(row[c.key]) || 0) * 100)}%` }" /></i>{{ text(row, c) }}</span>
            <RouterLink v-else-if="c.kind === 'link' && c.to" class="mt__link" :to="c.to(row)">{{ text(row, c) }}</RouterLink>
            <template v-else>{{ text(row, c) }}</template>
            <span v-if="c.badge && c.badge(row)" class="status-tag mt__badge" :class="`status-tag--${c.badge(row)!.tone}`">{{ c.badge(row)!.text }}</span>
          </td>
          <td v-if="actions?.length">
            <template v-for="a in actions" :key="a.label">
              <RouterLink v-if="!a.show || a.show(row)" class="mt__act" :to="a.to(row)">{{ a.label }}</RouterLink>
            </template>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td class="mt__empty" :colspan="props.columns.length + 1 + (actions?.length ? 1 : 0)">{{ empty ?? '暂无记录' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.mt {
  overflow-x: auto;
}

.mt__table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: var(--fs-aux);
}

.mt__table th,
.mt__table td {
  padding: var(--sp-3);
  border-bottom: 1px solid var(--line);
  vertical-align: middle;
  white-space: nowrap;
}

.mt__table th {
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
}

.mt__table tbody tr:last-child td {
  border-bottom: 0;
}

.mt__idx {
  width: 56px;
  text-align: center !important;
  color: var(--ink-3);
}

.is-num {
  font-variant-numeric: tabular-nums;
}

.mt__link {
  color: var(--action-press);
  text-decoration: none;
}

.mt__link:hover {
  text-decoration: underline;
}

.mt__act {
  display: inline-block;
  padding: var(--sp-1) var(--sp-2);
  border-radius: var(--r-1);
  color: var(--action-press);
  text-decoration: none;
}

.mt__act:hover {
  background: var(--action-tint);
}

.mt__badge {
  margin-left: var(--sp-2);
  height: 20px;
}

.mt__prog {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  font-variant-numeric: tabular-nums;
}

.mt__prog i {
  width: 96px;
  height: 6px;
  border-radius: 3px;
  background: var(--zone);
  overflow: hidden;
}

.mt__prog b {
  display: block;
  height: 100%;
  background: var(--action);
}

.mt__empty {
  padding: var(--sp-6) var(--sp-3) !important;
  text-align: center;
  color: var(--ink-2);
}
</style>
