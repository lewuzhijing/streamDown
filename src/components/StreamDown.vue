<script setup lang="ts">
import { ref, onMounted, watch, nextTick, onUnmounted } from 'vue'
import { marked } from 'marked'
import hljs from 'highlight.js'
import 'highlight.js/styles/github-dark.css'
import katex from 'katex'
import 'katex/dist/katex.min.css'

// Props定义
interface Props {
  streamContent?: string // 流式内容
  streaming?: boolean // 是否正在流式输出
  speed?: number // 流式输出速度（字符/毫秒）
}

const props = withDefaults(defineProps<Props>(), {
  streamContent: '',
  streaming: false,
  speed: 10 // 默认每10ms输出一个字符
})

// 状态管理
const displayContent = ref('')
const renderedHtml = ref('')
const imageCache = new Set<string>() // 图片URL缓存，防止重复加载
const renderedImages = new Map<string, boolean>() // 已渲染的图片

// 流式渲染函数
let streamTimer: number | null = null
let currentIndex = 0

const startStreaming = (content: string) => {
  if (streamTimer) {
    clearInterval(streamTimer)
  }

  displayContent.value = ''
  currentIndex = 0

  const stream = () => {
    if (currentIndex < content.length) {
      // 每次增加一个字符，但尝试保持Markdown块完整性
      const nextChunk = getNextChunk(content, currentIndex)
      displayContent.value = content.substring(0, currentIndex + nextChunk.length)
      currentIndex += nextChunk.length

      nextTick(() => {
        renderMarkdown()
      })
    } else {
      if (streamTimer) {
        clearInterval(streamTimer)
        streamTimer = null
      }
    }
  }

  streamTimer = setInterval(stream, props.speed) as unknown as number
  stream() // 立即执行一次
}

// 获取下一个块（尝试保持Markdown块完整性）
const getNextChunk = (content: string, index: number): string => {
  // 如果当前位置在代码块内，尝试一次输出整个代码块
  const remaining = content.substring(index)

  // 检查是否在代码块内
  const codeBlockMatch = remaining.match(/^```[\s\S]*?```/)
  if (codeBlockMatch && remaining.startsWith('```')) {
    return codeBlockMatch[0]
  }

  // 检查是否在LaTeX公式内
  const latexBlockMatch = remaining.match(/^\$\$[\s\S]*?\$\$/)
  if (latexBlockMatch && remaining.startsWith('$$')) {
    return latexBlockMatch[0]
  }

  const latexInlineMatch = remaining.match(/^\$[^$\n]+\$/)
  if (latexInlineMatch && remaining.startsWith('$') && !remaining.startsWith('$$')) {
    return latexInlineMatch[0]
  }

  // 检查是否在图片标记内
  const imageMatch = remaining.match(/^!\[.*?\]\(.*?\)/)
  if (imageMatch) {
    return imageMatch[0]
  }

  // 默认每次输出一个字符
  return remaining[0] || ''
}

// 渲染Markdown
const renderMarkdown = () => {
  if (!displayContent.value) {
    renderedHtml.value = ''
    return
  }

  try {
    // 配置marked选项
    marked.use({
      breaks: true,
      gfm: true
    })

    // 代码高亮在后续DOM处理中完成

    // 渲染Markdown（代码高亮在DOM中处理，避免类型问题）
    let html = marked.parse(displayContent.value) as string

    // 处理LaTeX公式
    html = renderLatex(html)

    // 处理图片（防重复、防闪烁）
    html = processImages(html)

    renderedHtml.value = html

    // 等待DOM更新后处理代码块和公式
    nextTick(() => {
      highlightCodeBlocks()
      renderLatexInDOM()
      handleImageLoading()
      // 流式输出时自动滚动到底部
      if (props.streaming) {
        scrollToBottom()
      }
    })
  } catch (error) {
    console.error('Markdown渲染错误:', error)
    renderedHtml.value = '<p>渲染错误，请检查内容格式</p>'
  }
}

