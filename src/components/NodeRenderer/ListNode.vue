<script setup lang="ts">
import type { ListNode as ListNodeType } from '../../types/nodeTypes'

interface Props {
  node: ListNodeType
}

const props = defineProps<Props>()

const Tag = props.node.ordered ? 'ol' : 'ul'
</script>

<template>
  <component :is="Tag" class="list-node">
    <li
      v-for="(item, idx) in node.items"
      :key="`item-${idx}`"
      class="list-item"
    >
      {{ item.content }}
    </li>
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
</style>

