<script setup lang="ts">
import { ElInput, ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Facts, { type Fact } from '../components/Facts.vue'
import { EX_TONE, KIND_TONE } from '../util'

const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const id = computed(() => String(route.params.id))
const ex = computed(() => mes.data.exceptions.find((e) => e.id === id.value))
const open = computed(() => !!ex.value && ['待处理', '处理中'].includes(ex.value.status))

/* 被驳回后回到处理中，原措施保留，在原措施上修改 */
const measure = ref(ex.value && ['待处理', '处理中'].includes(ex.value.status) ? ex.value.measure : '')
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
    { label: '工位', value: mes.rules.station(e.workstationId)?.name },
    { label: '处理人角色', value: e.handler },
    { label: '问题描述', value: e.description, wide: true },
    { label: '影响', value: e.impact, wide: true },
    ...(e.status === '处理中' && e.conclusion ? [{ label: '驳回结论', value: e.conclusion, wide: true }] : []),
  ]
})

function submit() {
  if (busy.value) return
  errors.value = []
  busy.value = true
  const out = mes.submitMeasure(id.value, measure.value)
  busy.value = false
  if (out.length) {
    errors.value = out
    return
  }
  ElMessage.success(`异常 ${id.value} 已提交复核`)
  void router.push(`/quality/exceptions/${id.value}`)
}
</script>

<template>
  <DetailLayout v-if="ex" :title="`处理异常 ${ex.id}`" :back-to="`/quality/exceptions/${ex.id}`">
    <Section title="异常信息"><Facts :items="facts" /></Section>

    <Section title="处理措施">
      <form v-if="open" class="form" novalidate @submit.prevent="submit">
        <div class="field">
          <span class="field__label">处理措施</span>
          <ElInput v-model="measure" type="textarea" :rows="4" placeholder="写明已采取或将采取的措施" aria-label="处理措施" :class="{ 'is-bad': errors.length }" />
          <p v-for="m in errors" :key="m" class="field__err" role="alert">{{ m }}</p>
        </div>
        <div class="bar">
          <Btn kind="primary" type="submit" :disabled="busy">提交复核</Btn>
          <Btn :to="`/quality/exceptions/${ex.id}`">取消</Btn>
        </div>
      </form>
      <p v-else class="empty">当前状态为{{ ex.status }}，不能提交处理措施</p>
    </Section>
  </DetailLayout>
  <DetailLayout v-else title="处理异常" back-to="/quality/exceptions">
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
  gap: var(--sp-3);
}

.empty {
  margin: 0;
  color: var(--ink-2);
}
</style>
