<script setup lang="ts" generic="T extends Record<string, any>">
import { ElOption, ElPopover, ElSelect, ElTooltip } from 'element-plus'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { icon } from '../composables/icons'
import { downloadCsv, exportDate, toCsv } from './csv'
import type { Column, ListConfig, Tone } from './types'

/*
 * 通用列表页：状态筛选标签带数量、单行搜索与筛选、字段配置、排序、分页、导出全部匹配结果。
 * 创建入口是独立页面，只显示图标；行操作是带名称的按钮，整行不可点；详情与填写都进独立页面。
 */
const props = defineProps<{ config: ListConfig<T> }>()
const cfg = computed(() => props.config)
const route = useRoute()
const router = useRouter()

/* ---------- 状态筛选标签 ---------- */
const status = ref(typeof route.query.status === 'string' ? route.query.status : '全部')
const chipsEl = ref<HTMLElement>()
const chipsOverflow = ref(false)
const counts = computed(() => {
  const c: Record<string, number> = {}
  const key = cfg.value.statusKey
  if (key) cfg.value.rows.forEach((r) => (c[String(r[key])] = (c[String(r[key])] ?? 0) + 1))
  return c
})
const chips = computed(() => {
  if (!cfg.value.statusKey) return []
  const order = cfg.value.statusOrder ?? Object.keys(counts.value)
  return [{ name: '全部', n: cfg.value.rows.length }, ...order.map((name) => ({ name, n: counts.value[name] ?? 0 }))]
})
let ro: ResizeObserver | null = null
function measure() {
  const el = chipsEl.value
  if (!el) return
  chipsOverflow.value = false
  void nextTick(() => {
    chipsOverflow.value = el.scrollWidth > el.clientWidth + 1
  })
}
onMounted(() => {
  if (chipsEl.value) {
    ro = new ResizeObserver(measure)
    ro.observe(chipsEl.value)
  }
})
onBeforeUnmount(() => ro?.disconnect())

/* ---------- 搜索与筛选：多个条件同时生效，只影响下面的列表 ---------- */
const q = ref(typeof route.query.q === 'string' ? route.query.q : '')
const picks = ref<Record<string, string>>({})
const pickedFilters = computed(() => cfg.value.filters ?? [])

const text = (row: T, col: Column<T>): string => {
  if (col.format) return col.format(row)
  const v = row[col.key]
  if (col.kind === 'progress') return `${Math.round((Number(v) || 0) * 100)}%`
  if (col.kind === 'steps') return Array.isArray(v) ? v.map((s: { label: string; percent: number }) => `${s.label} ${s.percent}%`).join('，') : ''
  return v === null || v === undefined || v === '' ? '—' : String(v)
}

const filtered = computed(() => {
  const kw = q.value.trim().toLowerCase()
  return cfg.value.rows.filter((r) => {
    if (cfg.value.statusKey && status.value !== '全部' && String(r[cfg.value.statusKey]) !== status.value) return false
    for (const f of pickedFilters.value) if (picks.value[f.key] && String(r[f.key]) !== picks.value[f.key]) return false
    if (kw) {
      const keys = cfg.value.searchKeys ?? cfg.value.columns.map((c) => c.key)
      if (!keys.some((k) => String(r[k] ?? '').toLowerCase().includes(kw))) return false
    }
    return true
  })
})
const hasCondition = computed(() => status.value !== '全部' || !!q.value.trim() || Object.values(picks.value).some(Boolean))
function clearAll() {
  status.value = '全部'
  q.value = ''
  picks.value = {}
  if (route.query.q) void router.replace({ query: { ...route.query, q: undefined } })
}

