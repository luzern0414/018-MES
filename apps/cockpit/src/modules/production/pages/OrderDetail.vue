<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { STATION_SHORT, type InspState, type Operation } from '../../../data/mes'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import KeyValues, { type KeyValue } from '../components/KeyValues.vue'
import Metric from '../components/Metric.vue'
import ReasonList from '../components/ReasonList.vue'
import { OP_TONE, PRIORITY_TONE, WO_TONE, opTitle, qtyText, traceUnit } from '../data'
import '../production.css'

const route = useRoute()
const mes = useMesStore()
const R = computed(() => mes.rules)

const id = computed(() => String(route.params.id))
const w = computed(() => mes.data.workOrders.find((x) => x.id === id.value))
const ops = computed(() => R.value.opsOf(id.value))
const product = computed(() => mes.data.products.find((p) => p.id === w.value?.productId)?.name ?? '—')

/* ---------- 基本信息 ---------- */
const delay = computed(() => (w.value ? R.value.delay(w.value, mes.today) : null))
const info = computed<KeyValue[]>(() => {
  const x = w.value
  if (!x) return []
  const snap = x.snapshot
  return [
    { label: '工单号', text: x.id },
    { label: '整机编号', text: x.machineNo },
    { label: '产品名称', text: product.value },
    { label: '状态', text: x.status, tone: WO_TONE[x.status] },
    { label: '优先级', text: x.priority, tone: PRIORITY_TONE[x.priority] },
    { label: '计划数', text: `${x.qty} 件` },
    { label: '计划开始', text: x.planStart },
    { label: '计划结束', text: x.planEnd },
    delay.value ? { label: '延期标记', text: `${delay.value.kind} ${delay.value.days} 天`, tone: 'fault' as const } : { label: '延期标记', text: '无' },
    { label: '采用的工艺路线', text: snap ? `${snap.route.name} 版本 ${snap.routeVersion}` : '未下达' },
    { label: '采用的检验模板', text: snap ? `${snap.template.name} 版本 ${snap.templateVersion}` : '未下达' },
    { label: '下单时间', text: x.createdAt },
    ...(x.completedAt ? [{ label: '完工时间', text: x.completedAt }] : []),
  ]
})

/* ---------- 工序操作：开工与恢复被拒时，不满足的条件逐条显示在该工序下方 ---------- */
const rejects = reactive<Record<string, string[]>>({})
const clearRejects = () => Object.keys(rejects).forEach((k) => delete rejects[k])
watch(id, clearRejects)

function startOp(o: Operation) {
  const errs = mes.start(o.id)
  if (errs.length) {
    rejects[o.id] = errs
    return
  }
  clearRejects()
  ElMessage.success(`第${o.stepNo}道工序已开工`)
}
function resumeOp(o: Operation) {
  const errs = mes.resume(o.id)
  if (errs.length) {
    rejects[o.id] = errs
    return
  }
  clearRejects()
  ElMessage.success(`第${o.stepNo}道工序已恢复`)
}
const here = computed(() => `/production/orders/${id.value}`)
const stationShort = (o: Operation) => (o.workstationId ? (STATION_SHORT[o.workstationId] ?? o.workstationId) : '—')
const teamOf = (o: Operation) => {
  const s = R.value.station(o.workstationId)
  return s ? R.value.teamName(s.team) : '—'
}

/* ---------- 物料齐套 ---------- */
const materials = computed(() => R.value.shortage(id.value))
const matStats = computed(() => ({
  total: materials.value.length,
  done: materials.value.filter((m) => m.remain === 0).length,
  wait: materials.value.filter((m) => m.remain > 0 && m.gap === 0).length,
  gap: materials.value.filter((m) => m.gap > 0).length,
}))
const pending = computed(() => materials.value.filter((m) => m.remain > 0))

/* ---------- 检验 ---------- */
const INSP_TONE: Record<InspState, 'info' | 'maint' | 'run' | 'fault'> = { 待检: 'info', 检验中: 'maint', 合格: 'run', 不合格: 'fault' }
const inspState = computed(() => (w.value ? R.value.inspectionState(w.value) : null))
const inspections = computed(() =>
  mes.data.inspections
    .filter((i) => i.workOrderId === id.value)
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((i) => ({
      ...i,
      stepName: ops.value.find((o) => o.stepNo === i.stepNo)?.name ?? '',
      text: i.readings.map((r) => `${r.name} ${r.value} ${r.unit} ${r.result}`).join('，'),
    })),
)

/* ---------- 未关闭异常 ---------- */
const exceptions = computed(() => R.value.openEx().filter((e) => e.workOrderId === id.value))

/* ---------- 确认完工：缺项逐条列出 ---------- */
const gaps = computed(() => (w.value ? R.value.completionGaps(id.value) : []))
const canComplete = computed(() => !!w.value && ['进行中', '待检验'].includes(w.value.status))
const completeErrors = ref<string[]>([])
watch(id, () => (completeErrors.value = []))
async function complete() {
  completeErrors.value = []
  if (gaps.value.length) {
    completeErrors.value = [...gaps.value]
    return
  }
  try {
    await ElMessageBox.confirm(`确认工单 ${id.value} 完工`, '确认完工', { confirmButtonText: '确认完工', cancelButtonText: '取消', center: true })
  } catch {
    return
  }
  const errs = mes.complete(id.value)
  if (errs.length) {
    completeErrors.value = errs
    return
  }
  ElMessage.success('工单已完工')
}

