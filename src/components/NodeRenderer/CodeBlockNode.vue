<script setup lang="ts">
import { ref, onMounted, watch, onUnmounted } from 'vue'
import { useMonaco } from 'stream-monaco'
import type { CodeBlockNode as CodeBlockNodeType } from '../../types/nodeTypes'

interface Props {
  node: CodeBlockNodeType
  indexKey?: string
}

const props = defineProps<Props>()

const editorContainer = ref<HTMLDivElement | null>(null)
const copyText = ref(false)
const editorError = ref(false)
const isInitializing = ref(false)

// 使用 stream-monaco
const {
  createEditor,
  updateCode,
  appendCode,
  cleanupEditor,
  getEditorView,
  getCode,
  setTheme,
} = useMonaco({
  themes: ['vitesse-dark', 'vitesse-light'],
  theme: 'vitesse-dark',
  languages: ['javascript', 'typescript', 'python', 'html', 'css', 'json', 'markdown', 'shell', 'yaml', 'plaintext'],
  readOnly: true,
  MAX_HEIGHT: 600,
  minimap: { enabled: false },
  lineNumbers: 'on', // 或其他模式
  lineNumbersMinChars: 3, // 行号最小字符宽度
  selectOnLineNumbers: true, // 点击行号时选择对应行
  wordWrap: 'on',
  wrappingIndent: 'same',
  // 流式更新优化配置
  updateThrottleMs: 50, // 50ms 节流，减少高频更新
  revealDebounceMs: 75, // 75ms 防抖，减少滚动频率
  autoScrollOnUpdate: true,
})

// 获取语言 ID
const getLanguageId = (language?: string): string => {
  if (!language) return 'plaintext'

  const langMap: Record<string, string> = {
    'js': 'javascript',
    'ts': 'typescript',
    'py': 'python',
    'html': 'html',
    'css': 'css',
    'json': 'json',
    'md': 'markdown',
    'sh': 'shell',
    'bash': 'shell',
    'yaml': 'yaml',
    'yml': 'yaml'
  }

  return langMap[language.toLowerCase()] || language.toLowerCase()
}

// 设置元素文本选择样式的辅助函数
const setTextSelectionStyle = (element: HTMLElement) => {
  element.style.userSelect = 'text'
  element.style.webkitUserSelect = 'text'
  element.style.setProperty('-moz-user-select', 'text')
  element.style.setProperty('-ms-user-select', 'text')
  element.style.setProperty('pointer-events', 'auto')
}

// 初始化 Monaco 编辑器
const initEditor = async () => {
  if (!editorContainer.value || isInitializing.value) return
  isInitializing.value = true
  editorError.value = false

  try {
    const codeContent = props.node.code || ''
    const language = getLanguageId(props.node.language)
    
    await createEditor(editorContainer.value, codeContent, language)
    setTheme('vitesse-dark')
    
    // 启用文本选择：为 view-line 元素设置样式
    const monacoEditor = editorContainer.value?.querySelector('.monaco-editor')
    if (!monacoEditor) return
    
    // 处理 view-overlays，让点击穿透
    const viewOverlays = monacoEditor.querySelector('.view-overlays')
    if (viewOverlays) {
      (viewOverlays as HTMLElement).style.pointerEvents = 'none'
    }
    
    // 设置 view-line 文本选择样式的函数
    const setupViewLineSelection = () => {
      const viewLines = monacoEditor.querySelector('.view-lines')
      if (!viewLines) return
      
      const viewLineElements = viewLines.querySelectorAll('.view-line')
      viewLineElements.forEach((line) => {
        setTextSelectionStyle(line as HTMLElement)
        // 为 view-line 内的 span 元素设置样式
        line.querySelectorAll('span').forEach((span) => {
          setTextSelectionStyle(span as HTMLElement)
        })
      })
    }
    
    // 立即设置一次
    setupViewLineSelection()
    
    // 使用 MutationObserver 监听新的 view-line 元素（流式更新时）
    const viewLines = monacoEditor.querySelector('.view-lines')
    if (viewLines) {
      const lineObserver = new MutationObserver(setupViewLineSelection)
      lineObserver.observe(viewLines, {
        childList: true,
        subtree: true
      })
    }
  } catch (error) {
    console.error('Monaco 编辑器初始化失败:', error)
    editorError.value = true
  } finally {
    isInitializing.value = false
  }
}

// 获取要复制的代码文本
const getCodeToCopy = (): string => {
  const codeResult = getCode()
  return typeof codeResult === 'string' ? codeResult : (props.node.code || '')
}

// 复制功能 - 使用 stream-monaco 的 getCode() 方法
const copy = async () => {
  const codeToCopy = getCodeToCopy()
  
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(codeToCopy)
      copyText.value = true
      setTimeout(() => {
        copyText.value = false
      }, 1000)
    }
  } catch (err) {
    console.error('复制失败:', err)
    // 降级方案
    const textarea = document.createElement('textarea')
    textarea.value = codeToCopy
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    textarea.style.pointerEvents = 'none'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
    copyText.value = true
    setTimeout(() => {
      copyText.value = false
    }, 1000)
  }
}

onMounted(() => {
  // 延迟初始化，确保 DOM 完全准备好
  // 对于流式渲染，如果代码内容很短（可能不完整），延迟更长时间
  const codeLength = props.node.code?.length || 0
  const delay = codeLength < 10 ? 500 : 0 // 如果代码很短，延迟500ms，否则立即初始化
  setTimeout(() => {
    initEditor()
  }, delay)
})

