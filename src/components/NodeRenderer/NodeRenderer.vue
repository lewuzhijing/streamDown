<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import type { MarkdownNode, BatchRenderingConfig } from '../../types/nodeTypes'
import { DEFAULT_BATCH_CONFIG as defaultConfig } from '../../types/nodeTypes'
import TextNode from './TextNode.vue'
import HeadingNode from './HeadingNode.vue'
import ParagraphNode from './ParagraphNode.vue'
import ListNode from './ListNode.vue'
import ImageNode from './ImageNode.vue'
import LatexNode from './LatexNode.vue'
import CodeBlockNode from './CodeBlockNode.vue'
import BlockquoteNode from './BlockquoteNode.vue'
import TableNode from './TableNode.vue'
import PlaceholderNode from './PlaceholderNode.vue'

interface Props {
  nodes: MarkdownNode[]
  indexKey?: string
  incrementalRendering?: boolean
  batchConfig?: Partial<BatchRenderingConfig>
  typewriter?: boolean
  maxLiveNodes?: number
  virtualizationEnabled?: boolean
  enableImageRender?: boolean
  enableCodeBlockRender?: boolean
  enableFormulaRender?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  nodes: () => [],
  indexKey: 'markdown-renderer',
  incrementalRendering: true,
  batchConfig: () => ({}),
  typewriter: true,
  maxLiveNodes: 0,
  virtualizationEnabled: false,
  enableImageRender: true,
  enableCodeBlockRender: true,
  enableFormulaRender: true
})

// 合并批次配置
const batchConfig = computed<BatchRenderingConfig>(() => ({
  ...defaultConfig,
  ...props.batchConfig
}))

// 渲染状态
const renderedCount = ref(0)
const nodeHeights = ref<Map<number, number>>(new Map())
const averageNodeHeight = ref(40)
const nodeVisibilityState = ref<Map<number, boolean>>(new Map())
const incrementalRenderingActive = computed(() => props.incrementalRendering && props.nodes.length > 0)

// 批次渲染相关
let batchTimeout: number | null = null
let rafId: number | null = null
let adaptiveBatchSize = ref(batchConfig.value.initialRenderBatchSize)
let isBatchRendering = false // 防止重复触发批次渲染
let lastNodesLength = 0 // 记录上次的节点数量
let selectionDelayCount = 0 // 记录因选择而延迟的次数
let lastSelectionText = '' // 记录上次选择的文本内容
const MAX_SELECTION_DELAY_COUNT = 5 // 最大延迟次数，防止无限延迟（5次 = 0.5秒）

// 视口相关
const containerRef = ref<HTMLElement | null>(null)
const liveRange = ref({ start: 0, end: 0 })

// 计算可见节点
const visibleNodes = computed(() => {
  if (!props.virtualizationEnabled) {
    return props.nodes.map((node, index) => ({ node, index }))
  }

  const total = props.nodes.length
  const start = Math.max(0, Math.min(liveRange.value.start, total))
  const end = Math.max(start, Math.min(liveRange.value.end, total))

  return props.nodes.slice(start, end).map((node, idx) => ({
    node,
    index: start + idx
  }))
})

// 判断节点是否应该渲染
function shouldRenderNode(index: number): boolean {
  // 在增量模式下，只渲染已到达批次的节点
  if (incrementalRenderingActive.value && index >= renderedCount.value) {
    return false // 返回 false 时显示占位符，而不是删除节点
  }

  // 视口优先级：延迟渲染不可见的节点
  if (props.virtualizationEnabled) {
    const visible = nodeVisibilityState.value.get(index)
    if (visible === false) {
      return false
    }
    if (visible === true) {
      return true
    }
  }

  // 初始批次内的节点立即渲染
  if (index < batchConfig.value.initialRenderBatchSize) {
    return true
  }

  // 其他节点需要等待进入视口或批次渲染
  return !incrementalRenderingActive.value || index < renderedCount.value
}

