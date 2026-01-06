<script setup lang="ts">
import type { ParagraphNode as ParagraphNodeType } from '../../types/nodeTypes'

interface Props {
  node: ParagraphNodeType
}

const props = defineProps<Props>()
</script>

<template>
  <p class="paragraph-node">
    {{ node.content }}
  </p>
</template>

<style scoped>
.paragraph-node {
  margin: 1em 0;
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}
</style>