// 处理LaTeX公式（在HTML字符串中）
const renderLatex = (html: string): string => {
  // 处理块级公式 $$...$$
  // 使用非贪婪匹配，支持多行公式
  html = html.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
    // 如果已经包含katex，说明已经渲染过
    if (match.includes('katex')) {
      return match
    }
    try {
      // 清理公式内容：移除HTML标签，解码HTML实体，恢复换行
      let cleanFormula = formula
        .replace(/<br\s*\/?>/gi, '\n')           // 将<br>转换为换行
        .replace(/<\/?[^>]+>/g, '')             // 移除所有HTML标签
        // 解码HTML实体（必须在处理反斜杠之前）
        .replace(/&#39;/g, "'")                  // 将&#39;转换为单引号
        .replace(/&#x27;/g, "'")                 // 将&#x27;转换为单引号
        .replace(/&quot;/g, '"')                  // 将&quot;转换为双引号
        .replace(/&nbsp;/g, ' ')                 // 将&nbsp;转换为空格
        .replace(/&lt;/g, '<')                   // 将&lt;转换为<
        .replace(/&gt;/g, '>')                   // 将&gt;转换为>
        .replace(/&amp;/g, '&')                  // 将&amp;转换为&（必须在最后）

      // 恢复LaTeX换行符：marked可能将 \\ 转换成 \ 或 \ 
      // 关键：需要将单独的 \ 恢复成 \\（用于LaTeX换行）
      // 但要注意不要将其他转义字符（如 \theta, \cos, \sin）也转换
      // 策略：在特定上下文中恢复 \\，比如在 & 后面，或者在行尾
      // 1. 在 & 后面的 \ 通常是换行符（矩阵行分隔符）
      cleanFormula = cleanFormula.replace(/&\s*\\\s+/g, '&\\\\')
      // 2. 在数字或变量后的 \ 通常是换行符（如 0 \ 或 x \）
      cleanFormula = cleanFormula.replace(/([0-9xyz]'?)\s*\\\s+/g, '$1\\\\')
      // 3. 在 \end{...} 前的 \ 通常是换行符（但要注意不要匹配 \end 本身）
      cleanFormula = cleanFormula.replace(/([^\\])\s*\\\s*\\end\{/g, '$1\\\\\\end{')
      // 4. 在 \begin{...} 后的 \ 通常是换行符
      cleanFormula = cleanFormula.replace(/\\begin\{[^}]+\}\s*\\\s+/g, (match: string) => match.replace(/\s*\\\s+$/, '\\\\'))
      // 5. 通用的：空格+反斜杠+空格 通常是换行符（但要排除 LaTeX 命令）
      // 先处理特殊情况，再处理通用情况
      cleanFormula = cleanFormula.replace(/\s+\\\s+/g, (match: string, offset: number, str: string) => {
        // 检查前后是否是 LaTeX 命令的一部分
        const before = str.substring(Math.max(0, offset - 10), offset)
        const after = str.substring(offset + match.length, offset + match.length + 10)
        // 如果是 LaTeX 命令（如 \begin, \end, \cos, \sin, \theta），不转换
        if (/[a-zA-Z]\\$/.test(before) || /^\\[a-zA-Z]/.test(after)) {
          return match // 保持原样
        }
        return '\\\\' // 转换为换行符
      })
      // 6. 行尾的反斜杠通常是换行符
      cleanFormula = cleanFormula.replace(/\\\s*$/gm, '\\\\')

      cleanFormula = cleanFormula.trim()

      if (!cleanFormula) return match

      return katex.renderToString(cleanFormula, {
        displayMode: true,
        throwOnError: false
      })
    } catch (error) {
      console.warn('LaTeX块级公式渲染失败:', formula, error)
      return match // 渲染失败时返回原文本
    }
  })

  // 处理行内公式 $...$
  html = html.replace(/\$([^$\n]+?)\$/g, (match, formula) => {
    // 避免匹配到已经渲染的块级公式
    if (match.includes('katex')) {
      return match
    }
    try {
      // 清理公式内容
      let cleanFormula = formula
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<\/?[^>]+>/g, '')              // 移除所有HTML标签
        .replace(/&nbsp;/g, ' ')
        .replace(/&#39;/g, "'")
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .trim()

      if (!cleanFormula) return match

      return katex.renderToString(cleanFormula, {
        displayMode: false,
        throwOnError: false
      })
    } catch (error) {
      console.warn('LaTeX行内公式渲染失败:', formula, error)
      return match
    }
  })

  return html
}

// 在DOM中渲染LaTeX（用于流式更新）
const renderedLatexSet = new Set<string>() // 记录已渲染的LaTeX公式

const renderLatexInDOM = () => {
  const container = document.getElementById('streamdown-container')
  if (!container) return

  // 查找所有未渲染的LaTeX公式
  const latexBlocks = container.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, h6')
  latexBlocks.forEach((block) => {
    // 如果已经包含katex元素，跳过
    if (block.querySelector('.katex')) {
      return
    }

    const html = block.innerHTML
    const text = block.textContent || ''

    // 检查是否包含LaTeX公式标记
    if (!text.includes('$')) {
      return
    }

    let updatedHtml = html

    // 处理块级公式 $$...$$
    const blockFormulaRegex = /\$\$([\s\S]*?)\$\$/g
    updatedHtml = updatedHtml.replace(blockFormulaRegex, (match, formula) => {
      // 如果已经包含katex，说明已经渲染过
      if (match.includes('katex')) {
        return match
      }

      // 清理公式内容
      let cleanFormula = formula
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/?[^>]+>/g, '')              // 移除所有HTML标签
        .replace(/&nbsp;/g, ' ')
        .replace(/&#39;/g, "'")
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')

      // 恢复LaTeX换行符（与 renderLatex 函数中的逻辑保持一致）
      cleanFormula = cleanFormula.replace(/&\s*\\\s+/g, '&\\\\')
      cleanFormula = cleanFormula.replace(/([0-9xyz]'?)\s*\\\s+/g, '$1\\\\')
      cleanFormula = cleanFormula.replace(/([^\\])\s*\\\s*\\end\{/g, '$1\\\\\\end{')
      cleanFormula = cleanFormula.replace(/\\begin\{[^}]+\}\s*\\\s+/g, (match: string) => match.replace(/\s*\\\s+$/, '\\\\'))
      cleanFormula = cleanFormula.replace(/\s+\\\s+/g, (match: string, offset: number, str: string) => {
        const before = str.substring(Math.max(0, offset - 10), offset)
        const after = str.substring(offset + match.length, offset + match.length + 10)
        if (/[a-zA-Z]\\$/.test(before) || /^\\[a-zA-Z]/.test(after)) {
          return match
        }
        return '\\\\'
      })
      cleanFormula = cleanFormula.replace(/\\\s*$/gm, '\\\\')
      cleanFormula = cleanFormula.trim()

      const formulaKey = `block:${cleanFormula}`
      // 如果已经渲染过，跳过
      if (renderedLatexSet.has(formulaKey)) {
        return match
      }

      try {
        renderedLatexSet.add(formulaKey)
        return katex.renderToString(cleanFormula, {
          displayMode: true,
          throwOnError: false
        })
      } catch (error) {
        console.warn('LaTeX块级公式DOM渲染失败:', cleanFormula, error)
        return match
      }
    })

    // 处理行内公式 $...$（在块级公式处理之后，避免冲突）
    // 只处理不包含katex且不是块级公式的$...$
    updatedHtml = updatedHtml.replace(/\$([^$\n]+?)\$/g, (match, formula) => {
      // 如果已经包含katex，跳过（已经被渲染过）
      if (match.includes('katex')) {
        return match
      }

      // 检查前后是否有$，如果有则可能是块级公式的一部分
      const matchIndex = updatedHtml.indexOf(match)
      if (matchIndex === -1) return match

      const beforeChar = updatedHtml[matchIndex - 1]
      const afterChar = updatedHtml[matchIndex + match.length]
      if (beforeChar === '$' || afterChar === '$') {
        return match // 跳过，可能是块级公式的一部分
      }

      // 清理公式内容
      let cleanFormula = formula
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .trim()

      const formulaKey = `inline:${cleanFormula}`
      if (renderedLatexSet.has(formulaKey)) {
        return match
      }

      try {
        renderedLatexSet.add(formulaKey)
        return katex.renderToString(cleanFormula, {
          displayMode: false,
          throwOnError: false
        })
      } catch (error) {
        console.warn('LaTeX行内公式DOM渲染失败:', cleanFormula, error)
        return match
      }
    })

    if (updatedHtml !== html) {
      block.innerHTML = updatedHtml
    }
  })
}

// 处理图片（防重复、防闪烁）
const processImages = (html: string): string => {
  return html.replace(/<img[^>]+src="([^"]+)"[^>]*>/gi, (_match, src) => {
    // 检查是否已经渲染过
    if (renderedImages.has(src)) {
      // 如果已渲染，返回已存在的图片（不重复创建）
      return `<img src="${src}" class="streamdown-image" data-rendered="true" data-src="${src}" style="display: block; opacity: 1;" />`
    }

    // 标记为已渲染
    renderedImages.set(src, true)
    imageCache.add(src)

    // 添加加载处理，防止闪烁
    return `<img src="${src}" class="streamdown-image" data-src="${src}" loading="lazy" onload="this.style.opacity='1'; this.onload=null;" onerror="this.style.display='none';" style="opacity: 0; transition: opacity 0.3s ease-in-out; display: block;" />`
  })
}

// 高亮代码块（确保无布局抖动）
const highlightedCodeBlocks = new Set<Element>() // 记录已高亮的代码块

const highlightCodeBlocks = () => {
  const container = document.getElementById('streamdown-container')
  if (!container) return

  const codeBlocks = container.querySelectorAll('pre code')
  codeBlocks.forEach((block) => {
    // 如果已经高亮过，跳过
    if (highlightedCodeBlocks.has(block)) {
      return
    }

    // 检查代码块是否完整（避免在流式渲染过程中高亮不完整的代码块）
    const preElement = block.parentElement
    if (!preElement) return

    // 如果代码块还在变化中，暂时不处理（通过检查是否有未闭合的标记）
    const code = block.textContent || ''
    if (!code.trim()) return

    const language = (block.className.match(/language-(\w+)/) || [])[1] || ''

    try {
      // 保存原始高度，避免布局抖动
      const originalHeight = preElement.offsetHeight

      if (language && hljs.getLanguage(language)) {
        block.innerHTML = hljs.highlight(code, { language }).value
      } else {
        block.innerHTML = hljs.highlightAuto(code).value
      }

      block.classList.add('hljs')
      highlightedCodeBlocks.add(block)

      // 确保高度稳定
      if (preElement.offsetHeight !== originalHeight) {
        preElement.style.minHeight = `${originalHeight}px`
      }
    } catch (error) {
      console.warn('代码高亮失败:', error)
      highlightedCodeBlocks.add(block) // 即使失败也标记，避免重复尝试
    }
  })
}

// 处理图片加载（安全的方式）
const handleImageLoading = () => {
  const container = document.getElementById('streamdown-container')
  if (!container) return

  const images = container.querySelectorAll('img[data-needs-load="true"]')
  images.forEach((img) => {
    const imgElement = img as HTMLImageElement
    imgElement.removeAttribute('data-needs-load')

    // 如果图片已经加载完成
    if (imgElement.complete && imgElement.naturalHeight !== 0) {
      imgElement.style.opacity = '1'
      return
    }

    // 添加加载事件监听
    imgElement.onload = () => {
      imgElement.style.opacity = '1'
      imgElement.onload = null
      // 图片加载完成后，如果正在流式输出，滚动到底部
      if (props.streaming) {
        scrollToBottom()
      }
    }

    imgElement.onerror = () => {
      imgElement.style.display = 'none'
      imgElement.onerror = null
    }
  })
}

// 检查是否在底部（或接近底部）
const isNearBottom = (element: HTMLElement, threshold: number = 100): boolean => {
  const scrollTop = element.scrollTop
  const scrollHeight = element.scrollHeight
  const clientHeight = element.clientHeight
  // 距离底部小于 threshold 像素时认为在底部
  return scrollHeight - scrollTop - clientHeight < threshold
}

// 滚动到底部（仅在用户已在底部时）
const scrollToBottom = () => {
  // 尝试在容器上滚动，如果容器不可滚动，则在窗口上滚动
  const container = document.getElementById('streamdown-container')
  if (!container) return

  // 使用 requestAnimationFrame 确保在 DOM 更新后滚动
  requestAnimationFrame(() => {
    // 检查容器是否可以滚动
    const canScroll = container.scrollHeight > container.clientHeight

    if (canScroll) {
      // 容器可滚动，检查用户是否在底部
      if (isNearBottom(container)) {
        // 用户在底部，自动滚动
        container.scrollTo({
          top: container.scrollHeight,
          behavior: 'smooth'
        })
      }
    } else {
      // 容器不可滚动，检查窗口是否在底部
      if (isNearBottom(document.documentElement)) {
        // 窗口在底部，自动滚动
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: 'smooth'
        })
      }
    }
  })
}

