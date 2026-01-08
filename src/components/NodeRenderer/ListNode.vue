<script setup lang="ts">
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'
import type { ListNode as ListNodeType } from '../../types/nodeTypes'

interface Props {
  node: ListNodeType
}

const props = defineProps<Props>()

const Tag = props.node.ordered ? 'ol' : 'ul'

// 创建 markdown-it 实例用于渲染行内元素
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: false
})

// 渲染列表项内容，支持行内 Markdown 语法
const renderItemContent = (content: string) => {
  if (!content) return ''
  return md.renderInline(content)
}
</script>

<template>
  <component :is="Tag" class="list-node">
    <li
      v-for="(item, idx) in node.items"
      :key="`item-${idx}`"
      class="list-item"
      v-html="renderItemContent(item.content)"
    ></li>
  </component>
</template>

<style scoped>
.list-node {
  margin: 1em 0;
  padding-left: 2em;
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}

.list-item {
  margin: 0.5em 0;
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

