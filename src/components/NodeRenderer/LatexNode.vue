<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import type { LatexBlockNode, LatexInlineNode } from '../../types/nodeTypes'

interface Props {
  node: LatexBlockNode | LatexInlineNode
}

const props = defineProps<Props>()

const latexHtml = ref<HTMLElement | null>(null)
const isBlock = props.node.type === 'latex_block'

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

const renderLatex = () => {
  try {
    const formula = props.node.type === 'latex_block'
      ? (props.node as LatexBlockNode).formula
      : (props.node as LatexInlineNode).formula

    // 如果公式为空，显示空内容
    if (!formula || formula.trim().length === 0) {
      // latexHtml.value.innerHTML
      return
    }

    let cleaned = cleanFormula(formula)
    if (isBlock) {
      cleaned = restoreLatexLineBreaks(cleaned)
    }

    // 尝试渲染公式（即使公式在语法上不完全完整，如果 KaTeX 能成功渲染就显示）
    try {
      const rendered = katex.renderToString(cleaned, {
        displayMode: isBlock,
        throwOnError: props.node.loading, // 不抛出错误，而是显示错误信息
      })
      
      // 检查渲染结果是否包含错误信息（KaTeX 会在错误时添加 katex-error 类）
      if (rendered.includes('katex-error')) {
        // 如果包含错误，不显示任何内容，避免显示中间态乱码
        if(!props.node.loading) {
          latexHtml.value!.textContent = props.node.raw ?? ''
          // return
        }
        console.warn('LaTeX 渲染失败，包含错误信息:', rendered)
        return
      }
      // 渲染成功且没有错误，显示渲染结果
      latexHtml.value!.innerHTML = rendered ?? '' 
    } catch (renderError) {
      // console.warn('LaTeX 渲染失败:', renderError)
    }
  } catch (error) {
    // 最外层错误处理，不显示任何内容，避免显示错误信息
    console.warn('LaTeX 渲染异常:', error)
  }
}

onMounted(() => {
  renderLatex()
})

watch(() => props.node, () => {
  renderLatex()
}, { deep: true })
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