/* ---------- 排序 ---------- */
const sort = ref<{ key: string; dir: 'asc' | 'desc' } | null>(cfg.value.defaultSort ?? null)
function toggleSort(col: Column<T>) {
  if (!col.sortable) return
  const s = sort.value
  sort.value = !s || s.key !== col.key ? { key: col.key, dir: 'asc' } : s.dir === 'asc' ? { key: col.key, dir: 'desc' } : null
}
const sorted = computed(() => {
  const s = sort.value
  if (!s) return filtered.value
  const k = s.key
  return [...filtered.value].sort((a, b) => {
    const x = a[k]
    const y = b[k]
    const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'zh')
    return s.dir === 'asc' ? r : -r
  })
})

/* ---------- 字段配置 ---------- */
const storeKey = computed(() => `list.cols.${cfg.value.id}`)
const shown = ref<string[]>([])
function loadCols() {
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey.value) ?? 'null')
    if (Array.isArray(saved)) return saved.filter((k: string) => cfg.value.columns.some((c) => c.key === k))
  } catch {
    /* 没有保存的字段配置 */
  }
  return cfg.value.columns.filter((c) => !c.hidden).map((c) => c.key)
}
shown.value = loadCols()
watch(shown, (v) => {
  try {
    localStorage.setItem(storeKey.value, JSON.stringify(v))
  } catch {
    /* 字段配置只是便利，保存失败不影响使用 */
  }
})
const columns = computed(() => cfg.value.columns.filter((c) => shown.value.includes(c.key)))
const toggleCol = (key: string, on: boolean) => (shown.value = on ? cfg.value.columns.filter((c) => shown.value.includes(c.key) || c.key === key).map((c) => c.key) : shown.value.filter((k) => k !== key))

