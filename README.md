# Markdown流式渲染组件 (StreamDown)

基于Vue3实现的通用可扩展Markdown流式渲染组件，支持高性能的内容渲染，适用于大模型智能对话机器人的答案展示。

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
- ✅ **多语言支持**：支持HTML、CSS、JavaScript、Python、JSON等主流语言
- ✅ **无布局抖动**：流式渲染过程中通过高度锁定机制保证布局稳定
- ✅ **文本选中和复制**：保证文本选中和复制功能的稳定性
- ✅ **自动语言检测**：未指定语言时自动检测代码语言

#### 3. LaTeX公式渲染
- ✅ **行内公式**：支持 `$...$` 格式的行内公式
- ✅ **块级公式**：支持 `$$...$$` 格式的块级公式
- ✅ **容错处理**：流式过程中避免公式解析异常或显示乱码
- ✅ **防重复渲染**：已渲染的公式不会重复处理

### 性能优化
- ✅ **内存稳定**：使用Set和Map进行缓存管理，避免内存泄漏
- ✅ **增量渲染**：智能分块渲染，保持Markdown块完整性
- ✅ **DOM优化**：减少不必要的DOM操作，使用nextTick批量更新

## 技术栈

- **Vue 3** - 前端框架
- **TypeScript** - 类型支持
- **marked** - Markdown解析器
- **highlight.js** - 代码高亮
- **KaTeX** - LaTeX公式渲染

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

## Props

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `content` | `string` | `''` | 完整的Markdown内容（非流式模式） |
| `streamContent` | `string` | `''` | 流式内容（流式模式） |
| `streaming` | `boolean` | `false` | 是否正在流式输出 |
| `speed` | `number` | `10` | 流式输出速度（毫秒） |

## 技术实现方案

### 1. 流式渲染机制

组件采用智能分块策略，在流式输出时保持Markdown块的完整性：
- 代码块：一次性输出整个代码块
- LaTeX公式：一次性输出整个公式
- 图片标记：一次性输出整个图片标记
- 普通文本：逐字符输出

### 2. 图片防重复和防闪烁

- **防重复**：使用`Map`记录已渲染的图片URL，相同URL的图片只渲染一次
- **防闪烁**：
  - 初始opacity为0，加载完成后渐变为1
  - 使用CSS transition实现平滑过渡
  - 使用lazy loading延迟加载

### 3. 代码高亮优化

- **防布局抖动**：
  - 记录代码块原始高度
  - 高亮后如果高度变化，设置minHeight保持稳定
  - 使用Set记录已高亮的代码块，避免重复处理
- **稳定性保证**：
  - 只在代码块完整时才进行高亮
  - 错误处理机制，高亮失败不影响显示

### 4. LaTeX公式渲染

- **渲染策略**：
  - 在HTML字符串中预渲染公式
  - DOM更新后再次检查并渲染未处理的公式
- **容错机制**：
  - 使用`throwOnError: false`避免解析错误
  - 渲染失败时保留原始文本
  - 使用Set记录已渲染的公式，避免重复

### 5. 性能优化

- **内存管理**：
  - 使用Set和Map进行缓存，避免重复计算
  - 组件卸载时清理所有缓存
- **渲染优化**：
  - 使用`nextTick`批量DOM更新
  - 减少不必要的重新渲染
  - 智能检测已处理的内容，跳过重复处理

## 开发

```bash
# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 预览生产版本
npm run preview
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

