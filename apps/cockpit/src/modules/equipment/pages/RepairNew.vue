<script setup lang="ts">
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { stamp, useMesStore } from '../../../stores/mes'
import Btn from '../../stock/components/Btn.vue'
import Field from '../../stock/components/Field.vue'
import { DEVICES, deviceOf, nextRepairId, saveLocalRepair } from '../data'

/* 报修登记：独立页面，写入浏览器本地存储；扫码报修时地址带设备编号，自动选好设备 */
const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const pre = typeof route.query.device === 'string' && deviceOf(route.query.device) ? route.query.device : ''
const deviceId = ref(pre)
const desc = ref('')
const errors = ref<{ device?: string; desc?: string; save?: string }>({})

const stationName = (id: string) => mes.data.workstations.find((s) => s.id === id)?.name ?? id
const options = computed(() => DEVICES.map((d) => ({ id: d.id, label: `${d.name} ${stationName(d.stationId)}` })))

function submit() {
  const e: typeof errors.value = {}
  if (!deviceId.value) e.device = '请选择故障设备'
  const text = desc.value.trim()
  if (!text) e.desc = '请写明故障现象'
  else if (text.length > 100) e.desc = '故障现象不超过 100 字'
  errors.value = e
  if (Object.keys(e).length) return
  const rec = { id: nextRepairId(), deviceId: deviceId.value, desc: text, reporter: mes.actor(), reportedAt: stamp() }
  const bad = saveLocalRepair(rec)
  if (bad) {
    errors.value = { save: `报修登记没有保存：${bad}` }
    return
  }
  ElMessage.success(`已登记报修单 ${rec.id}`)
  void router.push(`/equipment/repairs/${rec.id}`)
}
</script>

<template>
  <DetailLayout title="报修登记" back-to="/equipment/repairs">
    <form novalidate @submit.prevent="submit">
      <Section title="故障信息">
        <div class="rn__form">
          <Field label="故障设备" :error="errors.device">
            <ElSelect v-model="deviceId" filterable aria-label="故障设备" placeholder="请选择设备">
              <ElOption v-for="o in options" :key="o.id" :value="o.id" :label="o.label" />
            </ElSelect>
          </Field>
          <Field label="报修人"><ElInput :model-value="mes.actor()" disabled aria-label="报修人" /></Field>
          <div class="rn__wide">
            <Field label="故障现象" :error="errors.desc">
              <ElInput v-model="desc" type="textarea" :rows="3" maxlength="100" show-word-limit aria-label="故障现象" placeholder="写明设备出现的现象" />
            </Field>
          </div>
        </div>
        <p v-if="errors.save" class="rn__fail" role="alert">{{ errors.save }}</p>
        <div class="rn__foot">
          <Btn to="/equipment/repairs">取消</Btn>
          <Btn primary submit>提交报修</Btn>
        </div>
      </Section>
    </form>
  </DetailLayout>
</template>

<style scoped>
.rn__form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--sp-4) var(--sp-6);
  align-items: start;
}

.rn__wide {
  grid-column: 1 / -1;
}

.rn__fail {
  margin: var(--sp-4) 0 0;
  font-size: var(--fs-aux);
  color: var(--danger-ink);
}

.rn__foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: var(--sp-3);
  margin-top: var(--sp-4);
}
</style>