/* ---------- 追溯时间线 ---------- */
const timeline = computed(() => (w.value ? R.value.timeline(w.value.machineNo) : []))
const showAll = ref(false)
const LIMIT = 10
const events = computed(() => (showAll.value ? timeline.value : timeline.value.slice(0, LIMIT)))
</script>

<template>
  <DetailLayout v-if="w" :title="`工单 ${w.id}`" back-to="/production/orders">
    <template #actions>
      <template v-if="w.status === '草稿'">
        <Btn :to="`/production/orders/${w.id}/edit`">编辑</Btn>
        <Btn primary :to="`/production/orders/${w.id}/release`">下达</Btn>
      </template>
    </template>

    <Section title="基本信息"><KeyValues :items="info" /></Section>

    <Section title="工序">
      <p v-if="!ops.length" class="pd-empty">工单未下达，暂无工序</p>
      <div v-else class="pd-wrap">
        <table class="pd-table">
          <caption class="sr-only">工序</caption>
          <thead>
            <tr>
              <th scope="col">序号</th>
              <th scope="col">工序名称</th>
              <th scope="col">工位</th>
              <th scope="col">班组</th>
              <th scope="col">状态</th>
              <th scope="col" class="num">已报数/计划数</th>
              <th scope="col">开工时间</th>
              <th scope="col">暂停原因</th>
              <th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="o in ops" :key="o.id">
              <tr>
                <td>第{{ o.stepNo }}道</td>
                <td>{{ o.name }}</td>
                <td>{{ stationShort(o) }}</td>
                <td>{{ teamOf(o) }}</td>
                <td><span class="status-tag" :class="`status-tag--${OP_TONE[o.status]}`">{{ o.status }}</span></td>
                <td class="num">{{ qtyText(o) }}</td>
                <td>{{ o.startedAt || '—' }}</td>
                <td>{{ o.pauseReason || '—' }}</td>
                <td class="ops">
                  <button v-if="o.status === '未开始'" class="pd-act" type="button" :aria-label="`开工第${o.stepNo}道工序`" @click="startOp(o)">开工</button>
                  <RouterLink v-if="o.status === '进行中'" class="pd-act" :to="{ path: `/production/tasks/${o.id}/pause`, query: { back: here } }" :aria-label="`暂停第${o.stepNo}道工序`">暂停</RouterLink>
                  <button v-if="o.status === '已暂停'" class="pd-act" type="button" :aria-label="`恢复第${o.stepNo}道工序`" @click="resumeOp(o)">恢复</button>
                  <RouterLink v-if="o.status === '进行中'" class="pd-act" :to="{ path: `/production/tasks/${o.id}/report`, query: { back: here } }" :aria-label="`报工第${o.stepNo}道工序`">报工</RouterLink>
                </td>
              </tr>
              <tr v-if="rejects[o.id]" class="pd-sub">
                <td colspan="9"><ReasonList :items="rejects[o.id]" :label="`${opTitle(o)}未满足的条件`" /></td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </Section>

    <Section title="物料齐套">
      <p v-if="!materials.length" class="pd-empty">没有物料需求</p>
      <template v-else>
        <div class="pd-stats">
          <Metric flat :value="matStats.total" name="物料" unit="项" />
          <Metric flat :value="matStats.done" name="已领齐" unit="项" />
          <Metric flat :value="matStats.wait" name="待领料" unit="项" />
          <Metric flat :value="matStats.gap" name="有缺口" unit="项" />
        </div>
        <p v-if="!pending.length" class="pd-empty">物料已全部领齐</p>
        <div v-else class="pd-wrap">
          <table class="pd-table">
            <caption class="sr-only">待领料物料</caption>
            <thead>
              <tr>
                <th scope="col">物料名称</th>
                <th scope="col">追溯单位</th>
                <th scope="col">单位</th>
                <th scope="col" class="num">需求量</th>
                <th scope="col" class="num">已领量</th>
                <th scope="col" class="num">可用库存</th>
                <th scope="col" class="num">缺口</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in pending" :key="m.materialId">
                <td>{{ m.name }}<span v-if="m.keyPart" class="status-tag status-tag--info tag-gap">关键件</span></td>
                <td>{{ traceUnit(m.materialId) }}</td>
                <td>{{ m.unit }}</td>
                <td class="num">{{ m.need }}</td>
                <td class="num">{{ m.got }}</td>
                <td class="num">{{ m.available }}</td>
                <td class="num">{{ m.gap }}</td>
                <td class="ops"><RouterLink class="pd-act" to="/stock/kitting" :aria-label="`领料${m.name}`">领料</RouterLink></td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </Section>

    <Section title="检验">
      <div class="pd-row">
        <span>检验状态</span>
        <span v-if="inspState" class="status-tag" :class="`status-tag--${INSP_TONE[inspState]}`">{{ inspState }}</span>
        <span v-else>—</span>
        <Btn to="/quality/inspections">进入工序质检</Btn>
      </div>
      <p v-if="!inspections.length" class="pd-empty">暂无检验记录</p>
      <div v-else class="pd-wrap tl-gap">
        <table class="pd-table">
          <caption class="sr-only">检验记录</caption>
          <thead>
            <tr>
              <th scope="col">记录编号</th>
              <th scope="col">工序</th>
              <th scope="col">结果</th>
              <th scope="col">读数</th>
              <th scope="col">检验人</th>
              <th scope="col">检验时间</th>
              <th scope="col">复检原记录</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="i in inspections" :key="i.id">
              <td>{{ i.id }}</td>
              <td>第{{ i.stepNo }}道 {{ i.stepName }}</td>
              <td><span class="status-tag" :class="i.result === '合格' ? 'status-tag--run' : 'status-tag--fault'">{{ i.result }}</span></td>
              <td class="wrap">{{ i.text }}</td>
              <td>{{ i.byRole }}</td>
              <td>{{ i.at }}</td>
              <td>{{ i.parentId || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Section>

    <Section title="未关闭异常">
      <p v-if="!exceptions.length" class="pd-empty">没有未关闭异常</p>
      <div v-else class="pd-wrap">
        <table class="pd-table">
          <caption class="sr-only">未关闭异常</caption>
          <thead>
            <tr>
              <th scope="col">异常编号</th>
              <th scope="col">类型</th>
              <th scope="col">问题</th>
              <th scope="col">影响</th>
              <th scope="col">阻断</th>
              <th scope="col">状态</th>
              <th scope="col">工位</th>
              <th scope="col">处理人</th>
              <th scope="col">登记时间</th>
              <th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in exceptions" :key="e.id">
              <td>{{ e.id }}</td>
              <td>{{ e.kind }}</td>
              <td class="wrap">{{ e.description }}</td>
              <td class="wrap">{{ e.impact }}</td>
              <td><span class="status-tag" :class="e.blocking ? 'status-tag--fault' : 'status-tag--idle'">{{ e.blocking ? '阻断' : '不阻断' }}</span></td>
              <td>{{ e.status }}</td>
              <td>{{ STATION_SHORT[e.workstationId] ?? '—' }}</td>
              <td>{{ e.handler }}</td>
              <td>{{ e.createdAt }}</td>
              <td class="ops"><RouterLink class="pd-act" to="/quality/exceptions" :aria-label="`处理异常${e.id}`">处理</RouterLink></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Section>

    <Section title="确认完工">
      <p v-if="w.status === '已完成'" class="pd-empty">工单已完成，完成时间 {{ w.completedAt }}</p>
      <p v-else-if="!canComplete" class="pd-empty">工单{{ w.status }}，还不能完工</p>
      <template v-else>
        <ReasonList v-if="gaps.length" :items="gaps" label="完工缺项" />
        <p v-else class="pd-empty">必需工序已完成，必检项合格，阻断异常已关闭</p>
        <ReasonList v-if="completeErrors.length && !gaps.length" :items="completeErrors" label="完工失败原因" />
        <div class="pd-foot"><Btn primary @click="complete">确认完工</Btn></div>
      </template>
    </Section>

    <Section title="追溯时间线">
      <p v-if="!timeline.length" class="pd-empty">该整机暂无追溯记录</p>
      <template v-else>
        <ol class="tl">
          <li v-for="e in events" :key="e.id">
            <time>{{ e.at }}</time>
            <div>
              <b>{{ e.action }}</b>
              <span>{{ e.objectType }} {{ e.objectId }}</span>
              <span v-if="e.detail">{{ e.detail }}</span>
              <em>{{ e.actor }}</em>
            </div>
          </li>
        </ol>
        <div v-if="timeline.length > LIMIT" class="pd-foot">
          <Btn @click="showAll = !showAll">{{ showAll ? '收起' : `显示全部 ${timeline.length} 条` }}</Btn>
        </div>
      </template>
    </Section>
  </DetailLayout>

  <DetailLayout v-else title="工单不存在" back-to="/production/orders">
    <p class="pd-missing">没有找到工单 {{ id }}</p>
  </DetailLayout>
</template>

<style scoped>
.tag-gap {
  margin-left: var(--sp-2);
}

.tl-gap {
  margin-top: var(--sp-4);
}

.tl {
  list-style: none;
  margin: 0;
  padding: 0 0 0 var(--sp-4);
  border-left: 2px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.tl li {
  display: grid;
  grid-template-columns: 148px 1fr;
  gap: var(--sp-3);
  font-size: var(--fs-aux);
}

.tl time {
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.tl div {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-1) var(--sp-3);
}

.tl b {
  font-weight: 600;
}

.tl em {
  font-style: normal;
  color: var(--ink-3);
}

@media (max-width: 899px) {
  .tl li {
    grid-template-columns: 1fr;
    gap: var(--sp-1);
  }
}
</style>
