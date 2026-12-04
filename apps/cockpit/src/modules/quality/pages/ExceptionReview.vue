<script setup lang="ts">
import { ElInput, ElMessage, ElMessageBox } from 'element-plus'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import { EX_TONE, KIND_TONE, recheckState } from '../util'

const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const id = computed(() => String(route.params.id))
const ex = computed(() => mes.data.exceptions.find((e) => e.id === id.value))
const reviewable = computed(() => ex.value?.status === '待复核')

const conclusion = ref('')
const errors = ref<string[]>([])
const busy = ref(false)

const facts = computed<Fact[]>(() => {
  const e = ex.value!
  return [
    { label: '异常编号', value: e.id },
    { label: '类型', value: e.kind, tone: KIND_TONE[e.kind] },
    { label: '状态', value: e.status, tone: EX_TONE[e.status] },
    { label: '阻断标记', value: e.blocking ? '阻断' : '不阻断', tone: e.blocking ? 'fault' : 'idle' },
    { label: '关联工单', value: e.workOrderId, to: e.workOrderId ? `/production/orders/${e.workOrderId}` : undefined },
    { label: '处理人角色', value: e.handler },
    { label: '问题描述', value: e.description, wide: true },
    { label: '影响', value: e.impact, wide: true },
    { label: '处理措施', value: e.measure, wide: true },
  ]
})

/* 质量异常：展示与该工单关联的合格复检；关闭时由仓库判断，这里只呈现结果 */
const passed = computed(() => mes.data.inspections.filter((i) => ex.value && i.workOrderId === ex.value.workOrderId && i.result === '合格' && i.parentId))
const recheckTarget = computed(() =>
  mes.data.inspections
    .filter((i) => ex.value && i.workOrderId === ex.value.workOrderId && i.result === '不合格')
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .find((i) => recheckState(mes.data.inspections, i).ok),
)

async function decide(reject: boolean) {
  if (busy.value) return
  errors.value = []
  if (!conclusion.value.trim()) {
    errors.value = ['复核结论必填']
    return
  }
  try {
    await ElMessageBox.confirm(reject ? `确认驳回异常 ${id.value}` : `确认关闭异常 ${id.value}`, reject ? '驳回处理' : '关闭异常', {
      confirmButtonText: reject ? '确认驳回' : '确认关闭',
      cancelButtonText: '取消',
      center: true,
    })
  } catch {
    return
  }
  busy.value = true
  const out = mes.closeException(id.value, conclusion.value, reject)
  busy.value = false
  if (out.length) {
    errors.value = out
    return
  }
  ElMessage.success(reject ? `异常 ${id.value} 已驳回` : `异常 ${id.value} 已关闭`)
  void router.push(`/quality/exceptions/${id.value}`)
}
</script>

<template>
  <DetailLayout v-if="ex" :title="`复核异常 ${ex.id}`" :back-to="`/quality/exceptions/${ex.id}`">
    <Section title="异常信息"><Facts :items="facts" /></Section>

    <Section v-if="ex.kind === '质量'" title="关联复检">
      <div class="insp">
        <p class="line">
          <span>合格复检</span>
          <span class="status-tag" :class="passed.length ? 'status-tag--run' : 'status-tag--fault'">{{ passed.length ? '已有' : '没有' }}</span>
          <template v-if="passed.length">
            <RouterLink v-for="p in passed" :key="p.id" class="link" :to="`/quality/inspections/${p.id}`">{{ p.id }}</RouterLink>
          </template>
        </p>
        <div v-if="!passed.length && recheckTarget" class="bar">
          <Btn :to="{ path: '/quality/inspections/new', query: { parent: recheckTarget.id } }">新增复检</Btn>
        </div>
      </div>
    </Section>

    <Section title="复核结论">
      <form v-if="reviewable" class="form" novalidate @submit.prevent>
        <div class="field">
          <span class="field__label">复核结论</span>
          <ElInput v-model="conclusion" type="textarea" :rows="4" placeholder="写明复核结论" aria-label="复核结论" :class="{ 'is-bad': errors.length }" />
          <p v-for="m in errors" :key="m" class="field__err" role="alert">{{ m }}</p>
        </div>
        <div class="bar">
          <Btn kind="primary" :disabled="busy" @click="decide(false)">复核通过并关闭</Btn>
          <Btn kind="danger" :disabled="busy" @click="decide(true)">驳回处理</Btn>
          <Btn :to="`/quality/exceptions/${ex.id}`">取消</Btn>
        </div>
      </form>
      <p v-else class="empty">当前状态为{{ ex.status }}，不能复核</p>
    </Section>
  </DetailLayout>
  <DetailLayout v-else title="复核异常" back-to="/quality/exceptions">
    <Section title="查询结果"><p class="empty">未找到该异常记录</p></Section>
  </DetailLayout>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  max-width: 720px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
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

.is-bad :deep(.el-textarea__inner) {
  box-shadow: 0 0 0 1px var(--danger) inset;
}

.bar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
}

.insp {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.line {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  margin: 0;
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}

.empty {
  margin: 0;
  color: var(--ink-2);
}
</style>
