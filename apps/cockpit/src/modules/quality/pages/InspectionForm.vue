<script setup lang="ts">
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import { OP_TONE, RESULT_TONE, chainOf, cn, num, recheckState, stepText } from '../util'

const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const qs = (v: unknown) => (typeof v === 'string' ? v : '')
const parentId = computed(() => qs(route.query.parent))
const parent = computed(() => mes.data.inspections.find((i) => i.id === parentId.value))
const isRecheck = computed(() => !!parentId.value)
/** 复检关联的记录不存在、不是不合格、已有复检或已到次数上限时，说明原因，不能提交 */
const parentProblem = computed(() => {
  if (!parentId.value) return ''
  const p = parent.value
  if (!p) return `未找到检验记录 ${parentId.value}`
  return recheckState(mes.data.inspections, p).reason
})
const parentChain = computed(() => (parent.value ? chainOf(mes.data.inspections, parent.value) : []))

const woId = ref(parent.value?.workOrderId ?? qs(route.query.wo))
const stepNo = ref<number | null>(parent.value ? parent.value.stepNo : route.query.step ? Number(qs(route.query.step)) || null : null)
const values = reactive<Record<string, string>>({})
const errs = reactive<Record<string, string>>({})
const summary = ref<string[]>([])
const busy = ref(false)

const woOptions = computed(() => mes.data.workOrders.filter((w) => w.snapshot))
const wo = computed(() => mes.rules.workOrder(woId.value))
const steps = computed(() => wo.value?.snapshot?.route.steps.filter((s) => s.requiredInspection) ?? [])
const step = computed(() => steps.value.find((s) => s.no === stepNo.value))
const op = computed(() => (wo.value && stepNo.value ? mes.rules.opsOf(wo.value.id).find((o) => o.stepNo === stepNo.value) : undefined))
const template = computed(() => wo.value?.snapshot?.template ?? null)
const ready = computed(() => !!wo.value && !!step.value && !!template.value)

function clearErrors() {
  Object.keys(errs).forEach((k) => delete errs[k])
  summary.value = []
}
watch(woId, () => {
  if (isRecheck.value) return
  if (!steps.value.some((s) => s.no === stepNo.value)) stepNo.value = null
  Object.keys(values).forEach((k) => delete values[k])
  clearErrors()
})
watch(stepNo, () => {
  if (isRecheck.value) return
  Object.keys(values).forEach((k) => delete values[k])
  clearErrors()
})

/* 读数输入：只接受数字，空值不当作零 */
const isBlank = (id: string) => !(values[id] ?? '').trim()
const isBad = (id: string) => !isBlank(id) && !Number.isFinite(Number(values[id]))
const judged = computed(() => {
  const t = template.value
  if (!t) return null
  return mes.judge(t, Object.fromEntries(t.items.map((it) => [it.id, isBad(it.id) ? '' : (values[it.id] ?? '').trim()])))
})
const rowOf = (id: string) => judged.value?.rows.find((r) => r.itemId === id)
const anyValue = computed(() => (template.value?.items ?? []).some((it) => !isBlank(it.id)))
const verdict = computed(() => (anyValue.value && judged.value ? judged.value.result : ''))
const parentReading = (id: string) => parent.value?.readings.find((r) => r.itemId === id)

const facts = computed<Fact[]>(() => {
  const w = wo.value
  const t = template.value
  return [
    { label: '整机', value: w?.machineNo },
    { label: '工序状态', value: op.value?.status, tone: op.value ? OP_TONE[op.value.status] : undefined },
    { label: '检验模板', value: t ? `${t.name} 版本 ${t.version}` : '' },
    ...(isRecheck.value && parent.value ? [{ label: '复检关联', value: `原检验 ${parent.value.id}`, to: `/quality/inspections/${parent.value.id}` }] : []),
  ]
})

function submit() {
  if (busy.value) return
  clearErrors()
  if (!woId.value) errs.wo = '请选择工单'
  if (!stepNo.value) errs.step = '请选择必检工序'
  if (errs.wo || errs.step || !template.value) return
  template.value.items.forEach((it) => {
    if (isBad(it.id)) errs[it.id] = '读数须为数字'
  })
  if (Object.keys(errs).length) {
    summary.value = ['有读数不是数字，请修改后再提交']
    return
  }
  busy.value = true
  const payload = Object.fromEntries(template.value.items.map((it) => [it.id, (values[it.id] ?? '').trim()]))
  const out = mes.submitInspection(woId.value, stepNo.value!, payload, parentId.value)
  busy.value = false
  if (out.length) {
    summary.value = out
    // 必检项缺失时把原因落到对应的读数旁
    judged.value?.rows.filter((r) => r.required && r.result === '缺项').forEach((r) => (errs[r.itemId] = '必检项不能为空'))
    return
  }
  const rec = mes.data.inspections[mes.data.inspections.length - 1]
  ElMessage.success(`检验 ${rec.id} 已保存，结果${rec.result}`)
  void router.push(`/quality/inspections/${rec.id}`)
}
const backTo = computed(() => (parent.value ? `/quality/inspections/${parent.value.id}` : '/quality/inspections'))
</script>