// 监听流式内容变化
watch(() => props.streamContent, (newContent, oldContent) => {
  if (!newContent) {
    // 内容被清空
    displayContent.value = ''
    currentIndex = 0
    if (streamTimer) {
      clearInterval(streamTimer)
      streamTimer = null
    }
    renderedHtml.value = ''
    return
  }

  if (props.streaming) {
    // 流式输出中
    // 如果内容在逐步增长（外部流式传递），直接更新显示内容
    if (oldContent && newContent.length > oldContent.length && newContent.startsWith(oldContent)) {
      // 外部流式传递，直接使用新内容
      displayContent.value = newContent
      currentIndex = newContent.length
      // 停止内部定时器（如果存在）
      if (streamTimer) {
        clearInterval(streamTimer)
        streamTimer = null
      }
      // 立即渲染（外部已控制更新频率）
      nextTick(() => {
        renderMarkdown()
      })
    } else if (!oldContent || newContent.length <= oldContent.length) {
      // 新内容或重置，启动内部流式输出
      startStreaming(newContent)
    }
  } else {
    // 流式输出结束，显示完整内容
    displayContent.value = newContent
    currentIndex = newContent.length
    if (streamTimer) {
      clearInterval(streamTimer)
      streamTimer = null
    }
    renderMarkdown()
  }
}, { immediate: true })

watch(() => props.streaming, (isStreaming) => {
  if (!isStreaming && streamTimer) {
    clearInterval(streamTimer)
    streamTimer = null
  }
})

// 组件卸载时清理
onUnmounted(() => {
  if (streamTimer) {
    clearInterval(streamTimer)
  }
  imageCache.clear()
  renderedImages.clear()
  renderedLatexSet.clear()
  highlightedCodeBlocks.clear()
})

// 初始化
onMounted(() => {
  // 组件仅支持流式渲染，初始化时无需特殊处理
})
</script>

<template>
  <div id="streamdown-container" class="streamdown-container">
    <div v-html="renderedHtml" class="streamdown-content"></div>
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
}

.streamdown-content {
  width: 100%;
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
}

:deep(pre code) {
  background-color: transparent;
  padding: 0;
  border-radius: 0;
  font-size: 0.9em;
  line-height: 1.45;
  display: block;
  overflow-x: auto;
}

/* 代码高亮样式 */
:deep(.hljs) {
  background: transparent;
}

/* 图片样式 */
:deep(.streamdown-image) {
  max-width: 100%;
  height: auto;
  margin: 1em 0;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  display: block;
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