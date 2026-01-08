<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import type { LatexBlockNode, LatexInlineNode } from '../../types/nodeTypes'

interface Props {
  node: LatexBlockNode | LatexInlineNode
}

const props = defineProps<Props>()

const latexHtml = ref<HTMLElement | null>(null)
const isBlock = props.node.type === 'latex_block'
const lastRenderedFormula = ref<string>('')
const updateTimer = ref<number | null>(null)

// 清理公式内容
const cleanFormula = (formula: string): string => {
  return formula
    .replace(/<br\s*\/?>/gi, isBlock ? '\n' : ' ')
    .replace(/<\/?[^>]+>/g, '') // 移除所有HTML标签
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim()
}

// 恢复 LaTeX 换行符
const restoreLatexLineBreaks = (formula: string): string => {
  if (!isBlock) return formula

  // 恢复 LaTeX 换行符
  let cleaned = formula
    .replace(/&\s*\\\s+/g, '&\\\\')
    .replace(/([0-9xyz]'?)\s*\\\s+/g, '$1\\\\')
    .replace(/([^\\])\s*\\\s*\\end\{/g, '$1\\\\\\end{')
    .replace(/\\begin\{[^}]+\}\s*\\\s+/g, (match: string) => match.replace(/\s*\\\s+$/, '\\\\'))
    .replace(/\s+\\\s+/g, (match: string, offset: number, str: string) => {
      const before = str.substring(Math.max(0, offset - 10), offset)
      const after = str.substring(offset + match.length, offset + match.length + 10)
      if (/[a-zA-Z]\\$/.test(before) || /^\\[a-zA-Z]/.test(after)) {
        return match
      }
      return '\\\\'
    })
    .replace(/\\\s*$/gm, '\\\\')

  return cleaned
}

// 检查用户是否在数学公式中有选择
const hasSelectionInLatex = (): boolean => {
  if (typeof window === 'undefined' || !latexHtml.value) return false
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0 || selection.toString().length === 0) return false
  const range = selection.getRangeAt(0)
  const commonAncestor = range.commonAncestorContainer
  return latexHtml.value.contains(commonAncestor as Node)
}

const renderLatex = () => {
  try {
    const formula = props.node.type === 'latex_block'
      ? (props.node as LatexBlockNode).formula
      : (props.node as LatexInlineNode).formula

    // 如果公式为空，显示空内容
    if (!formula || formula.trim().length === 0) {
      return
    }

    let cleaned = cleanFormula(formula)
    if (isBlock) {
      cleaned = restoreLatexLineBreaks(cleaned)
    }

    // 如果公式内容没有变化，且用户正在选择，跳过更新
    if (cleaned === lastRenderedFormula.value && hasSelectionInLatex()) {
      return
    }

    // 如果用户正在选择且公式内容有变化，延迟更新
    if (hasSelectionInLatex() && cleaned !== lastRenderedFormula.value) {
      // 清除之前的延迟定时器
      if (updateTimer.value !== null) {
        clearTimeout(updateTimer.value)
      }
      
      // 延迟 300ms 后更新（给用户时间完成选择）
      updateTimer.value = window.setTimeout(() => {
        if (!hasSelectionInLatex()) {
          doRenderLatex(cleaned)
        }
        updateTimer.value = null
      }, 300)
      return
    }

    // 立即更新
    doRenderLatex(cleaned)
  } catch (error) {
    console.warn('LaTeX 渲染异常:', error)
  }
}

const doRenderLatex = (cleaned: string) => {
  try {
    // 尝试渲染公式（即使公式在语法上不完全完整，如果 KaTeX 能成功渲染就显示）
    try {
      const rendered = katex.renderToString(cleaned, {
        displayMode: isBlock,
        throwOnError: props.node.loading,
      })
      
      // 检查渲染结果是否包含错误信息（KaTeX 会在错误时添加 katex-error 类）
      if (rendered.includes('katex-error')) {
        if(!props.node.loading) {
          latexHtml.value!.textContent = props.node.raw ?? ''
        }
        console.warn('LaTeX 渲染失败，包含错误信息:', rendered)
        return
      }
      
      // 渲染成功且没有错误，显示渲染结果
      latexHtml.value!.innerHTML = rendered ?? ''
      lastRenderedFormula.value = cleaned
    } catch (renderError) {
      // console.warn('LaTeX 渲染失败:', renderError)
    }
  } catch (error) {
    console.warn('LaTeX 渲染异常:', error)
  }
}

onMounted(() => {
  renderLatex()
})

watch(() => props.node, () => {
  renderLatex()
}, { deep: true })

// 清理定时器
onBeforeUnmount(() => {
  if (updateTimer.value !== null) {
    clearTimeout(updateTimer.value)
    updateTimer.value = null
  }
})
</script>

<template>
  <span
    v-if="!isBlock"
    class="latex-inline"
    ref="latexHtml"
  />
  <div
    v-else
    class="latex-block"
    ref="latexHtml"
  />
</template>

<style scoped>
.latex-inline {
  display: inline;
  font-size: 1.1em;
}

.latex-block {
  margin: 1em 0;
  text-align: center;
  overflow-x: auto;
}

:deep(.katex) {
  font-size: 1.1em;
}

:deep(.katex-display) {
  margin: 1em 0;
}

/* 占位符样式 */
.latex-placeholder {
  display: inline-block;
  padding: 2px 4px;
  background: #f5f5f5;
  border-radius: 2px;
  font-family: monospace;
}

/* 错误样式 */
.latex-error {
  display: inline-block;
  padding: 2px 4px;
  background: #ffe6e6;
  /* border: 1px solid #ff9999; */
  border-radius: 2px;
  font-family: monospace;
  /* color: #cc0000; */
}
</style>