/* ---------- 分页 ---------- */
const pageSize = ref(cfg.value.pageSize ?? 10)
const page = ref(1)
const pages = computed(() => Math.max(1, Math.ceil(sorted.value.length / pageSize.value)))
watch([filtered, pageSize], () => (page.value = 1))
const pageRows = computed(() => sorted.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const pageNumbers = computed(() => {
  const n = pages.value
  const from = Math.max(1, Math.min(page.value - 2, n - 4))
  return Array.from({ length: Math.min(5, n) }, (_, i) => from + i)
})

/* ---------- 行高 ---------- */
const density = ref<'compact' | 'normal' | 'loose'>('normal')
const nextDensity = () => (density.value = density.value === 'normal' ? 'loose' : density.value === 'loose' ? 'compact' : 'normal')

/* ---------- 导出：包含全部匹配结果，不只当前分页 ---------- */
function exportAll() {
  const cols = columns.value
  downloadCsv(`${cfg.value.title}-${exportDate()}.csv`, toCsv(cols, sorted.value.map((r) => cols.map((c) => text(r, c)))))
}

const toneClass = (t?: Tone) => `status-tag--${t ?? 'idle'}`
const cellTone = (c: Column<T>, row: T) => toneClass(c.tones?.[String(row[c.key])])
const ariaSort = (c: Column<T>) => (sort.value?.key === c.key ? (sort.value.dir === 'asc' ? 'ascending' : 'descending') : 'none')
const colStyle = (c: Column<T>) => ({ width: c.width ? `${c.width}px` : undefined, minWidth: c.width ? `${c.width}px` : undefined, textAlign: c.align ?? (c.kind === 'num' ? 'right' : c.kind === 'tag' ? 'center' : 'left') })
</script>

<template>
  <div class="list">
    <!-- 状态筛选标签：只占一行，放不下改成下拉 -->
    <div v-if="chips.length" class="list__chips-row">
      <ElSelect v-if="chipsOverflow" v-model="status" class="list__chips-select" size="default" aria-label="状态">
        <ElOption v-for="c in chips" :key="c.name" :value="c.name" :label="`${c.name} ${c.n}`" />
      </ElSelect>
      <div ref="chipsEl" class="list__chips" :class="{ 'is-measuring': chipsOverflow }" role="tablist" aria-label="状态">
        <button v-for="c in chips" :key="c.name" class="chip" :class="{ 'is-active': status === c.name }" type="button" role="tab" :aria-selected="status === c.name" @click="status = c.name">
          {{ c.name }}<span>{{ c.n }}</span>
        </button>
      </div>
    </div>

    <div class="list__bar">
      <div class="list__tools" role="toolbar" aria-label="列表工具">
        <ElTooltip v-if="cfg.createTo" :content="cfg.createLabel ?? '创建'" placement="bottom">
          <RouterLink class="tool tool--primary" :to="cfg.createTo" :aria-label="cfg.createLabel ?? '创建'"><img v-if="icon('nav', 'create')" :src="icon('nav', 'create')" alt="" /><span v-else>创建</span></RouterLink>
        </ElTooltip>
        <ElTooltip content="导出全部匹配结果" placement="bottom">
          <button class="tool" type="button" aria-label="导出全部匹配结果" @click="exportAll"><img v-if="icon('nav', 'export')" :src="icon('nav', 'export')" alt="" /><span v-else>导出</span></button>
        </ElTooltip>
        <ElPopover trigger="click" placement="bottom-start" :width="200" :show-arrow="false">
          <template #reference>
            <button class="tool" type="button" aria-label="字段配置"><img v-if="icon('nav', 'field')" :src="icon('nav', 'field')" alt="" /><span v-else>字段</span></button>
          </template>
          <ul class="cols">
            <li v-for="c in cfg.columns" :key="c.key">
              <label><input type="checkbox" :checked="shown.includes(c.key)" :disabled="shown.length === 1 && shown.includes(c.key)" @change="toggleCol(c.key, ($event.target as HTMLInputElement).checked)" />{{ c.label }}</label>
            </li>
          </ul>
        </ElPopover>
        <ElTooltip content="切换行高" placement="bottom">
          <button class="tool" type="button" aria-label="切换行高" @click="nextDensity"><img v-if="icon('ui', 'action-filter')" :src="icon('ui', 'action-filter')" alt="" /><span v-else>行高</span></button>
        </ElTooltip>
        <slot name="tools" />
      </div>

      <div class="list__filters">
        <label v-for="f in pickedFilters" :key="f.key" class="filter">
          <span>{{ f.label }}</span>
          <ElSelect v-model="picks[f.key]" clearable size="default" class="filter__select" :aria-label="f.label" placeholder="全部">
            <ElOption v-for="o in f.options" :key="o" :value="o" :label="o" />
          </ElSelect>
        </label>
        <div class="list__search" role="search">
          <img v-if="icon('nav', 'search')" :src="icon('nav', 'search')" alt="" />
          <input v-model="q" type="search" :aria-label="cfg.searchPlaceholder ?? '搜索'" :placeholder="cfg.searchPlaceholder ?? '搜索'" />
        </div>
      </div>
    </div>

    <div class="tablewrap">
      <table class="table" :class="`is-${density}`">
        <caption class="sr-only">{{ cfg.title }}</caption>
        <thead>
          <tr>
            <th class="idx" scope="col">序号</th>
            <th v-for="c in columns" :key="c.key" scope="col" :style="colStyle(c)" :aria-sort="c.sortable ? ariaSort(c) : undefined">
              <button v-if="c.sortable" class="sortbtn" type="button" @click="toggleSort(c)">
                {{ c.label }}<i :class="sort?.key === c.key ? sort.dir : ''" aria-hidden="true" />
              </button>
              <template v-else>{{ c.label }}</template>
            </th>
            <th v-if="cfg.rowActions?.length" class="ops" scope="col">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in pageRows" :key="String(row[cfg.rowKey])">
            <td class="idx">{{ (page - 1) * pageSize + i + 1 }}</td>
            <td v-for="c in columns" :key="c.key" :style="colStyle(c)" :class="`k-${c.kind ?? 'text'}`">
              <template v-if="c.kind === 'tag'"><span class="status-tag" :class="cellTone(c, row)">{{ text(row, c) }}</span></template>
              <template v-else-if="c.kind === 'progress'">
                <span class="prog"><i><b :style="{ width: `${Math.round((Number(row[c.key]) || 0) * 100)}%` }" /></i>{{ text(row, c) }}</span>
              </template>
              <template v-else-if="c.kind === 'steps'">
                <ol class="steps">
                  <li v-for="s in (row[c.key] as Array<{ label: string; percent: number }>)" :key="s.label" :class="{ 'is-done': s.percent >= 100, 'is-part': s.percent > 0 && s.percent < 100 }">
                    <b>{{ s.percent }}%</b><span>{{ s.label }}</span>
                  </li>
                </ol>
              </template>
              <template v-else-if="c.kind === 'link' && c.to"><RouterLink class="link" :to="c.to(row)">{{ text(row, c) }}</RouterLink></template>
              <template v-else>{{ text(row, c) }}</template>
              <span v-if="c.badge && c.badge(row)" class="status-tag mark" :class="toneClass(c.badge(row)!.tone)">{{ c.badge(row)!.text }}</span>
            </td>
            <td v-if="cfg.rowActions?.length" class="ops">
              <template v-for="a in cfg.rowActions" :key="a.label">
                <template v-if="!a.show || a.show(row)">
                  <RouterLink v-if="a.to" class="act" :to="a.to(row)">{{ a.label }}</RouterLink>
                  <button v-else class="act" type="button" @click="a.run?.(row)">{{ a.label }}</button>
                </template>
              </template>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="!pageRows.length" class="empty">
        <img v-if="icon('ui', hasCondition ? 'empty-search' : 'empty-box')" :src="icon('ui', hasCondition ? 'empty-search' : 'empty-box')" alt="" />
        <p>{{ hasCondition ? '没有符合条件的记录' : (cfg.emptyText ?? `${cfg.title}暂无数据`) }}</p>
        <button v-if="hasCondition" class="act" type="button" @click="clearAll">清空条件</button>
      </div>
    </div>

    <footer class="pager">
      <span class="pager__total">{{ sorted.length }} 条记录</span>
      <div class="pager__nav" role="navigation" aria-label="分页">
        <button type="button" class="pg" :disabled="page <= 1" aria-label="上一页" @click="page--">上一页</button>
        <button v-for="n in pageNumbers" :key="n" type="button" class="pg" :class="{ 'is-active': n === page }" :aria-current="n === page ? 'page' : undefined" @click="page = n">{{ n }}</button>
        <button type="button" class="pg" :disabled="page >= pages" aria-label="下一页" @click="page++">下一页</button>
      </div>
      <ElSelect v-model="pageSize" size="default" class="pager__size" aria-label="每页条数">
        <ElOption v-for="n in [10, 20, 50, 100]" :key="n" :value="n" :label="`${n} 条/页`" />
      </ElSelect>
    </footer>
  </div>
</template>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  min-width: 0;
}