<template>
  <DetailLayout :title="isRecheck ? '录入复检' : '录入检验'" :back-to="backTo">
    <Section title="检验对象">
      <div class="object">
        <div class="fields">
          <div class="field">
            <span class="field__label">工单</span>
            <ElSelect v-model="woId" :disabled="isRecheck" placeholder="选择工单" aria-label="工单" :class="{ 'is-bad': errs.wo }">
              <ElOption v-for="w in woOptions" :key="w.id" :value="w.id" :label="`${w.id}　${w.machineNo}`" />
            </ElSelect>
            <p v-if="errs.wo" class="field__err">{{ errs.wo }}</p>
          </div>
          <div class="field">
            <span class="field__label">必检工序</span>
            <ElSelect v-model="stepNo" :disabled="isRecheck || !wo" placeholder="选择必检工序" aria-label="必检工序" :class="{ 'is-bad': errs.step }">
              <ElOption v-for="s in steps" :key="s.no" :value="s.no" :label="stepText(s.no, s.name)" />
            </ElSelect>
            <p v-if="errs.step" class="field__err">{{ errs.step }}</p>
          </div>
        </div>
        <Facts v-if="ready" :items="facts" />
        <p v-else class="empty">尚未选择工单和必检工序</p>
        <p v-if="parentProblem" class="note" role="alert">{{ parentProblem }}</p>
        <p v-else-if="isRecheck && parentChain.length" class="note note--info">该不合格项已检验 {{ parentChain.length }} 次，本次为第{{ cn(parentChain.length) }}次复检</p>
      </div>
    </Section>

    <Section v-if="ready && template" title="读数">
      <div class="readings">
        <ul v-if="summary.length" class="errs" role="alert">
          <li v-for="s in summary" :key="s">{{ s }}</li>
        </ul>
        <div class="tablewrap">
          <table class="rows">
            <caption class="sr-only">检验读数</caption>
            <thead>
              <tr>
                <th scope="col">检验项</th>
                <th scope="col">要求</th>
                <th scope="col">单位</th>
                <th scope="col" class="r">下限</th>
                <th scope="col" class="r">上限</th>
                <th v-if="isRecheck" scope="col" class="r">原读数</th>
                <th scope="col" class="in">读数</th>
                <th scope="col">判定</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="it in template.items" :key="it.id">
                <td>{{ it.name }}</td>
                <td>{{ it.required ? '必检' : '选检' }}</td>
                <td>{{ it.unit }}</td>
                <td class="r">{{ num(it.lower) }}</td>
                <td class="r">{{ num(it.upper) }}</td>
                <td v-if="isRecheck" class="r">
                  <template v-if="parentReading(it.id)">{{ num(parentReading(it.id)!.value) }}（{{ parentReading(it.id)!.result }}）</template>
                  <template v-else>未录入</template>
                </td>
                <td class="in">
                  <ElInput v-model="values[it.id]" :aria-label="`${it.name}读数`" inputmode="decimal" placeholder="输入读数" :class="{ 'is-bad': errs[it.id] }" clearable />
                  <p v-if="errs[it.id]" class="field__err">{{ errs[it.id] }}</p>
                  <p v-else-if="isBad(it.id)" class="field__err">读数须为数字</p>
                </td>
                <td>
                  <span v-if="isBad(it.id)" class="status-tag status-tag--fault">无效</span>
                  <span v-else-if="rowOf(it.id)?.result === '缺项'" class="status-tag status-tag--idle">未录入</span>
                  <span v-else-if="rowOf(it.id)" class="status-tag" :class="`status-tag--${RESULT_TONE[rowOf(it.id)!.result]}`">{{ rowOf(it.id)!.result }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="verdict">
          <span>当前判定</span>
          <span v-if="verdict" class="status-tag" :class="`status-tag--${RESULT_TONE[verdict]}`">{{ verdict }}</span>
          <span v-else>—</span>
        </div>
      </div>
    </Section>

    <div v-if="ready" class="bar">
      <Btn kind="primary" :disabled="busy || !!parentProblem" @click="submit">提交检验</Btn>
      <Btn :to="backTo">取消</Btn>
    </div>
  </DetailLayout>
</template>

<style scoped>
.object,
.readings {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 360px));
  gap: var(--sp-4) var(--sp-6);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  min-width: 0;
}

.field__label {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.field__err {
  margin: var(--sp-1) 0 0;
  font-size: var(--fs-aux);
  color: var(--danger-ink);
}

.is-bad :deep(.el-input__wrapper),
.is-bad :deep(.el-select__wrapper) {
  box-shadow: 0 0 0 1px var(--danger) inset;
}

.empty {
  margin: 0;
  color: var(--ink-2);
  font-size: var(--fs-aux);
}

.note {
  margin: 0;
  padding: var(--sp-3) var(--sp-4);
  background: var(--warning-tint);
  border-radius: var(--r-2);
  color: var(--warning-ink);
  font-size: var(--fs-aux);
}

.note--info {
  background: var(--action-tint);
  color: var(--action-press);
}

.errs {
  margin: 0;
  padding: var(--sp-3) var(--sp-4) var(--sp-3) var(--sp-6);
  background: var(--danger-tint);
  border-radius: var(--r-2);
  color: var(--danger-ink);
  font-size: var(--fs-aux);
}

.tablewrap {
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: var(--r-2);
}

.rows {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: var(--fs-aux);
}

.rows th,
.rows td {
  padding: var(--sp-2) var(--sp-3);
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: top;
  white-space: nowrap;
}

.rows td {
  height: 56px;
  vertical-align: middle;
}

.rows th {
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
}

.rows tbody tr:last-child td {
  border-bottom: 0;
}

.rows .r {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.rows .in {
  min-width: 200px;
  white-space: normal;
}

.verdict {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.bar {
  display: flex;
  gap: var(--sp-3);
}
</style>