// 将节点转换为文本节点（用于禁用渲染时显示原始 Markdown 文本）
function convertNodeToTextNode(node: MarkdownNode): MarkdownNode {
  switch (node.type) {
    case 'image': {
      const imageNode = node as import('../../types/nodeTypes').ImageNode
      // 优先使用原始 Markdown 文本，如果没有则构造
      if (imageNode.raw) {
        return {
          type: 'text',
          index: node.index,
          content: imageNode.raw
        } as import('../../types/nodeTypes').TextNode
      }
      // 如果没有 raw，则根据现有数据构造
      const alt = imageNode.alt || ''
      const src = imageNode.src || ''
      return {
        type: 'text',
        index: node.index,
        content: `![${alt}](${src})`
      } as import('../../types/nodeTypes').TextNode
    }
    case 'code_block': {
      const codeNode = node as import('../../types/nodeTypes').CodeBlockNode
      // 优先使用原始 Markdown 文本，如果没有则构造
      if (codeNode.raw) {
        return {
          type: 'text',
          index: node.index,
          content: codeNode.raw
        } as import('../../types/nodeTypes').TextNode
      }
      // 如果没有 raw，则根据现有数据构造
      const lang = codeNode.language ? `\`\`\`${codeNode.language}\n` : '```\n'
      return {
        type: 'text',
        index: node.index,
        content: `${lang}${codeNode.code}\n\`\`\``
      } as import('../../types/nodeTypes').TextNode
    }
    case 'latex_block':
    case 'latex_inline': {
      const latexNode = node as import('../../types/nodeTypes').LatexBlockNode | import('../../types/nodeTypes').LatexInlineNode
      // 优先使用原始 Markdown 文本（raw 字段已包含分隔符）
      if (latexNode.raw) {
        return {
          type: 'text',
          index: node.index,
          content: latexNode.raw
        } as import('../../types/nodeTypes').TextNode
      }
      // 如果没有 raw，则根据现有数据构造
      const delimiter = node.type === 'latex_block' ? '$$' : '$'
      return {
        type: 'text',
        index: node.index,
        content: `${delimiter}${latexNode.formula}${delimiter}`
      } as import('../../types/nodeTypes').TextNode
    }
    default:
      return node
  }
}

// 获取节点组件
function getNodeComponent(node: MarkdownNode) {
  // 根据配置决定是否渲染特定类型的节点
  if (node.type === 'image' && !props.enableImageRender) {
    return TextNode
  }
  if (node.type === 'code_block' && !props.enableCodeBlockRender) {
    return TextNode
  }
  if ((node.type === 'latex_block' || node.type === 'latex_inline') && !props.enableFormulaRender) {
    return TextNode
  }

  switch (node.type) {
    case 'text':
      return TextNode
    case 'heading':
      return HeadingNode
    case 'paragraph':
      return ParagraphNode
    case 'list':
      return ListNode
    case 'image':
      return ImageNode
    case 'latex_block':
    case 'latex_inline':
      return LatexNode
    case 'code_block':
      return CodeBlockNode
    case 'blockquote':
      return BlockquoteNode
    case 'table':
      return TableNode
    default:
      return TextNode
  }
}

// 获取节点的绑定属性
function getBindingsFor(node: MarkdownNode): { node: MarkdownNode } {
  // 如果节点类型被禁用渲染，转换为文本节点
  if (node.type === 'image' && !props.enableImageRender) {
    return {
      node: convertNodeToTextNode(node) as MarkdownNode
    }
  }
  if (node.type === 'code_block' && !props.enableCodeBlockRender) {
    return {
      node: convertNodeToTextNode(node) as MarkdownNode
    }
  }
  if ((node.type === 'latex_block' || node.type === 'latex_inline') && !props.enableFormulaRender) {
    return {
      node: convertNodeToTextNode(node) as MarkdownNode
    }
  }
  
  return {
    node
  }
}

// 检测是否有活动选择（仅在代码块外时返回true，代码块内的选择不应阻止渲染）
function hasActiveSelection(): boolean {
  if (typeof window === 'undefined') return false
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0 || selection.toString().length === 0) return false
  
  // 检查选择范围是否在代码块内
  const range = selection.getRangeAt(0)
  const commonAncestor = range.commonAncestorContainer
  
  // 检查公共祖先节点是否在代码块内
  let checkElement: Element | null = null
  if (commonAncestor instanceof Element) {
    checkElement = commonAncestor
  } else if (commonAncestor.parentElement) {
    checkElement = commonAncestor.parentElement
  }
  
  if (!checkElement) return true // 如果无法确定，保守地返回 true（阻止渲染）
  
  // 使用 closest 向上遍历 DOM 树查找代码块容器
  const hasWrapper = checkElement.closest('.code-block-wrapper') !== null
  const hasMonaco = checkElement.closest('.monaco-editor') !== null
  const hasEditor = checkElement.closest('.code-block-editor') !== null
  const isInCodeBlock = hasWrapper || hasMonaco || hasEditor
  
  // 如果选择在代码块内，返回false（不阻止渲染）
  if (isInCodeBlock) {
    return false
  }
  
  return true
}

