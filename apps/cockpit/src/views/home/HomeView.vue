<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { icon } from '../../composables/icons'
import { DEFECTS } from '../../data/defects'
import ListPage from '../../framework/ListPage.vue'
import Section from '../../framework/Section.vue'
import type { Column, ListConfig } from '../../framework/types'
import { useMesStore } from '../../stores/mes'

const mes = useMesStore()
const router = useRouter()
const R = computed(() => mes.rules)

/* ---------- 生产总览：四项指标，每项只对应一种明确范围 ---------- */
const kpis = computed(() => {
  const o = R.value.overview()
  return [
    { label: '在制工单', value: o.inProgress, unit: '单', to: { path: '/production/orders', query: { status: '进行中' } } },
    { label: '待开工', value: o.waiting, unit: '单', to: { path: '/production/orders', query: { status: '待开工' } } },
    { label: '待检验', value: o.toInspect, unit: '单', to: { path: '/production/orders', query: { status: '待检验' } } },
    { label: '未关闭异常', value: o.openExceptions, unit: '项', to: { path: '/quality/exceptions' } },
  ]
})

/* ---------- 工位任务卡：任务数、计划数、良品数、不良品数、进度，都由工序与报工记录算出 ---------- */
const cards = computed(() =>
  mes.data.workstations.map((s) => {
    const active = new Set(mes.data.workOrders.filter((w) => ['待开工', '进行中'].includes(w.status)).map((w) => w.id))
    const ops = mes.data.operations.filter((o) => o.workstationId === s.id && active.has(o.workOrderId))
    const open = ops.filter((o) => o.status !== '已完成')
    const done = ops.filter((o) => o.status === '已完成')
    const bad = DEFECTS.filter((d) => d.stationId === s.id && active.has(d.workOrderId)).reduce((n, d) => n + d.qty, 0)
    return {
      id: s.id,
      name: s.name,
      status: R.value.stationStatus(s),
      tasks: open.length,
      plan: ops.reduce((n, o) => n + o.plannedQty, 0),
      good: ops.reduce((n, o) => n + o.reportedQty, 0),
      bad,
      percent: ops.length ? Math.round((done.length / ops.length) * 100) : 0,
      hasOps: ops.length > 0,
    }
  }),
)
const statusTone: Record<string, string> = { 运行: 'status-tag--run', 空闲: 'status-tag--idle', 维护: 'status-tag--maint', 故障: 'status-tag--fault' }

/* ---------- 工单进度报表：状态筛选标签沿用截图里的分法 ---------- */
const bucketOf = (w: (typeof mes.data.workOrders)[number]) => {
  if (w.status === '已完成') return '已完成'
  const d = R.value.delay(w, mes.today)
  if (d?.kind === '逾期') return '超期未完工'
  const days = (Date.parse(w.planEnd) - Date.parse(mes.today)) / 86400000
  if (w.status !== '草稿' && days >= 0 && days <= 3) return '三天内到期'
  if (w.status === '进行中' || w.status === '待检验') return '执行中'
  return '未开始'
}
const rows = computed(() =>
  mes.data.workOrders.map((w) => {
    const p = R.value.progress(w)
    const d = R.value.delay(w, mes.today)
    return {
      id: w.id,
      machineNo: w.machineNo,
      status: w.status,
      bucket: bucketOf(w),
      progress: p.total ? p.done / p.total : 0,
      progressText: p.total ? `${p.done}/${p.total} 道` : '未下达',
      planStart: w.planStart,
      planEnd: w.planEnd,
      delay: d ? `${d.kind}${d.days}天` : '',
    }
  }),
)
type Row = (typeof rows.value)[number]
const columns: Column<Row>[] = [
  { key: 'id', label: '工单编号', kind: 'link', width: 120, to: (r) => `/production/orders/${r.id}`, badge: (r) => (r.delay ? { text: '延期', tone: 'fault' } : null) },
  { key: 'machineNo', label: '整机编号', width: 150 },
  { key: 'status', label: '状态', kind: 'tag', width: 100, tones: { 草稿: 'idle', 待开工: 'info', 进行中: 'run', 待检验: 'maint', 已完成: 'run' } },
  { key: 'progress', label: '完成工序', kind: 'progress', width: 200, format: (r) => r.progressText },
  { key: 'planStart', label: '计划开始', width: 120 },
  { key: 'planEnd', label: '计划结束', width: 120 },
  { key: 'delay', label: '延期情况', width: 140 },
]
const config = computed<ListConfig<Row>>(() => ({
  id: 'home-progress',
  title: '工单进度报表',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'bucket',
  statusOrder: ['未开始', '执行中', '三天内到期', '超期未完工', '已完成'],
  searchKeys: ['id', 'machineNo'],
  searchPlaceholder: '搜工单号或整机编号',
  rowActions: [{ label: '查看', to: (r) => `/production/orders/${r.id}` }],
  pageSize: 10,
}))

/* ---------- 快捷入口与待办 ---------- */
const quick = [
  { label: '工单', icon: 'order', to: '/production/orders' },
  { label: '任务', icon: 'task', to: '/production/tasks' },
  { label: '报工', icon: 'report-work', to: '/production/reports' },
  { label: '物料齐套', icon: 'bom', to: '/stock/kitting' },
  { label: '工序质检', icon: 'inspect', to: '/quality/inspections' },
  { label: '车间孪生', icon: 'twin', to: '/twin' },
]
const todos = computed(() => {
  const r = R.value
  const wos = mes.data.workOrders
  const delayed = wos.filter((w) => r.delay(w, mes.today)).length
  const short = wos
    .filter((w) => ['待开工', '进行中'].includes(w.status))
    .filter((w) => {
      const next = r.opsOf(w.id).find((o) => o.status === '未开始')
      return next ? r.missing(next.id).length > 0 : false
    }).length
  return [
    { label: '延期工单', n: delayed, unit: '单', to: '/production/orders' },
    { label: '下一道缺料', n: short, unit: '单', to: '/stock/kitting' },
    { label: '待检验', n: r.overview().toInspect, unit: '单', to: '/quality/inspections' },
    { label: '未关闭异常', n: r.overview().openExceptions, unit: '项', to: '/quality/exceptions' },
  ]
})
</script>

