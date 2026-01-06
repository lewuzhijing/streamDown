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
} = useMonaco({
  themes: ['vitesse-dark', 'vitesse-light'],
  languages: ['javascript', 'typescript', 'python', 'html', 'css', 'json', 'markdown', 'shell', 'yaml', 'plaintext'],
  readOnly: true,
  MAX_HEIGHT: 600,
  minimap: { enabled: false },
  lineNumbers: 'off',
  wordWrap: 'on',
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

// 初始化 Monaco 编辑器
const initEditor = async () => {
  if (!editorContainer.value || isInitializing.value) return
  
  isInitializing.value = true
  editorError.value = false

  try {
    const codeContent = props.node.code || ''
    const language = getLanguageId(props.node.language)
    
    await createEditor(editorContainer.value, codeContent, language)
  } catch (error) {
    console.error('Monaco 编辑器初始化失败:', error)
    editorError.value = true
  } finally {
    isInitializing.value = false
  }
}

// 复制功能
const copy = async () => {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(props.node.code || '')
      copyText.value = true
      setTimeout(() => {
        copyText.value = false
      }, 1000)
    }
  } catch (err) {
    console.error('复制失败:', err)
    // 降级方案
    const textarea = document.createElement('textarea')
    textarea.value = props.node.code || ''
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
  background: #f6f8fa;
  border: 1px solid #e1e4e8;
}

.code-block-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #f6f8fa;
  border-bottom: 1px solid #e1e4e8;
  font-size: 12px;
}

.code-language {
  color: #6a737d;
  font-weight: 500;
  text-transform: uppercase;
}

.copy-btn {
  padding: 4px 8px;
  background: #0366d6;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s;
}

.copy-btn:hover {
  background: #0256c2;
}

.code-block-editor {
  width: 100%;
  min-height: 100px;
  /* 确保代码块可以正常显示 */
  contain: layout style;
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
  background: #f6f8fa;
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

/* Monaco 编辑器样式覆盖 */
:deep(.monaco-editor) {
  background: #f6f8fa !important;
}

:deep(.monaco-editor .margin) {
  background: #f6f8fa !important;
}

:deep(.monaco-editor .monaco-editor-background) {
  background: #f6f8fa !important;
}
</style>
