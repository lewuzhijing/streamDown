# 使用示例

## 基础示例

### 1. 即时渲染模式

```vue
<template>
  <StreamDown :content="markdownContent" />
</template>

<script setup>
import { ref } from 'vue'
import StreamDown from './components/StreamDown.vue'

const markdownContent = ref(`# 标题

这是一段**Markdown**内容。

\`\`\`javascript
console.log('Hello World')
\`\`\`
`)
</script>
```

### 2. 流式渲染模式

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

// 模拟从API接收流式数据
const startStream = async () => {
  isStreaming.value = true
  const fullContent = '# 标题\n\n内容...'
  
  // 模拟逐字符接收
  for (let i = 0; i < fullContent.length; i++) {
    streamContent.value = fullContent.substring(0, i + 1)
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  
  isStreaming.value = false
}
</script>
```

### 3. 从WebSocket接收流式数据

```vue
<template>
  <StreamDown 
    :stream-content="streamContent"
    :streaming="isStreaming"
  />
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import StreamDown from './components/StreamDown.vue'

const streamContent = ref('')
const isStreaming = ref(false)
let ws = null

onMounted(() => {
  ws = new WebSocket('ws://api.example.com/stream')
  
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data)
    
    if (data.type === 'start') {
      isStreaming.value = true
      streamContent.value = ''
    } else if (data.type === 'chunk') {
      streamContent.value += data.content
    } else if (data.type === 'end') {
      isStreaming.value = false
    }
  }
})

onUnmounted(() => {
  if (ws) {
    ws.close()
  }
})
</script>
```

## 高级用法

### 自定义样式

```vue
<template>
  <div class="custom-container">
    <StreamDown :content="content" />
  </div>
</template>

<style scoped>
.custom-container :deep(.streamdown-content) {
  font-size: 16px;
  line-height: 1.8;
}

.custom-container :deep(pre) {
  background: #1e1e1e;
  color: #d4d4d4;
}
</style>
```

### 处理图片加载事件

```vue
<template>
  <StreamDown 
    :content="content"
    @image-loaded="onImageLoaded"
  />
</template>

<script setup>
import { onMounted } from 'vue'
import StreamDown from './components/StreamDown.vue'

const onImageLoaded = () => {
  // 图片加载完成后的处理
  console.log('图片加载完成')
}

onMounted(() => {
  // 监听图片加载事件
  const container = document.getElementById('streamdown-container')
  if (container) {
    container.addEventListener('load', (e) => {
      if (e.target.tagName === 'IMG') {
        onImageLoaded()
      }
    }, true)
  }
})
</script>
```

## 支持的Markdown语法

### 基础语法

- 标题：`# H1`, `## H2`, `### H3`
- 粗体：`**粗体**`
- 斜体：`*斜体*`
- 代码：`` `代码` ``
- 代码块：`` ```语言 ``

### 扩展语法

- 表格
- 引用
- 列表（有序/无序）
- 链接
- 图片

### 特殊内容

- LaTeX公式：`$行内公式$` 或 `$$块级公式$$`
- 代码高亮：支持HTML、CSS、JavaScript、Python、JSON等

## 注意事项

1. **性能**：对于超长内容，建议使用虚拟滚动或分页
2. **图片**：确保图片URL可访问，支持CORS
3. **LaTeX**：复杂公式可能需要较长的渲染时间
4. **内存**：长时间运行建议定期清理或重置组件

