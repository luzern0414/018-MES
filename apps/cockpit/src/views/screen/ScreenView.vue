<script setup lang="ts">
import { computed } from 'vue'
import ChartHost from '../../framework/ChartHost.vue'
import { font, palette } from '../../composables/chartTheme'
import { DEFECTS } from '../../data/defects'
import { STATION_SHORT } from '../../data/mes'
import { useMesStore } from '../../stores/mes'

/* 工厂大屏：全局看板。所有数字由 MES 记录与规则算出，没有任何自带的趋势 */
const mes = useMesStore()
const R = computed(() => mes.rules)

const kpis = computed(() => {
  const o = R.value.overview()
  const month = mes.today.slice(0, 7)
  const doneThisMonth = mes.data.reports.filter((r) => r.at.startsWith(month)).length
  const bad = DEFECTS.reduce((n, d) => n + d.qty, 0)
  return [
    { label: '在制工单', value: o.inProgress, unit: '单' },
    { label: '待开工', value: o.waiting, unit: '单' },
    { label: '待检验', value: o.toInspect, unit: '单' },
    { label: '未关闭异常', value: o.openExceptions, unit: '项' },
    { label: '本月完成工序', value: doneThisMonth, unit: '道' },
    { label: '不良品总数', value: bad, unit: '件' },
  ]
})

const stationTone: Record<string, string> = { 运行: 'status-tag--run', 空闲: 'status-tag--idle', 维护: 'status-tag--maint', 故障: 'status-tag--fault' }
const stations = computed(() =>
  mes.data.workstations.map((s) => {
    const occ = R.value.occupancy(s)
    const loc = mes.data.workOrders.map((w) => ({ w, l: R.value.location(w) })).find((x) => x.l?.stationId === s.id)
    return {
      id: s.id,
      name: s.name,
      status: R.value.stationStatus(s),
      team: R.value.teamName(s.team),
      machine: occ && occ.state !== '计划占用' ? occ.wo.machineNo : (loc?.w.machineNo ?? '—'),
      task: occ?.op ? `${occ.state === '计划占用' ? '计划 ' : ''}第${occ.op.stepNo}道 ${occ.op.name}` : '无任务',
      ex: R.value.openEx().filter((e) => e.workstationId === s.id).length,
    }
  }),
)

/* 工单进度：完成工序数除以工序总数，没有工序的草稿工单不画 */
const progress = computed(() =>
  mes.data.workOrders
    .filter((w) => w.status !== '草稿')
    .map((w) => {
      const p = R.value.progress(w)
      return { no: w.machineNo, done: p.done, total: p.total, status: w.status }
    }),
)
const progressOption = computed(() => {
  const c = palette()
  const list = progress.value
  return {
    animation: false,
    textStyle: { fontFamily: font, fontSize: 14 },
    grid: { left: 8, right: 56, top: 4, bottom: 4, containLabel: true },
    xAxis: { type: 'value', max: 100, show: false },
    yAxis: { type: 'category', inverse: true, data: list.map((x) => x.no), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: c.ink, fontSize: 14 } },
    tooltip: { trigger: 'item', confine: true, formatter: (p: { dataIndex: number }) => `${list[p.dataIndex].no}<br/>已完成 ${list[p.dataIndex].done}/${list[p.dataIndex].total} 道` },
    series: [
      {
        type: 'bar',
        barWidth: 14,
        data: list.map((x) => ({ value: x.total ? Math.round((x.done / x.total) * 100) : 0, itemStyle: { color: x.status === '已完成' ? c.success : x.status === '待检验' ? c.warning : c.action, borderRadius: 4 } })),
        showBackground: true,
        backgroundStyle: { color: c.zone, borderRadius: 4 },
        label: { show: true, position: 'right', color: c.ink, fontSize: 14, formatter: (p: { dataIndex: number }) => `${list[p.dataIndex].done}/${list[p.dataIndex].total}` },
      },
    ],
  }
})

/* 不良品项分布：按数量降序 */
const defects = computed(() => {
  const m = new Map<string, number>()
  DEFECTS.forEach((d) => m.set(d.item, (m.get(d.item) ?? 0) + d.qty))
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([item, qty]) => ({ item, qty }))
})
const defectOption = computed(() => {
  const c = palette()
  const list = defects.value
  return {
    animation: false,
    textStyle: { fontFamily: font, fontSize: 14 },
    grid: { left: 8, right: 40, top: 4, bottom: 4, containLabel: true },
    xAxis: { type: 'value', show: false },
    yAxis: { type: 'category', inverse: true, data: list.map((x) => x.item), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: c.ink, fontSize: 14 } },
    tooltip: { trigger: 'item', confine: true, formatter: (p: { dataIndex: number }) => `${list[p.dataIndex].item}<br/>${list[p.dataIndex].qty} 件` },
    series: [{ type: 'bar', barWidth: 14, data: list.map((x) => ({ value: x.qty, itemStyle: { color: c.actionEdge, borderRadius: 4 } })), label: { show: true, position: 'right', color: c.ink, fontSize: 14 } }],
  }
})

const shortage = computed(() =>
  mes.data.workOrders
    .filter((w) => ['待开工', '进行中'].includes(w.status))
    .flatMap((w) => {
      const next = R.value.opsOf(w.id).find((o) => o.status === '未开始')
      return next ? R.value.missing(next.id).map((name) => ({ key: `${w.id}${name}`, machine: w.machineNo, step: `第${next.stepNo}道`, name, station: STATION_SHORT[next.workstationId ?? ''] ?? '—' })) : []
    }),
)
const events = computed(() => [...mes.data.events].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 8))
</script>

