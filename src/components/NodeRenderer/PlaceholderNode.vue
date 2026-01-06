<script setup lang="ts">
interface Props {
  height?: number
  averageHeight?: number
}

const props = withDefaults(defineProps<Props>(), {
  height: undefined,
  averageHeight: 40
})

const displayHeight = props.height ?? props.averageHeight
</script>

<template>
  <div
    class="node-placeholder"
    :style="{ height: `${displayHeight}px` }"
  />
</template>

<style scoped>
.node-placeholder {
  width: 100%;
  background: transparent;
  /* 使用微妙的背景色提示这是占位符 */
  background: linear-gradient(90deg, transparent 0%, rgba(0, 0, 0, 0.02) 50%, transparent 100%);
  background-size: 200% 100%;
  animation: placeholder-shimmer 2s infinite;
  border-radius: 2px;
  margin: 0.5em 0;
}

@keyframes placeholder-shimmer {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}
</style>