.list__chips-row {
  display: flex;
  align-items: center;
  min-width: 0;
}

.list__chips {
  display: flex;
  gap: var(--sp-2);
  overflow: hidden;
  flex: 1;
  min-width: 0;
}

.list__chips.is-measuring {
  visibility: hidden;
  position: absolute;
  width: 0;
}

.list__chips-select {
  width: 200px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  height: 36px;
  padding: 0 var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: var(--fs-aux);
  white-space: nowrap;
}

.chip span {
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.chip:hover {
  background: var(--zone);
}

.chip.is-active {
  background: var(--action-tint);
  border-color: var(--action);
  color: var(--action-press);
  font-weight: 600;
}

.chip.is-active span {
  color: var(--action-press);
}

.list__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  flex-wrap: nowrap;
}

.list__tools,
.list__filters {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  min-width: 0;
}

.tool {
  display: grid;
  place-items: center;
  min-width: 40px;
  height: 40px;
  padding: 0 var(--sp-2);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
  color: var(--ink);
  text-decoration: none;
  font-size: var(--fs-aux);
}

.tool img {
  width: 22px;
  height: 22px;
}

.tool:hover {
  background: var(--action-tint);
  border-color: var(--action-edge);
}

.tool--primary {
  background: var(--action-tint);
  border-color: var(--action);
}

