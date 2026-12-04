<script setup lang="ts" generic="T extends Record<string, any>">
export interface MiniCol {
  key: string
  label: string
  width?: number
  align?: 'left' | 'center' | 'right'
}
const props = defineProps<{ columns: MiniCol[]; rows: T[]; rowKey: string; label: string; empty?: string; maxHeight?: number; highlight?: (row: T) => boolean }>()
const style = (c: MiniCol) => ({ width: c.width ? `${c.width}px` : undefined, minWidth: c.width ? `${c.width}px` : undefined, textAlign: c.align ?? 'left' })
const box = () => (props.maxHeight ? { maxHeight: `${props.maxHeight}px` } : undefined)
const plain = (v: unknown) => (v === '' || v === null || v === undefined ? '—' : String(v))
</script>

<!-- 卡内小表：表头固定，单元格内容由调用方按列决定，空表只写一句事实 -->
<template>
  <div class="mt" :style="box()" :tabindex="maxHeight ? 0 : undefined" :aria-label="maxHeight ? label : undefined" :role="maxHeight ? 'region' : undefined">
    <table class="mt__table">
      <caption class="sr-only">{{ label }}</caption>
      <thead>
        <tr>
          <th v-for="c in columns" :key="c.key" scope="col" :style="style(c)">{{ c.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="String(row[rowKey])" :class="{ 'is-on': highlight?.(row) }">
          <td v-for="c in columns" :key="c.key" :style="style(c)">
            <slot name="cell" :row="row" :col="c" :value="row[c.key]">{{ plain(row[c.key]) }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!rows.length" class="mt__empty">{{ empty ?? '暂无记录' }}</p>
  </div>
</template>

<style scoped>
.mt {
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: var(--r-2);
}

.mt__table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: var(--fs-aux);
}

.mt__table th,
.mt__table td {
  height: 44px;
  padding: 0 var(--sp-3);
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
  vertical-align: middle;
}

.mt__table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
}

.mt__table tbody tr:last-child td {
  border-bottom: 0;
}

.mt__table tr.is-on td {
  background: var(--action-tint);
}

.mt__empty {
  margin: 0;
  padding: var(--sp-6) var(--sp-4);
  text-align: center;
  color: var(--ink-2);
  font-size: var(--fs-aux);
}
</style>
