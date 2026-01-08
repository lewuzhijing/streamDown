# Markdown流式渲染组件技术文档

## 文档信息

- **文档版本**: v1.0.0
- **创建日期**: 2026年
- **适用框架**: Vue 3 
- **运行环境**: Chrome浏览器（推荐）

---

## 目录

1. [项目概述](#1-项目概述)
2. [技术架构](#2-技术架构)
3. [功能实现](#3-功能实现)
4. [性能优化](#4-性能优化)
5. [使用指南](#5-使用指南)
6. [API文档](#6-api文档)
7. [测试说明](#7-测试说明)
8. [常见问题](#8-常见问题)

---

## 1. 项目概述

### 1.1 项目简介

本项目实现了一个通用可扩展的Markdown流式渲染组件，支持增量流式渲染，模拟真实的打字效果，适用于大模型智能对话、实时内容展示等场景。

### 1.2 核心特性

- ✅ **流式渲染**：支持Markdown内容的增量流式渲染，实现逐字/逐块展示
- ✅ **标准Markdown语法**：完整支持标题、列表、引用、表格等标准语法
- ✅ **图片优化**：防重复渲染、防闪烁机制
- ✅ **代码高亮**：多语言支持，无布局抖动，稳定文本选中
- ✅ **LaTeX公式**：支持行内和块级公式，容错处理
- ✅ **性能优化**：内存稳定，批次渲染，虚拟化支持

### 1.3 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Vue 3 | ^3.5.24 | 前端框架 |
| TypeScript | ~5.9.3 | 类型支持 |
| stream-markdown-parser | ^0.0.56 | Markdown流式解析 |
| Monaco Editor | ^0.55.1 | 代码高亮 |
| KaTeX | ^0.16.27 | LaTeX公式渲染 |
| stream-monaco | ^0.0.8 | Monaco流式更新 |

---

## 2. 技术架构

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────┐
│                    StreamDown 组件                        │
│  (流式内容接收、解析、状态管理)                            │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│              NodeRenderer 组件                            │
│  (节点渲染调度、批次渲染、虚拟化)                          │
└────────────────────┬────────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        ▼            ▼            ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│ ImageNode   │ │ CodeBlock   │ │ LatexNode   │
│ (图片渲染)  │ │ (代码高亮)   │ │ (公式渲染)   │
└─────────────┘ └─────────────┘ └─────────────┘
        │            │            │
        └────────────┼────────────┘
                     ▼
        ┌───────────────────────┐
        │   工具模块             │
        │ - imageManager        │
        │ - memoryManager       │
        │ - markdownParser      │
        └───────────────────────┘
```

### 2.2 核心模块说明

#### 2.2.1 StreamDown组件 (`src/components/StreamDown.vue`)

**职责**：
- 接收流式Markdown内容
- 使用`stream-markdown-parser`解析内容为节点结构
- 管理流式渲染状态
- 传递配置参数到NodeRenderer

**关键实现**：
```typescript
// 解析内容为节点
const parseContent = (content: string, final: boolean = false) => {
  const parsed = parseMarkdownToStructure(content, mdInstance.value, {
    ...mergedParseOptions.value,
    final: final,
  })
  // 转换为MarkdownNode格式
  const converted = parsed.map(convertParsedNodeToMarkdownNode)
  parsedNodes.value = markRaw(converted)
}
```

#### 2.2.2 NodeRenderer组件 (`src/components/NodeRenderer/NodeRenderer.vue`)

**职责**：
- 批次渲染节点，控制渲染节奏
- 管理节点可见性（虚拟化）
- 处理用户交互（文本选择保护）
- 自适应批次大小调整

**关键实现**：
```typescript
// 批次渲染调度
function scheduleBatch(increment: number) {
  // 检测用户选择，延迟渲染
  if (hasActiveSelection() && selectionDelayCount < MAX_SELECTION_DELAY_COUNT) {
    selectionDelayCount++
    batchTimeout = window.setTimeout(() => scheduleBatch(increment), 100)
    return
  }
  
  // 执行批次渲染
  batchTimeout = window.setTimeout(() => {
    const size = Math.min(remaining, increment)
    applyAndMeasure(size)
    if (renderedCount.value < props.nodes.length) {
      scheduleBatch(adaptiveBatchSize.value)
    }
  }, batchConfig.value.renderBatchDelay)
}
```

#### 2.2.3 工具模块

**imageManager** (`src/utils/imageManager.ts`)：
- 图片缓存管理
- 防重复加载
- 预加载和尺寸缓存

**memoryManager** (`src/utils/memoryManager.ts`)：
- 内存使用监控
- 清理策略建议

**markdownParser** (`src/utils/markdownParser.ts`)：
- Markdown解析（已迁移到stream-markdown-parser）

---

## 3. 功能实现

### 3.1 核心功能：流式渲染

#### 3.1.1 实现原理

组件采用**增量解析 + 批次渲染**的策略：

1. **增量解析**：使用`stream-markdown-parser`解析流式内容，自动处理不完整的Markdown块
2. **批次渲染**：将节点分批渲染，避免一次性渲染大量节点导致卡顿
3. **智能调度**：根据渲染时间和用户交互状态动态调整渲染节奏

#### 3.1.2 流式渲染流程

```mermaid
graph TD
    A[接收流式内容] --> B{内容是否变化}
    B -->|是| C[解析Markdown为节点]
    B -->|否| D[跳过]
    C --> E[转换为MarkdownNode]
    E --> F[更新parsedNodes]
    F --> G[NodeRenderer监听变化]
    G --> H{是否增量渲染}
    H -->|是| I[批次渲染调度]
    H -->|否| J[立即渲染全部]
    I --> K[检测用户选择]
    K --> L{有选择?}
    L -->|是| M[延迟渲染]
    L -->|否| N[执行批次渲染]
    M --> N
    N --> O[更新renderedCount]
    O --> P{还有未渲染节点?}
    P -->|是| I
    P -->|否| Q[完成]
```

#### 3.1.3 关键代码

**StreamDown.vue** - 流式内容监听：
```typescript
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
```

**NodeRenderer.vue** - 批次渲染：
```typescript
const applyAndMeasure = (size: number) => {
  const start = performance.now()
  const target = Math.min(props.nodes.length, renderedCount.value + Math.max(1, size))
  renderedCount.value = target
  const elapsed = performance.now() - start
  adjustAdaptiveBatchSize(elapsed)
  return elapsed
}
```

### 3.2 基础渲染能力

#### 3.2.1 支持的Markdown语法

| 语法类型 | 支持情况 | 示例 |
|---------|---------|------|
| 标题 | ✅ 完整支持 | `# H1`, `## H2`, ... |
| 段落 | ✅ 完整支持 | 普通文本段落 |
| 列表 | ✅ 完整支持 | `- 无序`, `1. 有序` |
| 引用 | ✅ 完整支持 | `> 引用内容` |
| 表格 | ✅ 完整支持 | `\| 列1 \| 列2 \|` |
| 代码块 | ✅ 完整支持 | ` ```language` |
| 行内代码 | ✅ 完整支持 | `` `code` `` |
| 链接 | ✅ 完整支持 | `[文本](url)` |
| 图片 | ✅ 完整支持 | `![alt](url)` |
| 粗体/斜体 | ✅ 完整支持 | `**粗体**`, `*斜体*` |
| 水平线 | ✅ 完整支持 | `---` |

#### 3.2.2 节点类型定义

所有节点类型定义在 `src/types/nodeTypes.ts`：

```typescript
export type MarkdownNode =
  | TextNode
  | HeadingNode
  | ParagraphNode
  | CodeBlockNode
  | LatexBlockNode
  | LatexInlineNode
  | ImageNode
  | ListNode
  | BlockquoteNode
  | TableNode
  | HrNode
```

### 3.3 扩展支持：图片渲染

#### 3.3.1 防重复渲染机制

**实现原理**：
- 使用全局单例`imageManager`管理图片加载状态
- 每个图片URL在首次渲染时标记为"已渲染"
- 后续相同URL的图片直接复用缓存

**关键代码** (`src/components/NodeRenderer/ImageNode.vue`)：

```typescript
onMounted(() => {
  if (props.node.src) {
    // 标记图片为已渲染（防重复）
    imageManager.markImageRendered(props.node.src)
    
    // 检查缓存
    const cache = imageManager.getImageCache(props.node.src)
    if (cache?.dimensions) {
      dimensions.value = cache.dimensions
      if (cache.loaded) {
        loaded.value = true
      }
    } else {
      preloadImage(props.node.src)
    }
  }
})
```

**imageManager实现** (`src/utils/imageManager.ts`)：

```typescript
class ImageManager {
  private imageCache = new Map<string, ImageCacheEntry>()
  private loadingImages = new Map<string, Promise<...>>()

  markImageRendered(src: string): void {
    if (!this.imageCache.has(src)) {
      this.imageCache.set(src, {
        src,
        loaded: false,
        error: false,
      })
    }
  }

  isImageRendered(src: string): boolean {
    return this.imageCache.has(src)
  }
}
```

#### 3.3.2 防闪烁机制

**实现策略**：

1. **CSS过渡动画**：
   - 初始`opacity: 0`
   - 加载完成后`opacity: 1`
   - 使用`transition: opacity 0.4s ease-in-out`

2. **缓存优化**：
   - 已缓存的图片立即显示（`transition: none`）
   - 未缓存的图片使用lazy loading

3. **占位符**：
   - 加载中显示shimmer动画
   - 设置`min-height: 200px`避免高度突变

**关键代码**：

```vue
<template>
  <img
    :src="node.src"
    :class="{ 
      'image-loaded': loaded || isCached, 
      'image-cached': isCached
    }"
    :loading="isCached ? 'eager' : 'lazy'"
  />
</template>

<style scoped>
.image-node {
  opacity: 0;
  transition: opacity 0.4s ease-in-out;
  contain: layout style paint;
  will-change: opacity;
}

.image-node.image-loaded,
.image-node.image-cached {
  opacity: 1;
}

.image-node.image-cached {
  transition: none; /* 已缓存立即显示 */
}
</style>
```

#### 3.3.3 性能优化

- **预加载**：图片首次出现时预加载并缓存尺寸
- **尺寸缓存**：避免重复计算图片尺寸
- **错误处理**：加载失败时显示错误状态，不影响布局

### 3.4 扩展支持：代码块高亮

#### 3.4.1 多语言支持

**支持的语言**：
- HTML、CSS、JavaScript、TypeScript
- Python、JSON、Markdown
- Shell、YAML、Plaintext

**语言别名映射** (`src/components/NodeRenderer/CodeBlockNode.vue`)：

```typescript
const getLanguageId = (language?: string): string => {
  const langMap: Record<string, string> = {
    'js': 'javascript',
    'ts': 'typescript',
    'py': 'python',
    'sh': 'shell',
    'bash': 'shell',
    'yml': 'yaml'
  }
  return langMap[language?.toLowerCase()] || language?.toLowerCase() || 'plaintext'
}
```

#### 3.4.2 稳定性要求：无布局抖动

**实现策略**：

1. **固定容器尺寸**：
   ```css
   .code-block-editor {
     min-height: 100px;
     contain: layout;
     will-change: contents;
   }
   ```

2. **防抖更新**：
   ```typescript
   // stream-monaco 内部实现
   updateThrottleMs: 50, // 50ms 节流
   revealDebounceMs: 75, // 75ms 防抖
   ```

3. **增量更新**：
   ```typescript
   // 检测是否为流式追加
   if (oldCode && newCode.startsWith(oldCode)) {
     const appendText = newCode.substring(oldCode.length)
     appendCode(appendText, language) // 增量追加
   } else {
     updateCode(newCode, language) // 完整更新
   }
   ```

4. **CSS Containment**：
   ```css
   .code-block-wrapper {
     contain: layout style paint;
   }
   ```

#### 3.4.3 稳定性要求：文本选中和复制

**实现方案**：

1. **强制启用文本选择**：
   ```css
   .code-block-editor,
   :deep(.monaco-editor *),
   :deep(.monaco-editor .view-line),
   :deep(.monaco-editor .view-line span) {
     user-select: text !important;
     -webkit-user-select: text !important;
     cursor: text !important;
   }
   ```

2. **处理view-overlays**：
   ```typescript
   // 让点击穿透
   const viewOverlays = monacoEditor.querySelector('.view-overlays')
   if (viewOverlays) {
     (viewOverlays as HTMLElement).style.pointerEvents = 'none'
   }
   ```

3. **动态设置选择样式**：
   ```typescript
   const setupViewLineSelection = () => {
     const viewLines = monacoEditor.querySelector('.view-lines')
     viewLines?.querySelectorAll('.view-line').forEach((line) => {
       setTextSelectionStyle(line as HTMLElement)
     })
   }
   
   // 监听DOM变化（流式更新时）
   const lineObserver = new MutationObserver(setupViewLineSelection)
   lineObserver.observe(viewLines, { childList: true, subtree: true })
   ```

4. **复制功能**：
   ```typescript
   const copy = async () => {
     const codeToCopy = getCode() // 从Monaco获取完整代码
     await navigator.clipboard.writeText(codeToCopy)
   }
   ```

#### 3.4.4 流式更新优化

使用`stream-monaco`库实现流式更新：

```typescript
const {
  createEditor,
  updateCode,
  appendCode, // 增量追加
  cleanupEditor,
} = useMonaco({
  updateThrottleMs: 50,
  revealDebounceMs: 75,
  autoScrollOnUpdate: true,
})
```

### 3.5 扩展支持：LaTeX公式

#### 3.5.1 公式渲染：行内和块级

**支持格式**：
- 行内公式：`$...$`
- 块级公式：`$$...$$`

**实现代码** (`src/components/NodeRenderer/LatexNode.vue`)：

```typescript
const isBlock = props.node.type === 'latex_block'

const renderLatex = () => {
  const formula = isBlock 
    ? (props.node as LatexBlockNode).formula
    : (props.node as LatexInlineNode).formula
  
  const rendered = katex.renderToString(cleaned, {
    displayMode: isBlock,
    throwOnError: props.node.loading, // 流式时允许错误
  })
  
  latexHtml.value!.innerHTML = rendered
}
```

#### 3.5.2 容错处理

**实现策略**：

1. **公式清理**：
   ```typescript
   const cleanFormula = (formula: string): string => {
     return formula
       .replace(/<br\s*\/?>/gi, isBlock ? '\n' : ' ')
       .replace(/<\/?[^>]+>/g, '') // 移除HTML标签
       .replace(/&#39;/g, "'")
       .replace(/&quot;/g, '"')
       .trim()
   }
   ```

2. **换行符恢复**：
   ```typescript
   const restoreLatexLineBreaks = (formula: string): string => {
     if (!isBlock) return formula
     return formula
       .replace(/&\s*\\\s+/g, '&\\\\')
       .replace(/([0-9xyz]'?)\s*\\\s+/g, '$1\\\\')
   }
   ```

3. **错误处理**：
   ```typescript
   try {
     const rendered = katex.renderToString(cleaned, {
       displayMode: isBlock,
       throwOnError: props.node.loading,
     })
     
     // 检查错误标记
     if (rendered.includes('katex-error')) {
       if (!props.node.loading) {
         latexHtml.value!.textContent = props.node.raw ?? ''
       }
       return
     }
     
     latexHtml.value!.innerHTML = rendered
   } catch (renderError) {
     // 流式时允许错误，不中断渲染
   }
   ```

4. **用户选择保护**：
   ```typescript
   // 如果用户正在选择且公式内容有变化，延迟更新
   if (hasSelectionInLatex() && cleaned !== lastRenderedFormula.value) {
     updateTimer.value = window.setTimeout(() => {
       if (!hasSelectionInLatex()) {
         doRenderLatex(cleaned)
       }
     }, 300)
     return
   }
   ```

#### 3.5.3 流式渲染优化

- **loading标志**：流式时`props.node.loading = true`，允许不完整公式
- **防重复渲染**：已渲染的公式不重复处理
- **延迟更新**：用户选择时延迟更新，避免打断选择

---

## 4. 性能优化

### 4.1 内存管理

#### 4.1.1 图片缓存管理

**实现** (`src/utils/imageManager.ts`)：

```typescript
class ImageManager {
  private imageCache = new Map<string, ImageCacheEntry>()
  
  // 预加载并缓存
  preloadImage(src: string): Promise<...> {
    // 如果已缓存，直接返回
    const cached = this.imageCache.get(src)
    if (cached?.loadPromise) {
      return cached.loadPromise
    }
    
    // 创建加载Promise
    const loadPromise = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        this.imageCache.set(src, {
          src,
          loaded: true,
          dimensions: { width: img.naturalWidth, height: img.naturalHeight },
          error: false,
          loadPromise,
        })
        resolve(dimensions)
      }
      img.src = src
    })
    
    return loadPromise
  }
}
```

**内存控制**：
- 图片缓存使用Map存储，自动去重
- 支持手动清理：`imageManager.clearCache()`
- 支持移除指定图片：`imageManager.removeImage(src)`

#### 4.1.2 内存监控

**实现** (`src/utils/memoryManager.ts`)：

```typescript
class MemoryManager {
  private maxNodes = 2000
  private maxImageCache = 100
  private cleanupThreshold = 0.8

  shouldCleanup(nodeCount: number, imageCacheSize: number): boolean {
    return (
      nodeCount > this.maxNodes * this.cleanupThreshold ||
      imageCacheSize > this.maxImageCache * this.cleanupThreshold
    )
  }

  getMemoryStats(nodeCount: number, imageCacheSize: number): MemoryStats {
    const estimatedMemory = nodeCount * 1 + imageCacheSize * 10 // KB
    return {
      nodeCount,
      imageCacheSize,
      estimatedMemory
    }
  }
}
```

**使用建议**：
- 定期检查内存使用情况
- 达到阈值时清理较早的节点和缓存
- 保留最近的60%内容

#### 4.1.3 内存稳定性验证

**测试方法**：
1. 长时间流式渲染（>10分钟）
2. 监控内存使用（Chrome DevTools Performance）
3. 验证内存是否稳定

**预期结果**：
- 内存使用基本稳定，无持续增长
- 节点数量达到阈值时自动清理
- 图片缓存控制在合理范围

### 4.2 渲染性能优化

#### 4.2.1 批次渲染

**配置** (`src/types/nodeTypes.ts`)：

```typescript
export const DEFAULT_BATCH_CONFIG: BatchRenderingConfig = {
  initialRenderBatchSize: 40,  // 初始批次：40个节点
  renderBatchSize: 16,         // 后续批次：16个节点
  renderBatchDelay: 16,        // 批次延迟：16ms
  renderBatchBudgetMs: 6,      // 每批次预算：6ms
}
```

**自适应调整**：

```typescript
function adjustAdaptiveBatchSize(elapsed: number) {
  const budget = batchConfig.value.renderBatchBudgetMs

  if (elapsed > budget * 1.5) {
    // 渲染时间过长，减小批次大小
    adaptiveBatchSize.value = Math.max(1, Math.floor(adaptiveBatchSize.value * 0.8))
  } else if (elapsed < budget * 0.5) {
    // 渲染时间很短，增大批次大小
    adaptiveBatchSize.value = Math.min(batchConfig.value.renderBatchSize * 2, 
                                       Math.floor(adaptiveBatchSize.value * 1.2))
  } else {
    // 恢复正常批次大小
    adaptiveBatchSize.value = batchConfig.value.renderBatchSize
  }
}
```

#### 4.2.2 增量解析

**实现** (`src/components/StreamDown.vue`)：

- 使用`stream-markdown-parser`自动处理增量解析
- 流式时`final: false`，允许不完整块
- 流式结束时`final: true`，完整解析

#### 4.2.3 DOM优化

**CSS Containment**：
```css
.streamdown-container {
  contain: layout style paint;
  will-change: contents;
}

.code-block-wrapper {
  contain: layout style;
}

.image-node {
  contain: layout style paint;
}
```

**减少重排**：
- 预设最小高度
- 使用`will-change`提示浏览器优化
- 批量DOM更新

#### 4.2.4 虚拟化渲染（可选）

**启用方式**：

```vue
<NodeRenderer
  :nodes="nodes"
  :virtualization-enabled="true"
  :max-live-nodes="320"
/>
```

**实现原理**：
- 只渲染可见区域的节点
- 使用占位符保持滚动位置
- IntersectionObserver监听可见性

### 4.3 性能指标

#### 4.3.1 内存使用

| 指标 | 目标值 | 说明 |
|------|--------|------|
| 基础内存 | < 50MB | 空组件内存占用 |
| 节点内存 | ~1KB/节点 | 每个节点约1KB |
| 图片缓存 | ~10KB/图片 | 每张图片缓存约10KB |
| 总内存 | < 200MB | 2000节点+100图片 |

#### 4.3.2 渲染性能

| 指标 | 目标值 | 说明 |
|------|--------|------|
| 初始渲染 | < 100ms | 前40个节点 |
| 批次渲染 | < 6ms/批次 | 每批次16个节点 |
| FPS | > 55fps | 流式渲染时帧率 |
| 布局抖动 | 0次 | 无意外布局变化 |

#### 4.3.3 交互性能

| 指标 | 目标值 | 说明 |
|------|--------|------|
| 文本选择延迟 | < 100ms | 用户选择时延迟渲染 |
| 代码复制 | < 50ms | 复制操作响应时间 |
| 滚动流畅度 | > 55fps | 滚动时帧率 |

---

## 5. 使用指南

### 5.1 安装依赖

```bash
npm install
# 或
pnpm install
```

### 5.2 基础使用

```vue
<template>
  <StreamDown
    :stream-content="markdownContent"
    :streaming="isStreaming"
    :enable-image-render="true"
    :enable-code-block-render="true"
    :enable-formula-render="true"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import StreamDown from './components/StreamDown.vue'

const markdownContent = ref('# 标题\n\n内容...')
const isStreaming = ref(false)
</script>
```

### 5.3 流式渲染示例

```vue
<template>
  <div>
    <button @click="startStream">开始流式渲染</button>
    <StreamDown
      :stream-content="streamContent"
      :streaming="streaming"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import StreamDown from './components/StreamDown.vue'

const streamContent = ref('')
const streaming = ref(false)

const startStream = () => {
  streaming.value = true
  const fullContent = `# 标题\n\n这是流式内容...`
  let index = 0
  
  const timer = setInterval(() => {
    if (index < fullContent.length) {
      streamContent.value = fullContent.substring(0, index + 5)
      index += 5
    } else {
      clearInterval(timer)
      streaming.value = false
    }
  }, 50)
}
</script>
```

### 5.4 自定义配置

```vue
<StreamDown
  :stream-content="content"
  :streaming="streaming"
  :parse-options="{
    final: !streaming
  }"
  :custom-markdown-it="(md) => {
    // 自定义markdown-it配置
    return md
  }"
/>
```

### 5.5 禁用特定渲染

```vue
<StreamDown
  :stream-content="content"
  :enable-image-render="false"      <!-- 禁用图片 -->
  :enable-code-block-render="false" <!-- 禁用代码块 -->
  :enable-formula-render="false"    <!-- 禁用公式 -->
/>
```

---

## 6. API文档

### 6.1 StreamDown组件

#### Props

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `streamContent` | `string` | `''` | 流式Markdown内容 |
| `streaming` | `boolean` | `false` | 是否正在流式输出 |
| `parseOptions` | `ParseOptions` | `{}` | stream-markdown-parser解析选项 |
| `customMarkdownIt` | `(md: MarkdownIt) => MarkdownIt` | `undefined` | 自定义markdown-it配置 |
| `enableImageRender` | `boolean` | `true` | 是否渲染图片 |
| `enableCodeBlockRender` | `boolean` | `true` | 是否渲染代码块 |
| `enableFormulaRender` | `boolean` | `true` | 是否渲染公式 |

#### Events

无

#### Slots

无

### 6.2 NodeRenderer组件

#### Props

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `nodes` | `MarkdownNode[]` | `[]` | 要渲染的节点数组 |
| `indexKey` | `string` | `'markdown-renderer'` | 用于生成唯一key的前缀 |
| `incrementalRendering` | `boolean` | `true` | 是否启用增量渲染 |
| `batchConfig` | `Partial<BatchRenderingConfig>` | `{}` | 批次渲染配置 |
| `typewriter` | `boolean` | `true` | 是否启用打字机效果 |
| `maxLiveNodes` | `number` | `0` | 最大保留节点数（0表示不限制） |
| `virtualizationEnabled` | `boolean` | `false` | 是否启用虚拟化渲染 |
| `enableImageRender` | `boolean` | `true` | 是否渲染图片 |
| `enableCodeBlockRender` | `boolean` | `true` | 是否渲染代码块 |
| `enableFormulaRender` | `boolean` | `true` | 是否渲染公式 |

#### BatchRenderingConfig

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `initialRenderBatchSize` | `number` | `40` | 初始渲染批次大小 |
| `renderBatchSize` | `number` | `16` | 后续渲染批次大小 |
| `renderBatchDelay` | `number` | `16` | 批次渲染延迟（毫秒） |
| `renderBatchBudgetMs` | `number` | `6` | 每批次预算时间（毫秒） |

### 6.3 工具API

#### imageManager

```typescript
// 检查图片是否已加载
imageManager.isImageLoaded(src: string): boolean

// 检查图片是否正在加载
imageManager.isImageLoading(src: string): boolean

// 预加载图片
imageManager.preloadImage(src: string): Promise<{ width: number; height: number } | null>

// 标记图片为已渲染
imageManager.markImageRendered(src: string): void

// 检查图片是否已渲染
imageManager.isImageRendered(src: string): boolean

// 清理缓存
imageManager.clearCache(): void

// 获取缓存统计
imageManager.getCacheStats(): {
  total: number
  loaded: number
  loading: number
  errors: number
}
```

#### memoryManager

```typescript
// 检查是否需要清理
memoryManager.shouldCleanup(nodeCount: number, imageCacheSize: number): boolean

// 获取内存统计
memoryManager.getMemoryStats(nodeCount: number, imageCacheSize: number): MemoryStats

// 建议保留的节点数量
memoryManager.getRecommendedNodeCount(currentCount: number): number

// 建议保留的图片缓存数量
memoryManager.getRecommendedImageCacheSize(currentSize: number): number
```

---

## 7. 测试说明

### 7.1 功能测试

#### 7.1.1 流式渲染测试

**测试步骤**：
1. 准备包含各种Markdown语法的测试内容
2. 启动流式渲染，观察内容逐字/逐块显示
3. 验证所有节点正确渲染

**预期结果**：
- 内容按顺序流式显示
- 所有Markdown语法正确解析
- 无渲染错误

#### 7.1.2 图片渲染测试

**测试步骤**：
1. 准备包含重复图片的Markdown内容
2. 启动流式渲染
3. 观察图片加载和显示

**预期结果**：
- 同一图片只加载一次
- 图片显示无闪烁
- 已缓存的图片立即显示

#### 7.1.3 代码块测试

**测试步骤**：
1. 准备包含多种语言的代码块
2. 启动流式渲染
3. 测试文本选择和复制

**预期结果**：
- 代码正确高亮
- 无布局抖动
- 文本可以正常选择和复制

#### 7.1.4 LaTeX公式测试

**测试步骤**：
1. 准备包含行内和块级公式的内容
2. 启动流式渲染
3. 观察公式渲染过程

**预期结果**：
- 公式正确渲染
- 流式过程中无乱码
- 不完整公式显示占位符

### 7.2 性能测试

#### 7.2.1 内存测试

**测试方法**：
1. 打开Chrome DevTools Performance
2. 启动长时间流式渲染（>10分钟）
3. 监控内存使用情况

**预期结果**：
- 内存使用基本稳定
- 无内存泄漏
- 达到阈值时自动清理

#### 7.2.2 渲染性能测试

**测试方法**：
1. 使用Chrome DevTools Performance录制
2. 启动流式渲染
3. 分析FPS和渲染时间

**预期结果**：
- FPS > 55fps
- 批次渲染时间 < 6ms
- 无长时间阻塞

#### 7.2.3 交互性能测试

**测试方法**：
1. 在流式渲染过程中选择文本
2. 复制代码块内容
3. 滚动页面

**预期结果**：
- 文本选择流畅
- 复制功能正常
- 滚动无卡顿

### 7.3 兼容性测试

**测试环境**：
- Chrome (推荐)
- Edge
- Firefox
- Safari

**测试内容**：
- 基础渲染功能
- 流式渲染功能
- 图片、代码块、公式渲染
- 交互功能

---

## 8. 常见问题

### 8.1 图片重复加载

**问题**：流式渲染时同一图片多次加载

**解决方案**：
- 确保使用`imageManager.markImageRendered()`标记已渲染的图片
- 检查图片URL是否完全一致（包括查询参数）

### 8.2 代码块布局抖动

**问题**：代码块更新时页面布局跳动

**解决方案**：
- 确保设置了`min-height`
- 使用`contain: layout`限制重排范围
- 检查Monaco编辑器配置是否正确

### 8.3 LaTeX公式显示乱码

**问题**：流式渲染时公式显示为乱码

**解决方案**：
- 确保流式时`props.node.loading = true`
- 检查公式是否完整（括号匹配、环境闭合）
- 查看控制台错误信息

### 8.4 内存占用过高

**问题**：长时间运行后内存占用持续增长

**解决方案**：
- 启用内存管理器监控
- 定期清理图片缓存
- 考虑启用虚拟化渲染

### 8.5 文本无法选中

**问题**：代码块中的文本无法选中

**解决方案**：
- 检查CSS样式是否设置了`user-select: text`
- 确保Monaco编辑器的view-overlays设置了`pointer-events: none`
- 检查是否有其他样式覆盖

---

## 附录

### A. 文件结构

```
src/
├── components/
│   ├── StreamDown.vue              # 主组件
│   └── NodeRenderer/
│       ├── NodeRenderer.vue         # 节点渲染器
│       ├── ImageNode.vue            # 图片节点
│       ├── CodeBlockNode.vue        # 代码块节点
│       ├── LatexNode.vue            # LaTeX节点
│       ├── HeadingNode.vue          # 标题节点
│       ├── ParagraphNode.vue        # 段落节点
│       ├── ListNode.vue             # 列表节点
│       ├── BlockquoteNode.vue       # 引用节点
│       ├── TableNode.vue            # 表格节点
│       ├── TextNode.vue             # 文本节点
│       └── PlaceholderNode.vue      # 占位符节点
├── utils/
│   ├── imageManager.ts              # 图片管理器
│   ├── memoryManager.ts             # 内存管理器
│   └── markdownParser.ts            # Markdown解析器（已迁移）
├── types/
│   └── nodeTypes.ts                 # 节点类型定义
└── App.vue                          # 示例应用
```

### B. 依赖说明

| 依赖 | 版本 | 用途 |
|------|------|------|
| vue | ^3.5.24 | 前端框架 |
| stream-markdown-parser | ^0.0.56 | Markdown流式解析 |
| stream-monaco | ^0.0.8 | Monaco流式更新 |
| katex | ^0.16.27 | LaTeX公式渲染 |
| monaco-editor | ^0.55.1 | 代码高亮 |

### C. 参考文档

- [Vue 3 文档](https://vuejs.org/)
- [Monaco Editor](https://microsoft.github.io/monaco-editor/)
- [KaTeX](https://katex.org/)
- [stream-markdown-parser](https://github.com/...)

---

## 文档更新记录

| 版本 | 日期 | 更新内容 |
|------|------|---------|
| v1.0.0 | 2026 | 初始版本 |

---

**文档结束**

