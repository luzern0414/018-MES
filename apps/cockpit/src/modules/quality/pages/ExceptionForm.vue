<script setup lang="ts">
import { ElInput, ElMessage, ElOption, ElRadioButton, ElRadioGroup, ElSelect, ElSwitch } from 'element-plus'
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import type { ExKind } from '../../../data/mes'
import { ROLES, useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'

const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const qs = (v: unknown) => (typeof v === 'string' ? v : '')
const kinds: ExKind[] = ['设备', '缺料', '质量']
/* 从检验记录进入时带入类型、工单、工位与问题，其余由登记人填写 */
const wo0 = qs(route.query.wo)
const step0 = Number(qs(route.query.step)) || 0
const insp0 = qs(route.query.insp)
const form = reactive({
  kind: (kinds as string[]).includes(qs(route.query.kind)) ? (qs(route.query.kind) as ExKind) : ('设备' as ExKind),
  workOrderId: mes.rules.workOrder(wo0) ? wo0 : '',
  workstationId: (step0 && wo0 ? mes.rules.opsOf(wo0).find((o) => o.stepNo === step0)?.workstationId : '') || '',
  description: insp0 ? `工序检验 ${insp0} 不合格` : '',
  impact: '',
  blocking: false,
  handler: '',
})
const errs = reactive<Record<string, string>>({})
const busy = ref(false)

function submit() {
  if (busy.value) return
  Object.keys(errs).forEach((k) => delete errs[k])
  busy.value = true
  const out = mes.registerException({ ...form })
  busy.value = false
  if (out) {
    Object.assign(errs, out)
    return
  }
  const id = mes.data.exceptions[0].id
  ElMessage.success(`异常 ${id} 已登记`)
  void router.push(`/quality/exceptions/${id}`)
}
</script>

<template>
  <DetailLayout title="登记异常" back-to="/quality/exceptions">
    <Section title="异常信息">
      <form class="form" novalidate @submit.prevent="submit">
        <div class="field">
          <span class="field__label">类型</span>
          <ElRadioGroup v-model="form.kind" aria-label="类型">
            <ElRadioButton v-for="k in kinds" :key="k" :value="k">{{ k }}</ElRadioButton>
          </ElRadioGroup>
        </div>

        <div class="pair">
          <div class="field">
            <span class="field__label">关联工单</span>
            <ElSelect v-model="form.workOrderId" clearable placeholder="选择工单" aria-label="关联工单" :class="{ 'is-bad': errs.target }">
              <ElOption v-for="w in mes.data.workOrders" :key="w.id" :value="w.id" :label="`${w.id}　${w.machineNo}`" />
            </ElSelect>
          </div>
          <div class="field">
            <span class="field__label">关联工位</span>
            <ElSelect v-model="form.workstationId" clearable placeholder="选择工位" aria-label="关联工位" :class="{ 'is-bad': errs.target }">
              <ElOption v-for="s in mes.data.workstations" :key="s.id" :value="s.id" :label="s.name" />
            </ElSelect>
          </div>
          <p v-if="errs.target" class="field__err pair__err">{{ errs.target }}</p>
        </div>

        <div class="field">
          <span class="field__label">问题描述</span>
          <ElInput v-model="form.description" type="textarea" :rows="3" placeholder="写明发生了什么问题" aria-label="问题描述" :class="{ 'is-bad': errs.description }" />
          <p v-if="errs.description" class="field__err">{{ errs.description }}</p>
        </div>

        <div class="field">
          <span class="field__label">影响</span>
          <ElInput v-model="form.impact" type="textarea" :rows="2" placeholder="写明影响哪道工序或哪张工单" aria-label="影响" :class="{ 'is-bad': errs.impact }" />
          <p v-if="errs.impact" class="field__err">{{ errs.impact }}</p>
        </div>

        <div class="pair">
          <div class="field">
            <span class="field__label">是否阻断</span>
            <ElSwitch v-model="form.blocking" active-text="阻断" inactive-text="不阻断" aria-label="是否阻断" />
          </div>
          <div class="field">
            <span class="field__label">处理人</span>
            <ElSelect v-model="form.handler" placeholder="选择处理人角色" aria-label="处理人" :class="{ 'is-bad': errs.handler }">
              <ElOption v-for="r in ROLES" :key="r" :value="r" :label="r" />
            </ElSelect>
            <p v-if="errs.handler" class="field__err">{{ errs.handler }}</p>
          </div>
        </div>

        <p v-if="errs.save" class="field__err" role="alert">{{ errs.save }}</p>
        <div class="bar">
          <Btn kind="primary" type="submit" :disabled="busy">提交登记</Btn>
          <Btn to="/quality/exceptions">取消</Btn>
        </div>
      </form>
    </Section>
  </DetailLayout>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  max-width: 720px;
}

.pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--sp-4) var(--sp-6);
}

.pair__err {
  grid-column: 1 / -1;
  margin: calc(-1 * var(--sp-2)) 0 0;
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
.is-bad :deep(.el-select__wrapper),
.is-bad :deep(.el-textarea__inner) {
  box-shadow: 0 0 0 1px var(--danger) inset;
}

.bar {
  display: flex;
  gap: var(--sp-3);
}
</style>