// 批次渲染函数
const applyAndMeasure = (size: number) => {
  const start = performance.now()
  const target = Math.min(props.nodes.length, renderedCount.value + Math.max(1, size))

  // 关键：只增加已渲染节点数，不删除已存在的节点
  renderedCount.value = target

  // 清理节点可见性状态
  cleanupNodeVisibility(renderedCount.value)

  const elapsed = performance.now() - start
  adjustAdaptiveBatchSize(elapsed)
  return elapsed
}

// 调整自适应批次大小
function adjustAdaptiveBatchSize(elapsed: number) {
  const budget = batchConfig.value.renderBatchBudgetMs

  if (elapsed > budget * 1.5) {
    // 渲染时间过长，减小批次大小
    adaptiveBatchSize.value = Math.max(1, Math.floor(adaptiveBatchSize.value * 0.8))
  } else if (elapsed < budget * 0.5) {
    // 渲染时间很短，增大批次大小
    adaptiveBatchSize.value = Math.min(batchConfig.value.renderBatchSize * 2, Math.floor(adaptiveBatchSize.value * 1.2))
  } else {
    // 恢复正常批次大小
    adaptiveBatchSize.value = batchConfig.value.renderBatchSize
  }
}

// 清理节点可见性状态
function cleanupNodeVisibility(renderedCount: number) {
  // 清理已渲染节点之前的可见性状态
  for (let i = 0; i < renderedCount; i++) {
    nodeVisibilityState.value.delete(i)
  }
}

// 调度批次渲染
function scheduleBatch(increment: number) {
  // 防止重复触发
  if (isBatchRendering && batchTimeout) {
    return
  }

  // 如果用户正在选择，延迟渲染（但不超过最大延迟次数）
  // 只在选择内容发生变化时延迟（用户正在拖拽选择），如果选择已经稳定，不延迟
  const currentSelection = hasActiveSelection()
  if (currentSelection) {
    const selection = window.getSelection()
    const currentSelectionText = selection?.toString() || ''
    const isSelectionChanging = currentSelectionText !== lastSelectionText
    
    if (isSelectionChanging && selectionDelayCount < MAX_SELECTION_DELAY_COUNT) {
      // 用户正在拖拽选择，延迟渲染
      selectionDelayCount++
      lastSelectionText = currentSelectionText
      if (batchTimeout) {
        clearTimeout(batchTimeout)
      }
      batchTimeout = window.setTimeout(() => scheduleBatch(increment), 100)
      return
    } else if (!isSelectionChanging) {
      // 选择已经稳定，不延迟，继续渲染
      if (selectionDelayCount > 0) {
        selectionDelayCount = 0
        lastSelectionText = ''
      }
    }
  } else {
    // 没有选择，重置状态
    if (selectionDelayCount > 0 || lastSelectionText) {
      selectionDelayCount = 0
      lastSelectionText = ''
    }
  }
  
  // 如果超过最大延迟次数，强制继续渲染
  if (selectionDelayCount >= MAX_SELECTION_DELAY_COUNT) {
    selectionDelayCount = 0 // 重置计数器
  }

  if (batchTimeout) {
    clearTimeout(batchTimeout)
  }

  isBatchRendering = true
  batchTimeout = window.setTimeout(() => {
    const remaining = props.nodes.length - renderedCount.value
    if (remaining > 0) {
      const size = Math.min(remaining, increment)
      applyAndMeasure(size)

      // 继续调度下一批次
      if (renderedCount.value < props.nodes.length) {
        scheduleBatch(adaptiveBatchSize.value)
      } else {
        isBatchRendering = false
      }
    } else {
      isBatchRendering = false
    }
    batchTimeout = null
  }, batchConfig.value.renderBatchDelay)
}

// 初始化批次渲染
function initializeBatchRendering() {
  if (!incrementalRenderingActive.value) {
    renderedCount.value = props.nodes.length
    isBatchRendering = false
    return
  }

  // 防止重复初始化
  if (isBatchRendering) {
    return
  }

  // 清理之前的批次渲染
  if (batchTimeout) {
    clearTimeout(batchTimeout)
    batchTimeout = null
  }

  // 初始批次
  const initialSize = Math.min(
    batchConfig.value.initialRenderBatchSize,
    props.nodes.length
  )
  renderedCount.value = initialSize
  lastNodesLength = props.nodes.length

  // 如果还有剩余节点，调度后续批次
  if (renderedCount.value < props.nodes.length) {
    isBatchRendering = false // 重置标志，允许开始新的批次
    scheduleBatch(adaptiveBatchSize.value)
  } else {
    isBatchRendering = false
  }
}

