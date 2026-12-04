<script setup lang="ts" generic="R extends Record<string, any>">
/* 报表里的文字数据表：与图表一一对应，数字右对齐，没有值显示「—」，没有分母由调用方传入「无数据」 */
import type { Col } from '../types'
const props = defineProps<{ caption: string; columns: Col[]; rows: R[]; footer?: R | null; emptyText?: string }>()

const show = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))
const style = (c: Col) => ({ textAlign: c.align ?? 'left', minWidth: c.width ? `${c.width}px` : undefined })
</script>

<template>
  <div class="wrap">
    <table class="tbl">
      <caption class="sr-only">{{ props.caption }}</caption>
      <thead>
        <tr>
          <th v-for="c in columns" :key="c.key" scope="col" :style="style(c)">{{ c.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in rows" :key="i">
          <td v-for="c in columns" :key="c.key" :style="style(c)">
            <slot :name="`cell-${c.key}`" :row="row" :value="row[c.key]">{{ show(row[c.key]) }}</slot>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td :colspan="columns.length" class="empty">{{ emptyText ?? `${caption}暂无数据` }}</td>
        </tr>
      </tbody>
      <tfoot v-if="footer && rows.length">
        <tr>
          <td v-for="c in columns" :key="c.key" :style="style(c)">{{ show(footer[c.key]) }}</td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>

<style scoped>
.wrap {
  overflow-x: auto;
  min-width: 0;
}

.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-aux);
  font-variant-numeric: tabular-nums;
}

.tbl th,
.tbl td {
  padding: var(--sp-2) var(--sp-2);
  height: 40px;
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
  vertical-align: middle;
}

.tbl th {
  white-space: pre-line;
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
}

.tbl tfoot td {
  font-weight: 600;
  background: var(--bg);
  border-bottom: 0;
}

.tbl tbody tr:last-child td {
  border-bottom: 1px solid var(--line);
}

.empty {
  text-align: center !important;
  color: var(--ink-2);
  height: 80px !important;
}
</style>
