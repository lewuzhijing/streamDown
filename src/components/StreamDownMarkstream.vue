<script setup lang="ts">
import { computed } from 'vue'
import MarkdownRender from 'markstream-vue'
import { enableKatex } from 'markstream-vue'
import 'markstream-vue/index.css'
import 'katex/dist/katex.min.css'

enableKatex()

// Props定义
interface Props {
  streamContent?: string // 流式内容
  streaming?: boolean // 是否正在流式输出
}

const props = withDefaults(defineProps<Props>(), {
  streamContent: '',
  streaming: false
})

// 使用 computed 而不是 ref + watch，减少不必要的更新
const displayContent = computed(() => props.streamContent || '')
</script>

<template>
  <div class="markstream-container">
    <MarkdownRender v-if="displayContent" :content="displayContent" />
  </div>
</template>

<style scoped>
.markstream-container {
  width: 100%;
  max-width: 100%;
  margin: 0 auto;
  padding: 20px;
}
</style>
