<script setup lang="ts">
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'
import type { BlockquoteNode as BlockquoteNodeType } from '../../types/nodeTypes'

interface Props {
  node: BlockquoteNodeType
}

const props = defineProps<Props>()

// 创建 markdown-it 实例用于渲染行内元素
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: false
})

// 渲染引用内容，支持行内 Markdown 语法
const renderedContent = computed(() => {
  if (!props.node.content) return ''
  return md.renderInline(props.node.content)
})
</script>

<template>
  <blockquote class="blockquote-node">
    <div class="blockquote-content" v-html="renderedContent"></div>
  </blockquote>
</template>

<style scoped>
.blockquote-node {
  margin: 1em 0;
  padding: 0 1em;
  color: #6a737d;
  border-left: 4px solid #dfe2e5;
  /* 确保文本可以正常选中和复制 */
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}

.blockquote-content {
  margin: 0;
  /* 支持多行引用 */
  white-space: pre-wrap;
  word-wrap: break-word;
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