// 监听代码变化，使用 stream-monaco 的流式更新
let initTimer: number | null = null
watch(() => props.node.code, (newCode, oldCode) => {
  // 如果编辑器正在初始化，等待完成
  if (isInitializing.value) return
  
  const editorView = getEditorView()
  
  // 如果编辑器未初始化，延迟初始化
  if (!editorView || !editorContainer.value) {
    if (initTimer) {
      clearTimeout(initTimer)
    }
    const codeLength = newCode?.length || 0
    const delay = codeLength < 50 ? 1000 : 200
    initTimer = window.setTimeout(() => {
      if (!isInitializing.value && editorContainer.value) {
        initEditor()
      }
      initTimer = null
    }, delay)
    return
  }
  
  // 如果编辑器已初始化，使用 stream-monaco 的更新方法
  const language = getLanguageId(props.node.language)
  
  // 如果是流式追加（新内容以旧内容为前缀），使用 appendCode
  if (oldCode && newCode.startsWith(oldCode)) {
    const appendText = newCode.substring(oldCode.length)
    if (appendText) {
      appendCode(appendText, language)
    }
  } else {
    // 否则使用 updateCode（内部会做 RAF 合并和增量优化）
    updateCode(newCode, language)
  }
}, { flush: 'post' })

watch(() => props.node.language, (newLanguage) => {
  // stream-monaco 的 updateCode 会自动处理语言切换
  if (props.node.code) {
    updateCode(props.node.code, getLanguageId(newLanguage))
  }
})

onUnmounted(() => {
  if (initTimer) {
    clearTimeout(initTimer)
    initTimer = null
  }
  cleanupEditor()
})
</script>

<template>
  <div class="code-block-wrapper">
    <div class="code-block-header">
      <span v-if="node.language" class="code-language">{{ node.language }}</span>
      <button class="copy-btn" @click="copy">
        {{ copyText ? '已复制' : '复制' }}
      </button>
    </div>
    <!-- Monaco 编辑器容器 -->
    <div v-if="!editorError" ref="editorContainer" class="code-block-editor" :data-node-index="node.index" :data-node-type="node.type" />
    <!-- 降级方案：如果 Monaco 初始化失败，显示纯文本 -->
    <pre v-else class="code-block-fallback"><code>{{ node.code }}</code></pre>
  </div>
</template>

<style scoped>
.code-block-wrapper {
  position: relative;
  margin: 1em 0;
  border-radius: 6px;
  overflow: hidden;
}

.code-block-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  font-size: 12px;
  background-color: #252526; /* vitesse-dark 头部背景色 */
  border-bottom: 1px solid #3c3c3c; /* vitesse-dark 边框颜色 */
}

.code-language {
  font-weight: 500;
  text-transform: uppercase;
  color: #858585; /* vitesse-dark 次要文本颜色 */
}

.copy-btn {
  padding: 4px 12px;
  background: transparent; /* 透明背景，更符合 vitesse-dark 风格 */
  color: #cccccc; /* vitesse-dark 按钮文字颜色 */
  border: 1px solid #3c3c3c; /* vitesse-dark 边框颜色 */
  border-radius: 3px;
  font-size: 12px;
  font-weight: 400;
  cursor: pointer;
  transition: all 0.2s ease;
  outline: none;
}

.copy-btn:hover {
  background: #2a2d2e; /* 悬停时浅灰色背景 */
  border-color: #3c3c3c;
  color: #ffffff; /* 悬停时文字更亮 */
}

.copy-btn:active {
  background: #1e1e1e; /* 按下时更深的背景 */
  border-color: #007acc; /* 按下时显示主题蓝色 */
}

.code-block-editor {
  width: 100%;
  min-height: 100px;
  /* 确保代码块可以正常显示 */
  contain: layout;
  /* 防止布局抖动 */
  will-change: contents;
  /* 确保文本可以选中和复制 */
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}

.code-block-fallback {
  width: 100%;
  min-height: 100px;
  padding: 16px;
  margin: 0;
  border-radius: 0 0 6px 6px;
  overflow-x: auto;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 0.9em;
  line-height: 1.5;
  white-space: pre;
  user-select: text;
  -webkit-user-select: text;
  -moz-user-select: text;
  -ms-user-select: text;
}

.code-block-fallback code {
  display: block;
  width: 100%;
  padding: 0;
  margin: 0;
  background: transparent;
  border: none;
  font-family: inherit;
  font-size: inherit;
  color: inherit;
}

/* Monaco 编辑器样式覆盖 - 仅保留文本选择相关样式 */
:deep(.monaco-editor) {
  /* 强制启用文本选择 */
  user-select: text !important;
  -webkit-user-select: text !important;
  -moz-user-select: text !important;
  -ms-user-select: text !important;
}

/* 强制启用 Monaco 编辑器内部所有元素的文本选择 */
:deep(.monaco-editor *),
:deep(.monaco-editor .view-lines),
:deep(.monaco-editor .view-line),
:deep(.monaco-editor .view-line span) {
  user-select: text !important;
  -webkit-user-select: text !important;
  -moz-user-select: text !important;
  -ms-user-select: text !important;
  cursor: text !important;
}
</style>
