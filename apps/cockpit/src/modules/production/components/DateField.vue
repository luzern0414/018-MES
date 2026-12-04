<script setup lang="ts">
import { ElConfigProvider, ElDatePicker } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

/* 日期选择：沿用中文语言包，并把面板里带英文按键名的提示换成纯中文 */
defineProps<{ label: string; placeholder: string; disabled?: boolean }>()
const model = defineModel<string>({ default: '' })

const dp = zhCn.el.datepicker
const locale = {
  ...zhCn,
  el: {
    ...zhCn.el,
    datepicker: {
      ...dp,
      dateTablePrompt: '使用方向键选择日期',
      monthTablePrompt: '使用方向键选择月份',
      quarterTablePrompt: '使用方向键选择季度',
      yearTablePrompt: '使用方向键选择年份',
    },
  },
}
</script>

<template>
  <ElConfigProvider :locale="locale">
    <ElDatePicker v-model="model" type="date" value-format="YYYY-MM-DD" format="YYYY-MM-DD" :disabled="disabled" :aria-label="label" :placeholder="placeholder" style="width: 100%" />
  </ElConfigProvider>
</template>
