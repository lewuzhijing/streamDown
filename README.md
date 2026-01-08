# Markdown流式渲染组件 (StreamDown)

基于Vue3实现的通用可扩展Markdown流式渲染组件，支持高性能的内容渲染，适用于大模型智能对话机器人的答案展示。

## 项目概述

StreamDown 是一个专为流式内容渲染设计的 Markdown 组件，特别适用于大模型智能对话场景。组件支持实时流式渲染、代码高亮、LaTeX 公式渲染等核心功能，并针对性能进行了深度优化。

> 📖 **详细文档**：更多技术实现细节请参考 [Markdown流式渲染组件技术文档.md](./Markdown流式渲染组件技术文档.md)

## 功能特性

### 核心功能
- ✅ **流式渲染**：支持Markdown内容的增量流式渲染，模拟真实的打字效果，实现内容的逐字/逐块展示
- ✅ **标准Markdown语法**：完整支持标题、列表、引用、表格等标准Markdown语法

### 扩展功能

#### 1. 图片渲染优化
- ✅ **防重复渲染**：流式输出过程中，同一图片仅加载渲染一次
- ✅ **防闪烁**：通过opacity过渡和lazy loading避免图片在渲染过程中出现闪烁或重绘
- ✅ **错误处理**：图片加载失败时自动隐藏，不影响整体布局

#### 2. 代码块高亮
- ✅ **多语言支持**：支持HTML、CSS、JavaScript、Python、JSON、TypeScript、Shell等主流语言
- ✅ **Monaco编辑器集成**：使用Monaco Editor提供专业的代码高亮和编辑体验
- ✅ **增量更新**：流式更新时使用增量编辑操作，避免完全重新渲染
- ✅ **无布局抖动**：通过防抖更新和高度锁定机制保证布局稳定
- ✅ **文本选中和复制**：保证文本选中和复制功能的稳定性
- ✅ **自动语言检测**：智能识别代码语言，支持多种语言别名

#### 3. LaTeX公式渲染
- ✅ **行内公式**：支持 `$...$` 格式的行内公式
- ✅ **块级公式**：支持 `$$...$$` 格式的块级公式
- ✅ **容错处理**：流式过程中避免公式解析异常或显示乱码
- ✅ **防重复渲染**：已渲染的公式不会重复处理

### 性能优化
- ✅ **内存稳定**：使用图片缓存管理器和内存管理器，防止内存泄漏
- ✅ **增量渲染**：智能分块渲染，保持Markdown块完整性，减少重新解析
- ✅ **批次渲染**：支持批次渲染配置，控制初始渲染和后续渲染的批次大小
- ✅ **DOM优化**：减少不必要的DOM操作，使用防抖和批量更新
- ✅ **虚拟化支持**：可选启用虚拟化渲染，只渲染可见区域的节点

## 技术栈

- **Vue 3** (^3.5.24) - 前端框架
- **TypeScript** (~5.9.3) - 类型支持
- **markdown-it** (^14.1.0) - Markdown解析器
- **Monaco Editor** (^0.55.1) - 代码高亮和编辑
- **KaTeX** (^0.16.27) - LaTeX公式渲染
- **Shiki** (^3.20.0) - 备用代码高亮方案

## 安装依赖

```bash
npm install
```

## 使用方法

### 基础用法

```vue
<template>
  <StreamDown :content="markdownContent" />
</template>

<script setup>
import StreamDown from './components/StreamDown.vue'

const markdownContent = `# 标题

这是一段Markdown内容。`
</script>
```

### 流式渲染

```vue
<template>
  <StreamDown 
    :stream-content="streamContent"
    :streaming="isStreaming"
    :speed="10"
  />
</template>

<script setup>
import { ref } from 'vue'
import StreamDown from './components/StreamDown.vue'

const streamContent = ref('')
const isStreaming = ref(false)

// 模拟流式输出
const startStream = () => {
  isStreaming.value = true
  const content = '# 标题\n\n内容...'
  let index = 0
  
  const timer = setInterval(() => {
    if (index < content.length) {
      streamContent.value = content.substring(0, index + 5)
      index += 5
    } else {
      clearInterval(timer)
      isStreaming.value = false
    }
  }, 10)
}
</script>
```

## API 文档

### StreamDown 组件 Props

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `streamContent` | `string` | `''` | 流式内容（流式模式） |
| `streaming` | `boolean` | `false` | 是否正在流式输出 |
| `speed` | `number` | `10` | 流式输出速度（毫秒，仅内部流式模式使用） |

