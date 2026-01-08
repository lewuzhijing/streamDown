<script setup lang="ts">
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'
import type { ParagraphNode as ParagraphNodeType } from '../../types/nodeTypes'

interface Props {
  node: ParagraphNodeType
}

const props = defineProps<Props>()

// 创建 markdown-it 实例用于渲染行内元素
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: false
})

// 渲染段落内容，支持行内 Markdown 语法
const renderedContent = computed(() => {
  if (!props.node.content) return ''
  return md.renderInline(props.node.content)
})
</script>

<template>
  <p class="paragraph-node" v-html="renderedContent"></p>
</template>

<style scoped>
.paragraph-node {
  margin: 1em 0;
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}

/* 行内元素样式 */
:deep(a) {
  color: #0366d6;
  text-decoration: none;
}

:deep(a:hover) {
  text-decoration: underline;
}

:deep(strong) {
  font-weight: 600;
}

:deep(em) {
  font-style: italic;
}

:deep(code) {
  background-color: rgba(175, 184, 193, 0.2);
  padding: 0.2em 0.4em;
  border-radius: 3px;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 0.9em;
}

:deep(del) {
  text-decoration: line-through;
}
</style>

