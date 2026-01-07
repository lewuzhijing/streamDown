<script setup lang="ts">
import { ref, watch, computed, markRaw } from 'vue'
import NodeRenderer from './NodeRenderer/NodeRenderer.vue'
import { getMarkdown, parseMarkdownToStructure } from 'stream-markdown-parser'
import type { ParsedNode, ParseOptions, MarkdownIt } from 'stream-markdown-parser'
import type { MarkdownNode } from '../types/nodeTypes'

// Props定义
interface Props {
  streamContent?: string // 流式内容
  streaming?: boolean // 是否正在流式输出
  parseOptions?: ParseOptions // stream-markdown-parser 解析选项
  customMarkdownIt?: (md: MarkdownIt) => MarkdownIt // 自定义 markdown-it 配置
}

const props = withDefaults(defineProps<Props>(), {
  streamContent: '',
  streaming: false,
  parseOptions: () => ({}),
  customMarkdownIt: undefined
})

// 创建 markdown-it 实例
const instanceMsgId = `streamdown-${Date.now()}-${Math.random().toString(36).slice(2)}`
const defaultMd = getMarkdown(instanceMsgId)
const mdInstance = computed(() => {
  const base = defaultMd
  return props.customMarkdownIt ? props.customMarkdownIt(base) : base
})

// 合并解析选项
const mergedParseOptions = computed(() => {
  const base = props.parseOptions ?? {}
  return {
    ...base,
    final: !props.streaming,
  } as ParseOptions
})

// 状态管理
const parsedNodes = ref<MarkdownNode[]>([])

/**
 * 将 stream-markdown-parser 的 ParsedNode 转换为 MarkdownNode
 */
function convertParsedNodeToMarkdownNode(parsedNode: ParsedNode, index: number, isStreaming: boolean = false): MarkdownNode {
  const base = {
    type: parsedNode.type as any,
    index,
  }

  // 根据节点类型转换，直接使用 parsedNode 自带字段
  switch (parsedNode.type) {
    case 'heading':
      // 从 text 字段读取内容（stream-markdown-parser 返回的是 text 字段）
      const headingText = (parsedNode as any).text || (parsedNode as any).content || ''
      const headingResult = {
        ...base,
        type: 'heading',
        level: (parsedNode as any).level as 1 | 2 | 3 | 4 | 5 | 6,
        content: headingText,
      } as MarkdownNode
      return headingResult

    case 'paragraph':
      // 从 raw 字段或 children 中提取内容（stream-markdown-parser 返回的是 raw 字段或 children）
      const paragraphRaw = (parsedNode as any).raw || ''
      const paragraphChildren = (parsedNode as any).children || []
      // 如果 raw 为空，尝试从 children 中提取文本
      let paragraphText = paragraphRaw
      if (!paragraphText && paragraphChildren.length > 0) {
        paragraphText = paragraphChildren.map((child: any) => child.content || child.text || child.raw || '').join('')
      }
      const paragraphResult = {
        ...base,
        type: 'paragraph',
        content: paragraphText || (parsedNode as any).content || '',
      } as MarkdownNode
      return paragraphResult

    case 'code_block':
      // 从 code 字段读取内容（stream-markdown-parser 返回的是 code 字段）
      const parsedCode = (parsedNode as any).code
      const parsedRaw = (parsedNode as any).raw
      const parsedContent = (parsedNode as any).content
      const codeBlockCode = parsedCode || parsedRaw || parsedContent || ''
      const codeBlockResult = {
        ...base,
        type: 'code_block',
        code: codeBlockCode,
        language: (parsedNode as any).language || (parsedNode as any).lang || (parsedNode as any).info || undefined,
      } as MarkdownNode
      return codeBlockResult

    case 'math_block':
      return {
        ...base,
        type: 'latex_block',
        formula: (parsedNode as any).formula || (parsedNode as any).content || '',
        raw: (parsedNode as any).raw || (parsedNode as any).formula || (parsedNode as any).content || '',
        loading: (parsedNode as any).loading ?? isStreaming,
      } as MarkdownNode

    case 'math_inline':
      return {
        ...base,
        type: 'latex_inline',
        formula: (parsedNode as any).formula || (parsedNode as any).content || '',
        raw: (parsedNode as any).raw || (parsedNode as any).formula || (parsedNode as any).content || '',
        loading: (parsedNode as any).loading ?? isStreaming,
      } as MarkdownNode

    case 'image':
      const imageSrc = (parsedNode as any).src || ''
      const imageAlt = (parsedNode as any).alt || ''
      const imageTitle = (parsedNode as any).title
      return {
        ...base,
        type: 'image',
        src: imageSrc,
        alt: imageAlt,
        title: imageTitle,
      } as MarkdownNode

    case 'list':
      return {
        ...base,
        type: 'list',
        ordered: (parsedNode as any).ordered || false,
        items: ((parsedNode as any).items || []).map((item: any, idx: number) => ({
          type: 'list_item' as const,
          index: index * 1000 + idx,
          content: item.content || item.text || '',
        })),
      } as MarkdownNode

    case 'blockquote':
      // 从 raw 字段或 children 中提取内容
      const blockquoteRaw = (parsedNode as any).raw || ''
      const blockquoteChildren = (parsedNode as any).children || []
      let blockquoteText = blockquoteRaw
      if (!blockquoteText && blockquoteChildren.length > 0) {
        blockquoteText = blockquoteChildren.map((child: any) => child.content || child.text || child.raw || '').join('')
      }
      return {
        ...base,
        type: 'blockquote',
        content: blockquoteText || (parsedNode as any).content || '',
      } as MarkdownNode

    case 'table':
      return {
        ...base,
        type: 'table',
        headers: (parsedNode as any).headers || [],
        rows: (parsedNode as any).rows || [],
      } as MarkdownNode

    case 'thematic_break':
      return {
        ...base,
        type: 'hr',
      } as MarkdownNode

    case 'text':
    default:
      return {
        ...base,
        type: 'text',
        content: (parsedNode as any).content || (parsedNode as any).text || (parsedNode as any).value || '',
      } as MarkdownNode
  }
}

