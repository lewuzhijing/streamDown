<script setup lang="ts">
import type { TextNode as TextNodeType } from '../../types/nodeTypes'

interface Props {
  node: TextNodeType
}

const props = defineProps<Props>()
</script>

<template>
  <span class="text-node whitespace-pre-wrap break-words">
    {{ node.content }}
  </span>
</template>

<style scoped>
.text-node {
  display: inline;
  word-wrap: break-word;
  word-break: break-word;
  /* 确保文本可以正常选中和复制 */
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}
</style>