### NodeRenderer 组件 Props

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `nodes` | `MarkdownNode[]` | `[]` | 要渲染的节点数组 |
| `indexKey` | `string` | `'markdown-renderer'` | 用于生成唯一key的前缀 |
| `incrementalRendering` | `boolean` | `true` | 是否启用增量渲染 |
| `batchConfig` | `Partial<BatchRenderingConfig>` | `{}` | 批次渲染配置 |
| `typewriter` | `boolean` | `true` | 是否启用打字机效果 |
| `maxLiveNodes` | `number` | `0` | 最大保留节点数（0表示不限制） |
| `virtualizationEnabled` | `boolean` | `false` | 是否启用虚拟化渲染 |

### BatchRenderingConfig 配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `initialRenderBatchSize` | `number` | `40` | 初始渲染批次大小 |
| `renderBatchSize` | `number` | `16` | 后续渲染批次大小 |
| `renderBatchDelay` | `number` | `16` | 批次渲染延迟（毫秒） |
| `renderBatchBudgetMs` | `number` | `6` | 每批次预算时间（毫秒） |

## 技术实现方案

### 1. 流式渲染机制

组件采用智能分块策略，在流式输出时保持Markdown块的完整性：
- 代码块：一次性输出整个代码块
- LaTeX公式：一次性输出整个公式
- 图片标记：一次性输出整个图片标记
- 普通文本：逐字符输出

### 2. 图片防重复和防闪烁

- **防重复渲染**：
  - 使用全局图片管理器（`imageManager`）记录已渲染的图片URL
  - 相同URL的图片只加载一次，后续出现时复用已加载的图片
  - 支持图片预加载和尺寸缓存
- **防闪烁机制**：
  - 初始opacity为0，加载完成后渐变为1
  - 使用CSS transition实现平滑过渡（0.4s）
  - 已缓存的图片立即显示，无过渡动画
  - 使用lazy loading延迟加载未缓存的图片
  - 加载中显示shimmer动画占位符

### 3. 代码高亮优化（Monaco Editor）

- **增量更新机制**：
  - 流式更新时检测新内容是否为旧内容的扩展
  - 如果是扩展，使用`pushEditOperations`进行增量追加，避免完全重新渲染
  - 如果不是扩展，保存滚动位置后更新，然后恢复滚动位置
- **防布局抖动**：
  - 禁用自动布局（`automaticLayout: false`），手动控制布局
  - 使用防抖更新（16ms），减少频繁更新导致的抖动
  - 内容变化时自动调整高度，但设置最小高度避免突然变化
- **稳定性保证**：
  - 确保文本可以正常选中和复制（`user-select: text`）
  - 错误处理机制，初始化失败不影响显示
  - 支持多种语言别名映射（js→javascript, py→python等）

### 4. LaTeX公式渲染

- **完整性检测**：
  - 检查公式是否完整（括号匹配、命令完整、环境闭合）
  - 流式渲染时，不完整的公式显示占位符，避免解析错误
- **容错机制**：
  - 使用`throwOnError: false`避免解析错误中断渲染
  - 渲染失败时尝试修复常见问题（移除不可见字符、规范化空白）
  - 修复后仍失败，显示原始公式文本（带错误样式）
  - 支持不严格模式（`strict: false`），允许一些不规范的语法
- **错误处理**：
  - 不完整的公式显示占位符（灰色背景）
  - 渲染失败的公式显示错误样式（红色边框）
  - 所有错误都有降级方案，不会影响整体渲染

### 5. 性能优化

- **内存管理**：
  - 图片缓存管理器：统一管理图片加载状态和尺寸缓存
  - 内存管理器：监控节点数量和缓存大小，自动触发清理
  - 节点清理：当节点数量超过阈值时，清理较早的节点（保留最近的60%）
  - 组件卸载时清理状态，但保留图片缓存（可能被其他组件使用）
- **渲染优化**：
  - 增量解析：只解析新增内容，避免完全重新解析
  - 批次渲染：初始渲染40个节点，后续每批16个节点
  - 自适应批次大小：根据渲染时间动态调整批次大小
  - 防抖更新：代码块和LaTeX公式使用防抖更新（16-50ms）
  - 虚拟化支持：可选启用虚拟化，只渲染可见区域的节点
- **DOM优化**：
  - 使用CSS `contain`属性限制重排范围
  - 预设最小高度避免高度突变
  - 减少不必要的DOM操作和重新渲染

## 开发

```bash
# 启动开发服务器
pnpm run dev

# 构建生产版本
pnpm run build

# 预览生产版本
pnpm run preview
```

## 浏览器支持

- Chrome (推荐)
- Edge
- Firefox
- Safari

## 注意事项

1. **图片加载**：确保图片URL可访问，支持CORS
2. **LaTeX公式**：复杂的LaTeX公式可能需要较长的渲染时间
3. **代码高亮**：首次加载highlight.js可能需要一些时间
4. **内存使用**：长时间运行建议定期清理缓存

## 许可证

MIT