<template>
  <div class="screen">
    <ul class="kpis" aria-label="生产总览">
      <li v-for="k in kpis" :key="k.label">
        <span class="kpis__label">{{ k.label }}</span>
        <span class="kpis__value"><strong>{{ k.value }}</strong>{{ k.unit }}</span>
      </li>
    </ul>

    <div class="grid">
      <section class="module col-a" aria-label="工位状态">
        <h2 class="module__title">工位状态</h2>
        <div class="card">
          <ul class="stations">
            <li v-for="s in stations" :key="s.id">
              <div class="st__head"><span>{{ s.name }}</span><span class="status-tag" :class="stationTone[s.status]">{{ s.status }}</span></div>
              <dl>
                <div><dt>班组</dt><dd>{{ s.team }}</dd></div>
                <div><dt>整机</dt><dd>{{ s.machine }}</dd></div>
                <div><dt>当前任务</dt><dd>{{ s.task }}</dd></div>
                <div><dt>未关闭异常</dt><dd :class="{ 'is-bad': s.ex }">{{ s.ex }}</dd></div>
              </dl>
            </li>
          </ul>
        </div>
      </section>

      <section class="module col-b" aria-label="工单进度">
        <h2 class="module__title">工单进度</h2>
        <div class="card chart">
          <ChartHost :option="progressOption" label="各工单已完成工序数占工序总数的条形图" />
          <table class="sr-only">
            <caption>各工单完成工序数</caption>
            <tbody>
              <tr v-for="p in progress" :key="p.no"><th scope="row">{{ p.no }}</th><td>{{ p.done }}/{{ p.total }}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="module col-c" aria-label="不良品项分布">
        <h2 class="module__title">不良品项分布</h2>
        <div class="card chart">
          <ChartHost :option="defectOption" label="不良品项数量条形图" />
          <table class="sr-only">
            <caption>不良品项数量，单位件</caption>
            <tbody>
              <tr v-for="d in defects" :key="d.item"><th scope="row">{{ d.item }}</th><td>{{ d.qty }}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="module col-d" aria-label="物料缺口">
        <h2 class="module__title">物料缺口</h2>
        <div class="card list">
          <table v-if="shortage.length">
            <thead><tr><th scope="col" class="l">整机</th><th scope="col">工序</th><th scope="col">工位</th><th scope="col">缺少</th></tr></thead>
            <tbody>
              <tr v-for="s in shortage" :key="s.key"><td class="l">{{ s.machine }}</td><td>{{ s.step }}</td><td>{{ s.station }}</td><td class="bad">{{ s.name }}</td></tr>
            </tbody>
          </table>
          <p v-else class="none">下一道工序的物料都已齐套</p>
        </div>
      </section>

      <section class="module col-e" aria-label="近期记录">
        <h2 class="module__title">近期记录</h2>
        <div class="card list">
          <table>
            <thead><tr><th scope="col" class="l">时间</th><th scope="col" class="l">整机</th><th scope="col" class="l">动作</th></tr></thead>
            <tbody>
              <tr v-for="e in events" :key="e.id"><td class="l">{{ e.at.slice(5) }}</td><td class="l">{{ e.machineNo || '—' }}</td><td class="l wrap">{{ e.action }}　{{ e.detail }}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.screen {
  position: absolute;
  inset: 0;
  overflow: auto;
  padding: var(--sp-4) var(--sp-6) var(--sp-6);
  background: linear-gradient(to bottom, var(--scene-top), var(--scene-bottom));
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.kpis {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: var(--sp-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.kpis li {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--sp-3) var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-3);
  box-shadow: var(--shadow-1);
}

.kpis__label {
  font-size: var(--fs-body);
  color: var(--ink-2);
}

.kpis__value {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.kpis__value strong {
  font-size: 40px;
  font-weight: 700;
  color: var(--ink);
  margin-right: var(--sp-1);
}

.grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  grid-template-areas:
    'a b c'
    'a d e';
  gap: var(--sp-4);
  align-items: start;
}

.col-a { grid-area: a; }
.col-b { grid-area: b; }
.col-c { grid-area: c; }
.col-d { grid-area: d; }
.col-e { grid-area: e; }

.module {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  min-width: 0;
}

.chart {
  height: 220px;
  padding: var(--sp-3);
}

.stations {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-3);
}

.stations li {
  padding: var(--sp-3);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
}

.st__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  font-weight: 600;
  margin-bottom: var(--sp-2);
}

.stations dl {
  margin: 0;
  font-size: var(--fs-aux);
}

.stations dl div {
  display: flex;
  justify-content: space-between;
  gap: var(--sp-2);
  padding: 2px 0;
}

.stations dt {
  flex: none;
  color: var(--ink-2);
}

.stations dd {
  margin: 0;
  text-align: right;
}

.stations dd.is-bad {
  color: var(--danger-ink);
  font-weight: 600;
}

.list {
  padding: var(--sp-2) var(--sp-3);
}

.list table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-aux);
}

.list th,
.list td {
  padding: var(--sp-2) var(--sp-1);
  text-align: center;
  white-space: nowrap;
  border-bottom: 1px solid var(--line);
}

.list th {
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
}

.list tbody tr:last-child td {
  border-bottom: 0;
}

.l {
  text-align: left !important;
}

.list td.wrap {
  white-space: normal;
}

.bad {
  color: var(--danger-ink);
  font-weight: 600;
}

.none {
  margin: 0;
  padding: var(--sp-4) 0;
  text-align: center;
  color: var(--ink-2);
}

@media (max-width: 1439px) {
  .grid {
    grid-template-columns: 1fr 1fr;
    grid-template-areas:
      'a a'
      'b c'
      'd e';
  }

  .stations {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1279px) {
  .kpis {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .grid {
    grid-template-columns: 1fr;
    grid-template-areas: 'a' 'b' 'c' 'd' 'e';
  }

  .stations {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
