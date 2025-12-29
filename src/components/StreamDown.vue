<script setup lang="ts">
import { ref, onMounted, watch, nextTick, onUnmounted } from 'vue'
import { marked } from 'marked'
import katex from 'katex'
import hljs from 'highlight.js'
import 'katex/dist/katex.min.css'
import 'highlight.js/styles/github.min.css'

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
const loadedImages = new Map<string, HTMLImageElement>() // 已加载完成的图片元素缓存
const imageDimensions = new Map<string, { width: number; height: number }>() // 图片尺寸缓存

// 增量渲染相关状态
const lastRenderedLength = ref(0) // 上次渲染的内容长度
const containerRef = ref<HTMLElement | null>(null) // 容器引用
let rafId: number | null = null // requestAnimationFrame ID
let pendingUpdate = false // 是否有待处理的更新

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

      scheduleUpdate()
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

// 保存用户选择状态
const saveSelection = (): { start: number; end: number; node: Node | null } | null => {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return null

  const range = selection.getRangeAt(0)
  const container = containerRef.value
  if (!container || !container.contains(range.commonAncestorContainer)) return null

  // 计算相对于容器的偏移量
  const preRange = range.cloneRange()
  preRange.selectNodeContents(container)
  preRange.setEnd(range.startContainer, range.startOffset)
  const start = preRange.toString().length

  preRange.setEnd(range.endContainer, range.endOffset)
  const end = preRange.toString().length

  return { start, end, node: range.commonAncestorContainer }
}

// 恢复用户选择状态
const restoreSelection = (saved: { start: number; end: number } | null) => {
  if (!saved || !containerRef.value) return

  const selection = window.getSelection()
  if (!selection) return

  try {
    const range = document.createRange()
    const container = containerRef.value

    // 简单的文本节点遍历来恢复选择
    let currentPos = 0
    let startNode: Node | null = null
    let startOffset = 0
    let endNode: Node | null = null
    let endOffset = 0

    const walker = document.createTreeWalker(
      container,
      NodeFilter.SHOW_TEXT,
      null
    )

    let node: Node | null
    while ((node = walker.nextNode())) {
      const textLength = node.textContent?.length || 0

      if (!startNode && currentPos + textLength >= saved.start) {
        startNode = node
        startOffset = saved.start - currentPos
      }

      if (!endNode && currentPos + textLength >= saved.end) {
        endNode = node
        endOffset = saved.end - currentPos
        break
      }

      currentPos += textLength
    }

    if (startNode && endNode) {
      range.setStart(startNode, startOffset)
      range.setEnd(endNode, endOffset)
      selection.removeAllRanges()
      selection.addRange(range)
    }
  } catch (error) {
    // 恢复失败时静默处理
    console.warn('恢复选择状态失败:', error)
  }
}