// 监听节点变化
watch(() => props.nodes.length, (newLength, oldLength) => {
  if (newLength === 0) {
    renderedCount.value = 0
    lastNodesLength = 0
    isBatchRendering = false
    if (batchTimeout) {
      clearTimeout(batchTimeout)
      batchTimeout = null
    }
    return
  }

  const oldLengthValue = oldLength ?? lastNodesLength ?? 0
  lastNodesLength = newLength

  // 如果节点数量增加，继续批次渲染
  if (newLength > oldLengthValue && incrementalRenderingActive.value) {
    // 只有在之前的节点都已渲染，且当前没有正在进行的批次渲染时才继续
    if (renderedCount.value >= oldLengthValue && !isBatchRendering) {
      // 之前的节点都已渲染，继续渲染新节点
      scheduleBatch(adaptiveBatchSize.value)
    }
  } else if (newLength < oldLengthValue) {
    // 节点数量减少，重置渲染计数
    renderedCount.value = Math.min(renderedCount.value, newLength)
    isBatchRendering = false
    if (batchTimeout) {
      clearTimeout(batchTimeout)
      batchTimeout = null
    }
  }
}, { immediate: true })

// 监听增量渲染状态
watch(incrementalRenderingActive, (active) => {
  if (active) {
    initializeBatchRendering()
  } else {
    renderedCount.value = props.nodes.length
    isBatchRendering = false
    if (batchTimeout) {
      clearTimeout(batchTimeout)
      batchTimeout = null
    }
  }
})

// 初始化
onMounted(() => {
  containerRef.value = document.getElementById(`${props.indexKey}-container`) || null

  if (incrementalRenderingActive.value) {
    initializeBatchRendering()
  } else {
    renderedCount.value = props.nodes.length
  }

  // 如果启用虚拟化，初始化视口监听
  if (props.virtualizationEnabled) {
    updateViewportRange()
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const index = parseInt(entry.target.getAttribute('data-node-index') || '0')
        nodeVisibilityState.value.set(index, entry.isIntersecting)
      })
      updateViewportRange()
    }, { rootMargin: '100px' })

    // 观察所有节点
    nextTick(() => {
      const nodes = containerRef.value?.querySelectorAll('[data-node-index]')
      nodes?.forEach(node => observer.observe(node))
    })
  }
})

// 更新视口范围
function updateViewportRange() {
  if (!containerRef.value || !props.virtualizationEnabled) return

  const container = containerRef.value
  const scrollTop = container.scrollTop
  const containerHeight = container.clientHeight
  const itemHeight = averageNodeHeight.value

  const start = Math.floor(scrollTop / itemHeight)
  const end = Math.ceil((scrollTop + containerHeight) / itemHeight) + 10 // 额外渲染10个节点

  liveRange.value = {
    start: Math.max(0, start - 5), // 提前渲染5个节点
    end: Math.min(props.nodes.length, end)
  }
}

// 清理
onUnmounted(() => {
  isBatchRendering = false
  if (batchTimeout) {
    clearTimeout(batchTimeout)
    batchTimeout = null
  }
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
})
</script>

<template>
  <div :id="`${indexKey}-container`" ref="containerRef" class="node-renderer-container">
    <template v-for="item in visibleNodes" :key="item.index">
      <div :data-node-index="item.index" :data-node-type="item.node.type" class="node-wrapper">
        <!-- 代码块节点不使用 transition，避免干扰 Monaco 编辑器 -->
        <component v-if="shouldRenderNode(item.index) && item.node.type !== 'code_block' && typewriter !== false"
          :is="getNodeComponent(item.node)"
          :index-key="`${indexKey || 'markdown-renderer'}-${item.index}`"
          v-bind="getBindingsFor(item.node) as any"
          class="node-content" />

        <!-- 代码块直接渲染，无过渡动画 -->
        <component v-else-if="shouldRenderNode(item.index)" :is="getNodeComponent(item.node)"
          :index-key="`${indexKey || 'markdown-renderer'}-${item.index}`"
          v-bind="getBindingsFor(item.node) as any"
          class="node-content" />

        <!-- 占位符 -->
        <PlaceholderNode v-else :height="nodeHeights.get(item.index) ?? averageNodeHeight"
          :average-height="averageNodeHeight" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.node-renderer-container {
  width: 100%;
  position: relative;
  /* 优化渲染性能 */
  contain: layout style paint;
}

.node-wrapper {
  width: 100%;
  /* 确保节点可以正常选中和复制 */
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}

/* 文本节点和行内数学公式节点使用内联显示，以便它们能够在一行内显示 */
.node-wrapper[data-node-type="text"],
.node-wrapper[data-node-type="latex_inline"] {
  display: inline;
  width: auto;
}

.node-content {
  width: 100%;
  /* 文本节点使用淡入动画，但不改变 DOM 结构 */
  animation: fadeIn 0.3s ease-in;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}
</style>