/**
 * 解析内容为节点（使用 stream-markdown-parser）
 */
const parseContent = (content: string, final: boolean = false) => {
  if (!content || content.trim().length === 0) {
    parsedNodes.value = []
    return
  }

  try {
    // 使用 stream-markdown-parser 解析
    const parseOptions: ParseOptions = {
      ...mergedParseOptions.value,
      final: final,
    }

    const parsed = parseMarkdownToStructure(content, mdInstance.value, parseOptions)
    console.log('parsed', parsed)
    // 转换为 MarkdownNode 格式
    const converted: MarkdownNode[] = []
    let currentIndex = 0
    for (const node of parsed) {
      // 如果段落节点包含 math_inline 或 image 子节点，需要展开为多个节点
      if (node.type === 'paragraph' && (node as any).children) {
        const paragraphChildren = (node as any).children || []
        const imageChildren = paragraphChildren.filter((child: any) => child.type === 'image')
        const mathChildren = paragraphChildren.filter((child: any) => child.type === 'math_inline' || child.type === 'math_block')
        const hasSpecialChildren = mathChildren.length > 0 || imageChildren.length > 0
        
        if (hasSpecialChildren) {
          // 展开段落：将文本、数学公式和图片分离为独立节点
          const expandedNodes: MarkdownNode[] = []
          let textAccumulator = ''
          
          for (const child of paragraphChildren) {
            if (child.type === 'math_inline' || child.type === 'math_block') {
              // 如果有累积的文本，先添加文本节点
              if (textAccumulator.trim()) {
                expandedNodes.push({
                  type: 'text',
                  index: currentIndex++,
                  content: textAccumulator,
                } as MarkdownNode)
                textAccumulator = ''
              }
              // 添加数学公式节点
              const childFormula = child.formula || child.content || ''
              expandedNodes.push({
                type: child.type === 'math_block' ? 'latex_block' : 'latex_inline',
                index: currentIndex++,
                formula: childFormula,
                raw: child.raw || childFormula,
                loading: child.loading ?? props.streaming,
              } as MarkdownNode)
            } else if (child.type === 'image') {
              // 如果有累积的文本，先添加文本节点
              if (textAccumulator.trim()) {
                expandedNodes.push({
                  type: 'text',
                  index: currentIndex++,
                  content: textAccumulator,
                } as MarkdownNode)
                textAccumulator = ''
              }
              // 添加图片节点
              const imageNode = convertParsedNodeToMarkdownNode(child, currentIndex, props.streaming)
              expandedNodes.push(imageNode)
              currentIndex++
            } else {
              // 累积文本内容
              const childText = child.content || child.text || child.raw || ''
              textAccumulator += childText
            }
          }
          // 添加剩余的文本
          if (textAccumulator.trim()) {
            expandedNodes.push({
              type: 'text',
              index: currentIndex++,
              content: textAccumulator,
            } as MarkdownNode)
          }
          
          if (expandedNodes.length > 0) {
            converted.push(...expandedNodes)
            continue
          }
        }
      }
      
      // 普通节点转换
      const convertedNode = convertParsedNodeToMarkdownNode(node, currentIndex, props.streaming)
      converted.push(convertedNode)
      currentIndex++
    }
    parsedNodes.value = markRaw(converted)
  } catch (error) {
    console.error('Markdown 解析错误:', error)
    // 解析失败时返回一个文本节点
    parsedNodes.value = [{
      type: 'text',
      index: 0,
      content: content,
    }]
  }
}