// 增量渲染 Markdown（核心优化方案）
const renderMarkdownIncremental = () => {
  if (!displayContent.value) {
    renderedHtml.value = ''
    lastRenderedLength.value = 0
    return
  }

  // 如果内容长度没有增加，不需要更新
  if (displayContent.value.length <= lastRenderedLength.value) {
    return
  }

  // 保存用户选择状态
  const savedSelection = saveSelection()

  try {
    // 配置 marked 选项
    marked.use({
      breaks: true,
      gfm: true
    })

    // 渲染完整内容（marked 会处理增量部分）
    const currentHtml = marked.parse(displayContent.value) as string
    let html = renderLatex(currentHtml)
    html = processImages(html)

    // 更新渲染的 HTML
    renderedHtml.value = html
    lastRenderedLength.value = displayContent.value.length

    // 等待 DOM 更新后处理
    nextTick(() => {
      highlightCodeBlocks()
      renderLatexInDOM()
      handleImageLoading()

      // 恢复用户选择状态
      if (savedSelection) {
        restoreSelection(savedSelection)
      }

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


// 渲染 Markdown（保留原方法作为备用）
const renderMarkdown = () => {
  if (!displayContent.value) {
    renderedHtml.value = ''
    lastRenderedLength.value = 0
    return
  }

  try {
    // 配置 marked 选项
    marked.use({
      breaks: true,
      gfm: true
    })

    // 渲染 Markdown
    let html = marked.parse(displayContent.value) as string

    // 处理 LaTeX 公式
    html = renderLatex(html)

    // 处理图片（防重复、防闪烁）
    html = processImages(html)

    renderedHtml.value = html
    lastRenderedLength.value = displayContent.value.length

    // 等待 DOM 更新后处理代码块和公式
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

// 预加载图片并获取尺寸
const preloadImage = (src: string): Promise<{ width: number; height: number } | null> => {
  return new Promise((resolve) => {
    // 如果已经有尺寸缓存，直接返回
    if (imageDimensions.has(src)) {
      resolve(imageDimensions.get(src)!)
      return
    }

    const img = new Image()
    img.onload = () => {
      const dimensions = { width: img.naturalWidth, height: img.naturalHeight }
      imageDimensions.set(src, dimensions)
      resolve(dimensions)
    }
    img.onerror = () => {
      resolve(null)
    }
    img.src = src
  })
}

// 处理图片（防重复、防闪烁）
const processImages = (html: string): string => {
  return html.replace(/<img[^>]+src="([^"]+)"[^>]*>/gi, (_match, src) => {
    // 规范化图片URL（移除查询参数中的重复部分，但保留必要的参数）
    const normalizedSrc = src.trim()

    // 检查是否已经渲染过且已加载完成
    if (renderedImages.has(normalizedSrc) && loadedImages.has(normalizedSrc)) {
      // 如果已加载完成，直接返回已加载的图片（避免闪烁）
      const dimensions = imageDimensions.get(normalizedSrc)
      const style = dimensions
        ? `display: block; opacity: 1; width: ${dimensions.width}px; height: ${dimensions.height}px; max-width: 100%; object-fit: contain;`
        : 'display: block; opacity: 1;'
      return `<img src="${normalizedSrc}" class="streamdown-image" data-rendered="true" data-src="${normalizedSrc}" data-loaded="true" data-skip-load="true" style="${style}" />`
    }

    // 检查是否已经渲染过但未加载完成
    if (renderedImages.has(normalizedSrc)) {
      // 如果已渲染但未加载完成，返回占位符样式
      const dimensions = imageDimensions.get(normalizedSrc)
      const placeholderStyle = dimensions
        ? `display: block; opacity: 0; width: ${dimensions.width}px; height: ${dimensions.height}px; max-width: 100%; background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite;`
        : 'display: block; opacity: 0; min-height: 200px; background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite;'
      return `<img src="${normalizedSrc}" class="streamdown-image" data-rendered="true" data-src="${normalizedSrc}" data-needs-load="true" loading="lazy" style="${placeholderStyle}" />`
    }

    // 标记为已渲染
    renderedImages.set(normalizedSrc, true)
    imageCache.add(normalizedSrc)

    // 预加载图片以获取尺寸
    preloadImage(normalizedSrc).then((dimensions) => {
      // 尺寸获取后，更新DOM中的图片样式（如果存在）
      nextTick(() => {
        const container = document.getElementById('streamdown-container')
        if (container) {
          const images = container.querySelectorAll(`img[data-src="${CSS.escape(normalizedSrc)}"]`)
          images.forEach((img) => {
            const imgEl = img as HTMLImageElement
            if (dimensions && !imgEl.complete) {
              // 设置占位符尺寸
              imgEl.style.width = `${dimensions.width}px`
              imgEl.style.height = `${dimensions.height}px`
              imgEl.style.maxWidth = '100%'
            }
          })
        }
      })
    })

    // 添加加载处理，防止闪烁
    const dimensions = imageDimensions.get(normalizedSrc)
    const initialStyle = dimensions
      ? `opacity: 0; width: ${dimensions.width}px; height: ${dimensions.height}px; max-width: 100%; transition: opacity 0.4s ease-in-out; display: block; background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite;`
      : 'opacity: 0; min-height: 200px; transition: opacity 0.4s ease-in-out; display: block; background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite;'

    return `<img src="${normalizedSrc}" class="streamdown-image" data-src="${normalizedSrc}" data-needs-load="true" loading="lazy" style="${initialStyle}" />`
  })
}

// 高亮代码块（确保无布局抖动）
const highlightedCodeBlocks = new Set<Element>() // 记录已高亮的代码块
const codeBlocksWithCopy = new Set<Element>() // 记录已添加复制按钮的代码块

// 添加复制按钮（支持流式渲染中的实时复制）
const addCopyButton = (pre: HTMLElement, code: string) => {
  // 如果已经存在复制按钮，更新其代码内容引用
  let btn = pre.querySelector('.copy-btn') as HTMLButtonElement

  if (!btn) {
    // 创建新的复制按钮
    btn = document.createElement('button')
    btn.className = 'copy-btn'
    btn.textContent = '复制'
    pre.appendChild(btn)
    codeBlocksWithCopy.add(pre)
  }

  // 更新按钮的点击事件，始终获取当前代码块的最新内容
  btn.onclick = async () => {
    // 实时获取当前代码块的内容（支持流式渲染中的部分代码）
    const codeBlock = pre.querySelector('code')
    const currentCode = codeBlock?.textContent || codeBlock?.innerText || code || ''

    if (!currentCode.trim()) {
      btn.textContent = '无内容'
      setTimeout(() => btn.textContent = '复制', 1000)
      return
    }

    try {
      await navigator.clipboard.writeText(currentCode)
      btn.textContent = '已复制'
      setTimeout(() => btn.textContent = '复制', 2000)
    } catch {
      // 降级方案
      const textarea = document.createElement('textarea')
      textarea.value = currentCode
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      textarea.style.pointerEvents = 'none'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      btn.textContent = '已复制'
      setTimeout(() => btn.textContent = '复制', 2000)
    }
  }
}

const highlightCodeBlocks = () => {
  const container = document.getElementById('streamdown-container')
  if (!container) return

  const codeBlocks = container.querySelectorAll('pre code')
  codeBlocks.forEach((block) => {
    const preElement = block.parentElement
    if (!preElement) return

    const code = block.textContent || ''
    const language = (block.className.match(/language-(\w+)/) || [])[1] || ''

    // 无论代码块是否完整，都先添加或更新复制按钮
    // 这样在流式渲染过程中，用户可以随时复制已生成的部分代码
    if (preElement instanceof HTMLElement) {
      addCopyButton(preElement, code)
    }

    // 如果已经高亮过，跳过（但复制按钮已经更新）
    if (highlightedCodeBlocks.has(block)) {
      return
    }

    // 如果代码块为空，跳过
    if (!code.trim()) return

    // 只有在代码块看起来完整时才进行高亮（避免频繁重渲染）
    // 检查代码块是否完整：如果包含 ``` 但未闭合，说明还在流式渲染中
    const isComplete = !code.includes('```') || code.match(/```[\s\S]*?```/)

    if (isComplete) {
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
    } else {
      // 代码块未完整，暂时不高亮，但确保可以选中和复制
      // 标记为已处理，避免重复检查（但会在下次渲染时再次检查）
      // 注意：不添加到 highlightedCodeBlocks，这样在代码块完整后可以再次处理
    }
  })
}

// 处理图片加载（安全的方式，防重复渲染）
const handleImageLoading = () => {
  const container = document.getElementById('streamdown-container')
  if (!container) return

  // 收集所有图片，按src分组处理
  const allImages = container.querySelectorAll('img.streamdown-image')
  const imagesBySrc = new Map<string, HTMLImageElement[]>()

  // 按src分组
  allImages.forEach((img) => {
    const imgElement = img as HTMLImageElement
    const src = imgElement.getAttribute('data-src') || imgElement.src
    if (!imagesBySrc.has(src)) {
      imagesBySrc.set(src, [])
    }
    imagesBySrc.get(src)!.push(imgElement)
  })

  // 处理每个src的图片组
  imagesBySrc.forEach((images) => {
    if (images.length === 0) return

    if (images.length === 1) {
      // 只有一个图片，正常处理
      const img = images[0]
      if (!img) return

      // 如果图片已经标记为已加载，直接显示，避免重复处理
      if (img.getAttribute('data-loaded') === 'true') {
        img.style.opacity = '1'
        img.style.animation = 'none'
        img.style.background = 'transparent'
        return
      }

      if (img.getAttribute('data-skip-load') === 'true') {
        // 检查缓存中是否有已加载的图片
        const src = img.getAttribute('data-src') || img.src
        if (loadedImages.has(src)) {
          // 如果缓存中有已加载的图片，直接使用其状态
          const loadedImg = loadedImages.get(src)!
          if (loadedImg.complete && loadedImg.naturalHeight !== 0) {
            // 复制已加载图片的样式和状态
            img.setAttribute('data-loaded', 'true')
            img.style.opacity = '1'
            img.style.animation = 'none'
            img.style.background = 'transparent'
            const dimensions = imageDimensions.get(src)
            if (dimensions) {
              img.style.width = `${dimensions.width}px`
              img.style.height = `${dimensions.height}px`
              img.style.maxWidth = '100%'
              img.style.objectFit = 'contain'
            }
            return
          }
        }
        // 检查是否真的需要跳过（DOM中可能没有已加载的图片）
        img.removeAttribute('data-skip-load')
        img.setAttribute('data-needs-load', 'true')
      }
      processSingleImage(img)
    } else {
      // 多个相同src的图片，只保留一个
      // 优先保留已加载完成的图片
      let keepImg: HTMLImageElement | null = null

      // 首先查找已加载完成的图片（优先选择已标记为已加载的）
      for (const img of images) {
        if (img && img.getAttribute('data-loaded') === 'true') {
          keepImg = img
          break
        }
      }

      // 如果没有已标记的，查找已加载完成的图片
      if (!keepImg) {
        for (const img of images) {
          if (img && img.complete && img.naturalHeight !== 0) {
            keepImg = img
            break
          }
        }
      }

      // 如果缓存中有已加载的图片，优先使用缓存中的信息
      const src = images[0]?.getAttribute('data-src') || images[0]?.src
      if (src && loadedImages.has(src)) {
        const cachedImg = loadedImages.get(src)!
        if (cachedImg.complete && cachedImg.naturalHeight !== 0) {
          // 找到对应的DOM元素
          for (const img of images) {
            if (img && img === cachedImg) {
              keepImg = img
              break
            }
          }
        }
      }

      // 如果没有已加载完成的，保留第一个需要加载的图片
      if (!keepImg) {
        for (const img of images) {
          if (img && (img.getAttribute('data-needs-load') === 'true' ||
            img.getAttribute('data-skip-load') === 'true')) {
            keepImg = img
            break
          }
        }
        // 如果还是没有，保留第一个
        if (!keepImg && images[0]) {
          keepImg = images[0]
        }
      }

      // 移除其他重复的图片
      images.forEach((img) => {
        if (img && img !== keepImg) {
          img.remove()
        }
      })

      // 处理保留的图片
      if (keepImg) {
        if (keepImg.getAttribute('data-skip-load') === 'true') {
          keepImg.removeAttribute('data-skip-load')
          keepImg.setAttribute('data-needs-load', 'true')
        }
        processSingleImage(keepImg)
      }
    }
  })
}

// 处理单个图片的加载
const processSingleImage = (imgElement: HTMLImageElement) => {
  const src = imgElement.getAttribute('data-src') || imgElement.src

  // 如果图片已经标记为已加载，直接显示
  if (imgElement.getAttribute('data-loaded') === 'true') {
    imgElement.style.opacity = '1'
    imgElement.style.animation = 'none'
    imgElement.style.background = 'transparent'
    return
  }

  // 如果图片已经加载完成
  if (imgElement.complete && imgElement.naturalHeight !== 0) {
    // 保存已加载的图片引用
    loadedImages.set(src, imgElement)
    imgElement.setAttribute('data-loaded', 'true')

    // 移除占位符样式，显示图片
    imgElement.style.opacity = '1'
    imgElement.style.animation = 'none'
    imgElement.style.background = 'transparent'

    // 确保尺寸正确
    const dimensions = imageDimensions.get(src)
    if (dimensions) {
      imgElement.style.width = `${dimensions.width}px`
      imgElement.style.height = `${dimensions.height}px`
      imgElement.style.maxWidth = '100%'
      imgElement.style.objectFit = 'contain'
    }

    // 移除标记
    imgElement.removeAttribute('data-needs-load')
    imgElement.removeAttribute('data-skip-load')
    return
  }

  // 移除标记
  imgElement.removeAttribute('data-needs-load')
  imgElement.removeAttribute('data-skip-load')

  // 添加加载事件监听
  imgElement.onload = () => {
    // 保存已加载的图片引用
    loadedImages.set(src, imgElement)
    imgElement.setAttribute('data-loaded', 'true')

    // 使用 requestAnimationFrame 确保平滑过渡
    requestAnimationFrame(() => {
      // 移除占位符样式
      imgElement.style.animation = 'none'
      imgElement.style.background = 'transparent'

      // 确保尺寸正确
      const dimensions = imageDimensions.get(src)
      if (dimensions) {
        imgElement.style.width = `${dimensions.width}px`
        imgElement.style.height = `${dimensions.height}px`
        imgElement.style.maxWidth = '100%'
        imgElement.style.objectFit = 'contain'
      }

      // 平滑显示图片
      requestAnimationFrame(() => {
        imgElement.style.opacity = '1'
      })
    })

    imgElement.onload = null

    // 图片加载完成后，移除DOM中其他相同src的重复图片（双重保险）
    const container = document.getElementById('streamdown-container')
    if (container) {
      const duplicateImages = container.querySelectorAll(`img[data-src="${CSS.escape(src)}"]`)
      duplicateImages.forEach((dupImg) => {
        if (dupImg !== imgElement) {
          dupImg.remove()
        }
      })
    }

    // 图片加载完成后，如果正在流式输出，滚动到底部
    if (props.streaming) {
      scrollToBottom()
    }
  }

  imgElement.onerror = () => {
    // 加载失败时，移除占位符样式
    imgElement.style.animation = 'none'
    imgElement.style.background = '#f5f5f5'
    imgElement.style.opacity = '0.5'
    imgElement.style.display = 'block'
    imgElement.onerror = null
  }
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

// 批量更新函数（使用 requestAnimationFrame）
const scheduleUpdate = () => {
  if (pendingUpdate) return
  pendingUpdate = true

  if (rafId !== null) {
    cancelAnimationFrame(rafId)
  }

  rafId = requestAnimationFrame(() => {
    pendingUpdate = false
    renderMarkdownIncremental()
    rafId = null
  })
}

// 监听流式内容变化
watch(() => props.streamContent, (newContent, oldContent) => {
  if (!newContent) {
    // 内容被清空
    displayContent.value = ''
    currentIndex = 0
    lastRenderedLength.value = 0
    if (streamTimer) {
      clearInterval(streamTimer)
      streamTimer = null
    }
    renderedHtml.value = ''
    if (containerRef.value) {
      containerRef.value.innerHTML = ''
    }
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
      // 使用批量更新机制
      scheduleUpdate()
    } else if (!oldContent || newContent.length <= oldContent.length) {
      // 新内容或重置，启动内部流式输出
      lastRenderedLength.value = 0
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
    // 使用完整渲染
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
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
  }
  imageCache.clear()
  renderedImages.clear()
  loadedImages.clear()
  imageDimensions.clear()
  renderedLatexSet.clear()
  highlightedCodeBlocks.clear()
  codeBlocksWithCopy.clear()
})

// 初始化
onMounted(() => {
  // 获取容器引用
  containerRef.value = document.getElementById('streamdown-container')

  // 如果初始有内容，立即渲染
  if (props.streamContent) {
    displayContent.value = props.streamContent
    if (props.streaming) {
      scheduleUpdate()
    } else {
      renderMarkdown()
    }
  }
})
</script>

<template>
  <div id="streamdown-container" ref="containerRef" class="streamdown-container">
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
  /* 优化渲染性能，减少布局抖动 */
  contain: layout style paint;
  will-change: contents;
}

.streamdown-content {
  width: 100%;
  /* 优化文本渲染 */
  text-rendering: optimizeLegibility;
  /* 减少重排 */
  contain: layout style;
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
  /* 预设最小高度，避免高度突变 */
  /* 确保代码块在流式渲染过程中也可以选中和复制 */
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
  /* 确保可以交互 */
  pointer-events: auto;
}

/* 复制按钮样式 */
:deep(.copy-btn) {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 4px 8px;
  background: #0366d6;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
  z-index: 10;
}

:deep(pre:hover .copy-btn) {
  opacity: 1;
}

:deep(pre code) {
  background-color: transparent;
  padding: 0;
  border-radius: 0;
  font-size: 0.9em;
  line-height: 1.45;
  display: block;
  overflow-x: auto;
  /* 确保文本可以正常选中和复制，即使在流式渲染过程中 */
  user-select: text !important;
  -webkit-user-select: text !important;
  -moz-user-select: text !important;
  -ms-user-select: text !important;
  /* 保持文本选择时的样式 */
  white-space: pre;
  word-wrap: normal;
  word-break: normal;
  /* 确保代码块在流式渲染过程中也可以交互 */
  pointer-events: auto;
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
  /* 减少图片加载时的布局抖动 */
  contain: layout style paint;
  /* 优化渲染性能 */
  will-change: opacity;
  /* 确保图片平滑显示 */
  backface-visibility: hidden;
  transform: translateZ(0);
  /* 防止图片闪烁 */
  image-rendering: -webkit-optimize-contrast;
  image-rendering: crisp-edges;
}

/* 图片占位符闪烁动画 */
@keyframes shimmer {
  0% {
    background-position: -200% 0;
  }

  100% {
    background-position: 200% 0;
  }
}

/* 图片加载中的占位符样式 */
:deep(.streamdown-image[data-needs-load="true"]) {
  position: relative;
  overflow: hidden;
}

:deep(.streamdown-image[data-needs-load="true"]::before) {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  z-index: 1;
}

/* 图片加载完成后的样式 */
:deep(.streamdown-image[data-loaded="true"]) {
  opacity: 1;
  animation: none;
  background: transparent;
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