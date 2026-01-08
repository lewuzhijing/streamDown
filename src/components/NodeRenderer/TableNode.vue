<script setup lang="ts">
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'
import type { TableNode as TableNodeType } from '../../types/nodeTypes'

interface Props {
  node: TableNodeType
}

const props = defineProps<Props>()

// 创建 markdown-it 实例用于渲染行内元素
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: false
})

// 渲染单元格内容，支持行内 Markdown 语法
const renderCellContent = (content: string) => {
  if (!content) return ''
  return md.renderInline(content)
}

// 确保表头和行数匹配
const normalizedHeaders = computed(() => {
  return props.node.headers || []
})

const normalizedRows = computed(() => {
  return props.node.rows || []
})
</script>

<template>
  <div class="table-wrapper">
    <table class="table-node">
      <thead v-if="normalizedHeaders.length > 0">
        <tr>
          <th
            v-for="(header, index) in normalizedHeaders"
            :key="`header-${index}`"
            class="table-header"
          >
            <div
              class="table-cell-content"
              v-html="renderCellContent(header)"
            ></div>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, rowIndex) in normalizedRows"
          :key="`row-${rowIndex}`"
          class="table-row"
        >
          <td
            v-for="(cell, cellIndex) in row"
            :key="`cell-${rowIndex}-${cellIndex}`"
            class="table-cell"
          >
            <div
              class="table-cell-content"
              v-html="renderCellContent(cell)"
            ></div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.table-wrapper {
  margin: 1em 0;
  overflow-x: auto;
  /* 确保表格可以正常选中和复制 */
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}

.table-node {
  border-collapse: collapse;
  width: 100%;
  margin: 0;
}

.table-header {
  background-color: #f6f8fa;
  font-weight: 600;
  border: 1px solid #dfe2e5;
  padding: 0.6em 1em;
  text-align: left;
}

.table-row {
  border: 1px solid #dfe2e5;
}

.table-cell {
  border: 1px solid #dfe2e5;
  padding: 0.6em 1em;
  text-align: left;
}

.table-cell-content {
  margin: 0;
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

/* 响应式：小屏幕时表格可横向滚动 */
@media (max-width: 768px) {
  .table-wrapper {
    -webkit-overflow-scrolling: touch;
  }
}
</style>