/**
 * 处理流式内容变化
 */
watch(
  () => props.streamContent,
  (content) => {
    if (!content) {
      parsedNodes.value = []
      return
    }
    parseContent(content, !props.streaming)
  },
  { immediate: true }
)
</script>

<template>
  <div id="streamdown-container" class="streamdown-container">
    <NodeRenderer :nodes="parsedNodes" :index-key="'streamdown'" :incremental-rendering="streaming" :typewriter="true"
      :batch-config="{
        initialRenderBatchSize: 40,
        renderBatchSize: 16,
        renderBatchDelay: 16,
        renderBatchBudgetMs: 6
      }" />
  </div>
</template>

<style scoped>
.streamdown-container {
  width: 100%;
  max-width: 100%;
  margin: 0 auto;
  padding: 20px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
    'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue',
    sans-serif;
  line-height: 1.6;
  color: #333;
  background: #fff;
  /* 优化渲染性能，减少布局抖动 */
  contain: layout style paint;
  will-change: contents;
}

/* Markdown基础样式 */
:deep(h1) {
  font-size: 2em;
  font-weight: bold;
  margin: 0.67em 0;
  border-bottom: 2px solid #eaecef;
  padding-bottom: 0.3em;
}

:deep(h2) {
  font-size: 1.5em;
  font-weight: bold;
  margin: 0.83em 0;
  border-bottom: 1px solid #eaecef;
  padding-bottom: 0.3em;
}

:deep(h3) {
  font-size: 1.25em;
  font-weight: bold;
  margin: 1em 0;
}

:deep(h4) {
  font-size: 1.1em;
  font-weight: bold;
  margin: 1.33em 0;
}

:deep(h5) {
  font-size: 1em;
  font-weight: bold;
  margin: 1.67em 0;
}

:deep(h6) {
  font-size: 0.9em;
  font-weight: bold;
  margin: 2em 0;
}

:deep(p) {
  margin: 1em 0;
}

:deep(ul),
:deep(ol) {
  margin: 1em 0;
  padding-left: 2em;
}

:deep(li) {
  margin: 0.5em 0;
}

:deep(blockquote) {
  margin: 1em 0;
  padding: 0 1em;
  color: #6a737d;
  border-left: 4px solid #dfe2e5;
}

:deep(table) {
  border-collapse: collapse;
  margin: 1em 0;
  width: 100%;
}

:deep(th),
:deep(td) {
  border: 1px solid #dfe2e5;
  padding: 0.6em 1em;
  text-align: left;
}

:deep(th) {
  background-color: #f6f8fa;
  font-weight: 600;
}

:deep(code) {
  background-color: rgba(175, 184, 193, 0.2);
  padding: 0.2em 0.4em;
  border-radius: 3px;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 0.9em;
}

:deep(pre) {
  background-color: #f6f8fa;
  border-radius: 6px;
  padding: 16px;
  overflow-x: auto;
  margin: 1em 0;
  position: relative;
  /* 减少代码块渲染时的布局抖动 */
  contain: layout style;
  min-height: 1em;
  /* 确保代码块在流式渲染过程中也可以选中和复制 */
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
  /* 确保可以交互 */
  pointer-events: auto;
}

/* LaTeX公式样式 */
:deep(.katex) {
  font-size: 1.1em;
}

:deep(.katex-display) {
  margin: 1em 0;
  text-align: center;
}

/* 链接样式 */
:deep(a) {
  color: #0366d6;
  text-decoration: none;
}

:deep(a:hover) {
  text-decoration: underline;
}

/* 水平分割线 */
:deep(hr) {
  border: none;
  border-top: 2px solid #eaecef;
  margin: 2em 0;
}
</style>
