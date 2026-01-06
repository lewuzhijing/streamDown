<script setup lang="ts">
import type { HeadingNode as HeadingNodeType } from '../../types/nodeTypes'

interface Props {
  node: HeadingNodeType
}

const props = defineProps<Props>()

const Tag = `h${props.node.level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
</script>

<template>
  <component :is="Tag" class="heading-node">
    {{ node.content }}
  </component>
</template>

<style scoped>
.heading-node {
  font-weight: bold;
  margin: 0.67em 0;
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}

h1.heading-node {
  font-size: 2em;
  border-bottom: 2px solid #eaecef;
  padding-bottom: 0.3em;
}

h2.heading-node {
  font-size: 1.5em;
  border-bottom: 1px solid #eaecef;
  padding-bottom: 0.3em;
}

h3.heading-node {
  font-size: 1.25em;
}

h4.heading-node {
  font-size: 1.1em;
}

h5.heading-node {
  font-size: 1em;
}

h6.heading-node {
  font-size: 0.9em;
}
</style>