<template>
  <div class="home">
    <ul class="home__kpis" aria-label="生产总览">
      <li v-for="k in kpis" :key="k.label">
        <button type="button" class="kpi" @click="router.push(k.to)">
          <span class="kpi__label">{{ k.label }}</span>
          <span class="kpi__value"><strong>{{ k.value }}</strong><span>{{ k.unit }}</span></span>
        </button>
      </li>
    </ul>

    <div class="home__grid">
      <div class="home__main">
        <Section title="工序任务">
          <ul class="cards">
            <li v-for="c in cards" :key="c.id" class="tcard">
              <div class="tcard__head">
                <span class="tcard__name">{{ c.name }}</span>
                <span class="status-tag" :class="statusTone[c.status]">{{ c.status }}</span>
              </div>
              <div class="tcard__body">
                <div class="tcard__big"><strong>{{ c.tasks }}</strong><span>生产任务数</span></div>
                <dl class="tcard__kv">
                  <div><dt>计划数</dt><dd>{{ c.plan }}</dd></div>
                  <div><dt>良品数</dt><dd>{{ c.good }}</dd></div>
                  <div><dt>不良品数</dt><dd :class="{ 'is-bad': c.bad > 0 }">{{ c.bad }}</dd></div>
                </dl>
              </div>
              <div class="tcard__prog">
                <span>进度</span>
                <i><b :style="{ width: `${c.percent}%` }" /></i>
                <span>{{ c.hasOps ? `${c.percent}%` : '无任务' }}</span>
              </div>
            </li>
          </ul>
        </Section>

        <section class="module" aria-label="工单进度报表">
          <h2 class="module__title">工单进度报表</h2>
          <ListPage :config="config" />
        </section>
      </div>

      <aside class="home__side">
        <Section title="快捷入口">
          <ul class="quick">
            <li v-for="q in quick" :key="q.label">
              <RouterLink :to="q.to" class="quick__item">
                <img v-if="icon('nav', q.icon)" :src="icon('nav', q.icon)" alt="" />
                <span>{{ q.label }}</span>
              </RouterLink>
            </li>
          </ul>
        </Section>
        <Section title="待办事项">
          <ul class="todos">
            <li v-for="t in todos" :key="t.label">
              <RouterLink :to="t.to" class="todo">
                <span class="todo__label">{{ t.label }}</span>
                <span class="todo__n" :class="{ 'is-zero': t.n === 0 }"><strong>{{ t.n }}</strong>{{ t.unit }}</span>
              </RouterLink>
            </li>
          </ul>
        </Section>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.home__kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--sp-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.kpi {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  padding: var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-3);
  box-shadow: var(--shadow-1);
  line-height: 1.3;
}

.kpi:hover {
  border-color: var(--action-edge);
  box-shadow: var(--shadow-2);
}

.kpi__label {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.kpi__value {
  display: flex;
  align-items: baseline;
  gap: var(--sp-1);
  margin-top: var(--sp-1);
}

.kpi__value strong {
  font-size: 32px;
  font-weight: 700;
}

.kpi__value span {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.home__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: var(--sp-4);
  align-items: start;
}

.home__main,
.home__side {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.module__title {
  margin-bottom: var(--sp-2);
}

.cards {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-3);
}

.tcard {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  padding: var(--sp-3);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
}

.tcard__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
}

.tcard__name {
  font-weight: 600;
  white-space: nowrap;
}

.tcard__body {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}

.tcard__big {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 88px;
}

.tcard__big strong {
  font-size: 32px;
  line-height: 1.1;
}

.tcard__big span {
  font-size: var(--fs-mini);
  color: var(--ink-2);
}

.tcard__kv {
  flex: 1;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--fs-aux);
}

.tcard__kv div {
  display: flex;
  justify-content: space-between;
  gap: var(--sp-2);
}

.tcard__kv dt {
  color: var(--ink-2);
}

.tcard__kv dd {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.tcard__kv dd.is-bad {
  color: var(--danger-ink);
}

.tcard__prog {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-mini);
  color: var(--ink-2);
}

.tcard__prog i {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--zone);
  overflow: hidden;
}

.tcard__prog b {
  display: block;
  height: 100%;
  background: var(--action);
}

.quick {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-2);
}

.quick__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: var(--sp-2) 0;
  border-radius: var(--r-2);
  color: var(--ink);
  text-decoration: none;
  font-size: var(--fs-aux);
}

.quick__item:hover {
  background: var(--action-tint);
}

.quick__item img {
  width: 32px;
  height: 32px;
}

.todos {
  list-style: none;
  margin: 0;
  padding: 0;
}

.todo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--sp-2) var(--sp-1);
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  text-decoration: none;
  font-size: var(--fs-aux);
}

li:last-child .todo {
  border-bottom: 0;
}

.todo:hover {
  background: var(--action-tint);
}

.todo__n {
  color: var(--danger-ink);
  font-variant-numeric: tabular-nums;
}

.todo__n.is-zero {
  color: var(--ink-3);
}

.todo__n strong {
  font-size: var(--fs-body);
  margin-right: 2px;
}

@media (max-width: 1279px) {
  .home__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .home__kpis,
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
