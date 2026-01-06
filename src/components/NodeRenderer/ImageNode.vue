<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import type { ImageNode as ImageNodeType } from '../../types/nodeTypes'
import { imageManager } from '../../utils/imageManager'

interface Props {
  node: ImageNodeType
}

const props = defineProps<Props>()

const imageRef = ref<HTMLImageElement | null>(null)
const loaded = ref(false)
const error = ref(false)
const dimensions = ref<{ width: number; height: number } | null>(null)

// 检查图片是否已加载
const isCached = computed(() => {
  if (!props.node.src) return false
  const cache = imageManager.getImageCache(props.node.src)
  return cache?.loaded ?? false
})

// 预加载图片以获取尺寸
const preloadImage = async (src: string) => {
  // 如果已缓存，直接使用缓存数据
  const cache = imageManager.getImageCache(src)
  if (cache?.dimensions) {
    dimensions.value = cache.dimensions
    if (cache.loaded) {
      loaded.value = true
    }
    if (cache.error) {
      error.value = true
    }
    return
  }

  // 使用图片管理器预加载
  const dims = await imageManager.preloadImage(src)
  dimensions.value = dims
  if (dims) {
    loaded.value = true
  } else {
    error.value = true
  }
}

onMounted(() => {
  if (props.node.src) {
    // 标记图片为已渲染（防重复）
    imageManager.markImageRendered(props.node.src)
    
    // 如果已缓存，直接使用缓存
    const cache = imageManager.getImageCache(props.node.src)
    if (cache?.dimensions) {
      dimensions.value = cache.dimensions
      if (cache.loaded) {
        loaded.value = true
      }
      if (cache.error) {
        error.value = true
      }
    } else {
      // 预加载图片
      preloadImage(props.node.src)
    }
  }
})

const handleLoad = () => {
  loaded.value = true
  error.value = false
  
  // 更新缓存状态
  if (props.node.src && imageRef.value) {
    const dims = {
      width: imageRef.value.naturalWidth,
      height: imageRef.value.naturalHeight
    }
    dimensions.value = dims
  }
}

const handleError = () => {
  error.value = true
  loaded.value = false
}
</script>

<template>
  <div class="image-node-wrapper">
    <img
      ref="imageRef"
      :src="node.src"
      :alt="node.alt || ''"
      :title="node.title"
      class="image-node"
      :class="{ 
        'image-loaded': loaded || isCached, 
        'image-error': error,
        'image-cached': isCached
      }"
      @load="handleLoad"
      @error="handleError"
      :style="dimensions ? {
        width: dimensions.width > 800 ? '100%' : `${dimensions.width}px`,
        height: 'auto',
        maxWidth: '100%'
      } : {}"
      :loading="isCached ? 'eager' : 'lazy'"
      :data-image-src="node.src"
    />
  </div>
</template>

<style scoped>
.image-node-wrapper {
  margin: 1em 0;
  width: 100%;
  display: flex;
  justify-content: center;
}

.image-node {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  display: block;
  opacity: 0;
  transition: opacity 0.4s ease-in-out;
  /* 减少图片加载时的布局抖动 */
  contain: layout style paint;
  /* 优化渲染性能 */
  will-change: opacity;
  /* 确保图片平滑显示 */
  backface-visibility: hidden;
  transform: translateZ(0);
}

.image-node.image-loaded,
.image-node.image-cached {
  opacity: 1;
}

.image-node.image-error {
  opacity: 0.5;
  background: #f5f5f5;
}

/* 已缓存的图片立即显示，无过渡 */
.image-node.image-cached {
  transition: none;
}

/* 加载中的占位符样式 */
.image-node:not(.image-loaded):not(.image-error):not(.image-cached) {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  min-height: 200px;
}


@keyframes shimmer {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}
</style>