.filter {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.filter__select {
  width: 128px;
}

.list__search {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  width: 260px;
  height: 40px;
  padding: 0 var(--sp-3);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
}

.list__search:focus-within {
  border-color: var(--ink-2);
}

.list__search img {
  width: 18px;
  height: 18px;
}

.list__search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  font-size: var(--fs-aux);
}

.cols {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  font-size: var(--fs-aux);
}

.cols label {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}

.tablewrap {
  position: relative;
  overflow: auto;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-3);
  box-shadow: var(--shadow-1);
  min-height: 160px;
}

.table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: var(--fs-aux);
}

.table th,
.table td {
  padding: 0 var(--sp-3);
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
  vertical-align: middle;
}

.table.is-compact td,
.table.is-compact th {
  height: 36px;
}

.table.is-normal td,
.table.is-normal th {
  height: 48px;
}

.table.is-loose td,
.table.is-loose th {
  height: 64px;
}

.table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
  text-align: left;
}

.table tbody tr:hover td {
  background: color-mix(in srgb, var(--action) 4%, white);
}

.idx {
  width: 56px;
  text-align: center !important;
  color: var(--ink-3);
}

.ops {
  position: sticky;
  right: 0;
  background: var(--surface);
  text-align: left;
  box-shadow: -1px 0 0 var(--line);
}

.table th.ops {
  background: var(--bg);
}

.sortbtn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: none;
  border: 0;
  padding: 0;
  font-weight: 600;
  color: inherit;
}

.sortbtn i {
  width: 0;
  height: 0;
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 5px solid var(--edge);
  opacity: 0.5;
}

.sortbtn i.asc {
  border-top: 0;
  border-bottom: 5px solid var(--ink);
  opacity: 1;
}

.sortbtn i.desc {
  opacity: 1;
  border-top-color: var(--ink);
}

.k-num {
  font-variant-numeric: tabular-nums;
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}

.act {
  background: none;
  border: 0;
  padding: 4px var(--sp-2);
  color: var(--action-press);
  font-size: var(--fs-aux);
  text-decoration: none;
  border-radius: var(--r-1);
}

.act:hover {
  background: var(--action-tint);
}

.mark {
  margin-left: var(--sp-2);
  height: 20px;
}

.prog {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  font-variant-numeric: tabular-nums;
}

.prog i {
  width: 96px;
  height: 6px;
  border-radius: 3px;
  background: var(--zone);
  overflow: hidden;
}

.prog b {
  display: block;
  height: 100%;
  background: var(--action);
}

.steps {
  display: flex;
  gap: var(--sp-3);
  list-style: none;
  margin: 0;
  padding: var(--sp-2) 0;
}

.steps li {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 56px;
}

.steps b {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 2px solid var(--line);
  font-size: var(--fs-mini);
  font-weight: 600;
  color: var(--ink-2);
}

.steps li.is-part b {
  border-color: var(--action);
  color: var(--action-press);
}

.steps li.is-done b {
  border-color: var(--success);
  color: var(--success-ink);
  background: var(--success-tint);
}

.steps span {
  font-size: var(--fs-mini);
  color: var(--ink-2);
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-8) 0;
  color: var(--ink-2);
}

.empty img {
  width: 96px;
  height: 96px;
}

.empty p {
  margin: 0;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--sp-4);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.pager__nav {
  display: flex;
  gap: var(--sp-1);
}

.pg {
  min-width: 36px;
  height: 36px;
  padding: 0 var(--sp-2);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
  font-size: var(--fs-aux);
}

.pg:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pg.is-active {
  background: var(--action-tint);
  border-color: var(--action);
  color: var(--action-press);
  font-weight: 600;
}

.pager__size {
  width: 120px;
}

@media (max-width: 1279px) {
  .list__search {
    width: 200px;
  }
}
</style>
