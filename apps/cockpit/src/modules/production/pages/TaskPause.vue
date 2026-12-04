<script setup lang="ts">
import { ElInput, ElMessage } from 'element-plus'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import Btn from '../components/Btn.vue'
import Field from '../components/Field.vue'
import ReasonList from '../components/ReasonList.vue'
import TaskInfo from '../components/TaskInfo.vue'
import '../production.css'

/* 暂停：原因必填，写在独立页面里；取消不改变工序 */
const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const id = computed(() => String(route.params.id))
const op = computed(() => mes.data.operations.find((o) => o.id === id.value))
const back = computed(() => {
  const b = route.query.back
  return typeof b === 'string' && b.startsWith('/production/') ? b : '/production/tasks'
})

const reason = ref('')
const error = ref('')
const failures = ref<string[]>([])
const busy = ref(false)
watch(id, () => {
  reason.value = ''
  error.value = ''
  failures.value = []
})

const quick = ['设备故障', '等待物料', '质量复核', '人员调配']

function submit() {
  if (busy.value || !op.value) return
  error.value = ''
  failures.value = []
  if (!reason.value.trim()) {
    error.value = '暂停原因必填'
    return
  }
  busy.value = true
  const errs = mes.pause(id.value, reason.value)
  busy.value = false
  if (errs.length) {
    failures.value = errs
    return
  }
  ElMessage.success(`${op.value.name}已暂停`)
  void router.push(back.value)
}
</script>

<template>
  <DetailLayout v-if="op" :title="`暂停任务 ${op.id}`" :back-to="back">
    <Section title="任务信息"><TaskInfo :op-id="op.id" /></Section>

    <form novalidate @submit.prevent="submit">
      <Section title="暂停原因">
        <p v-if="op.status !== '进行中'" class="pd-empty">任务{{ op.status }}，只有进行中的任务可以暂停</p>
        <template v-else>
          <Field label="原因" :error="error">
            <ElInput v-model="reason" type="textarea" :rows="3" maxlength="100" show-word-limit aria-label="暂停原因" placeholder="写明暂停的原因" />
          </Field>
          <div class="pd-chips" style="margin-top: 12px" role="group" aria-label="常用原因">
            <button v-for="q in quick" :key="q" type="button" class="pd-chip" @click="reason = q">{{ q }}</button>
          </div>
          <ReasonList v-if="failures.length" :items="failures" label="暂停失败原因" />
        </template>
        <div class="pd-foot">
          <Btn :to="back">取消</Btn>
          <Btn v-if="op.status === '进行中'" primary submit :disabled="busy">确认暂停</Btn>
        </div>
      </Section>
    </form>
  </DetailLayout>

  <DetailLayout v-else title="任务不存在" back-to="/production/tasks">
    <p class="pd-missing">没有找到任务 {{ id }}</p>
  </DetailLayout>
</template>
