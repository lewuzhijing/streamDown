<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed, watch } from 'vue'
import StreamDown from './components/StreamDown.vue'

// SessionStorage 键名
const STORAGE_KEY = 'markdown-editor-content'

// 渲染方式：'custom' 使用自定义组件
const renderMode = ref<'custom'>('custom')
// 自定义输入的Markdown内容
const customMarkdown = ref('')
// 测试用的Markdown内容（来自题目示例）
const sampleMarkdown = ref(`# 前端开发中的数学与可视化应用

  在现代Web开发中，数学算法和数据可视化扮演着越来越重要的角色。本文将探讨如何在Vue.js应用中实现复杂的数学计算和图表渲染。
  
  ## 一、贝塞尔曲线的实现
  
  贝塞尔曲线广泛应用于动画和路径绘制中。其数学表达式为：

  $$B(t) = \sum_{i=0}^{n} \binom{n}{i}(1-t)^{n-i}t^i P_i, \quad t \in [0,1]$$
  
  其中 $P_i$ 是控制点，$\\binom{n}{i}$ 是二项式系数。
  
  ### 1.1 HTML Canvas实现
  
  \`\`\`html
  <template>
    <div class="canvas-container">
      <canvas ref="canvas" width="800" height="600"></canvas>
      <button @click="drawBezier">绘制曲线</button>
    </div>
  </template>
  \`\`\`
  
  ### 1.2 Vue组件代码
  
  \`\`\`javascript
  export default {
    name: 'BezierCurve',
    data() {
      return {
        points: [
          { x: 50, y: 300 },
          { x: 200, y: 100 },
          { x: 600, y: 500 },
          { x: 750, y: 300 }
        ]
      }
    },
    methods: {
      drawBezier() {
        const ctx = this.$refs.canvas.getContext('2d')
        ctx.clearRect(0, 0, 800, 600)
        
        ctx.beginPath()
        ctx.moveTo(this.points[0].x, this.points[0].y)
        ctx.bezierCurveTo(
          this.points[1].x, this.points[1].y,
          this.points[2].x, this.points[2].y,
          this.points[3].x, this.points[3].y
        )
        ctx.strokeStyle = '#4CAF50'
        ctx.lineWidth = 3
        ctx.stroke()
      }
    }
  }
  \`\`\`
  
  ## 二、傅里叶变换与信号处理
  
  在音频可视化中，傅里叶变换是核心算法：
  
  $$F(\\omega) = \\int_{-\\infty}^{\\infty} f(t)e^{-i\\omega t}dt$$
  
  离散形式为：
  
  $$X_k = \\sum_{n=0}^{N-1} x_n \\cdot e^{-\\frac{2\\pi i}{N}kn}$$
  
  ### 2.1 Python后端处理
  
  \`\`\`python
  import numpy as np
  from scipy.fft import fft, fftfreq
  
  def analyze_audio(samples, sample_rate):
      """音频频谱分析"""
      N = len(samples)
      yf = fft(samples)
      xf = fftfreq(N, 1 / sample_rate)
      
      # 计算功率谱密度
      power = np.abs(yf[:N//2]) ** 2
      
      return {
          'frequencies': xf[:N//2].tolist(),
          'magnitudes': power.tolist()
      }
  \`\`\`
  
  ![音频波形示例](https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=800&q=80)
  
  ## 三、CSS动画与性能优化
  
  ### 3.1 样式定义
  
  \`\`\`css
  .canvas-container {
    position: relative;
    width: 100%;
    max-width: 800px;
    margin: 20px auto;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    border-radius: 8px;
    overflow: hidden;
  }
  
  canvas {
    display: block;
    width: 100%;
    height: auto;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  }
  
  @keyframes pulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.05); }
  }
  
  button {
    animation: pulse 2s infinite;
    padding: 12px 24px;
    background: #4CAF50;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.3s ease;
  }
  \`\`\`
  
  ![渐变背景效果](https://images.unsplash.com/photo-1557683316-973673baf926?w=800&q=80)
  ![渐变背景效果](https://images.unsplash.com/photo-1557683316-973673baf926?w=800&q=80)
  ![渐变背景效果](https://images.unsplash.com/photo-1557683316-973673baf926?w=800&q=80)
  
  ## 四、数据配置
  
  ### 4.1 JSON配置文件
  
  \`\`\`json
  {
    "chartConfig": {
      "type": "line",
      "dimensions": {
        "width": 800,
        "height": 400
      },
      "data": {
        "labels": ["Jan", "Feb", "Mar", "Apr", "May"],
        "datasets": [{
          "label": "Sales",
          "data": [65, 59, 80, 81, 56],
          "backgroundColor": "rgba(75, 192, 192, 0.2)",
          "borderColor": "rgba(75, 192, 192, 1)"
        }]
      },
      "options": {
        "responsive": true,
        "maintainAspectRatio": false
      }
    }
  }
  \`\`\`
  
  ## 五、矩阵变换
  
  在3D图形中，变换矩阵至关重要：
  
  $$M = \\begin{bmatrix} 
  \\cos\\theta & -\\sin\\theta & 0 \\\\
  \\sin\\theta & \\cos\\theta & 0 \\\\
  0 & 0 & 1
  \\end{bmatrix}
  $$
  
  复合变换的齐次坐标表示：
  
  $$\\begin{bmatrix} x' \\\\ y' \\\\ 1 \\end{bmatrix} = \\begin{bmatrix} s_x & 0 & t_x \\\\ 0 & s_y & t_y \\\\ 0 & 0 & 1 \\end{bmatrix} \\begin{bmatrix} x \\\\ y \\\\ 1 \\end{bmatrix}$$
  
  ![3D变换示例](https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&q=80)
  
  ## 结语
  
  通过结合数学原理与现代前端技术，我们可以创建出既美观又高效的Web应用。Vue.js的响应式系统使得这些复杂计算的结果能够实时反映到用户界面上。`)

const streaming = ref(false)
const streamContent = ref('')
// 是否已经开始过渲染（点击过"开始流式渲染"按钮）
const hasStartedRendering = ref(false)
// 流式渲染配置
const streamSpeed = ref(1) // 每次渲染的字符数
const streamInterval = ref(10) // 渲染间隔（毫秒）

// 渲染配置选项
const enableImageRender = ref(true) // 是否渲染图片
const enableCodeBlockRender = ref(true) // 是否渲染代码块
const enableFormulaRender = ref(true) // 是否渲染公式
const enableDebugParseTree = ref(false) // 是否打印解析树结构

// 计算最终使用的Markdown内容
const finalMarkdownContent = computed(() => {
  // 如果还没有开始过渲染，返回空字符串
  if (!hasStartedRendering.value) {
    return ''
  }
  // 如果正在流式渲染，使用流式内容
  if (streaming.value && streamContent.value) {
    return streamContent.value
  }
  // 否则使用自定义输入或示例数据
  return customMarkdown.value.trim() || sampleMarkdown.value
})

// SessionStorage 管理函数
const saveToStorage = (content: string) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, content)
  } catch (error) {
    console.error('保存到 sessionStorage 失败:', error)
  }
}

const loadFromStorage = (): string | null => {
  try {
    return sessionStorage.getItem(STORAGE_KEY)
  } catch (error) {
    console.error('从 sessionStorage 读取失败:', error)
    return null
  }
}

const clearStorage = () => {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch (error) {
    console.error('清除 sessionStorage 失败:', error)
  }
}

// 加载示例数据到输入框
const loadSampleData = () => {
  customMarkdown.value = sampleMarkdown.value
}

// 流式渲染定时器
let streamTimer: number | null = null

// 流式渲染函数
function startStreamRender() {
  if (streaming.value) {
    // 如果正在流式渲染，停止它
    stopStreamRender()
    return
  }

  // 标记已经开始渲染
  hasStartedRendering.value = true

  // 确定要流式渲染的源文本：优先使用自定义输入，否则使用示例数据
  const sourceText = customMarkdown.value.trim() || sampleMarkdown.value
  
  if (!sourceText) {
    console.warn('没有可流式渲染的内容')
    return
  }

  // 重置流式内容
  streamContent.value = ''
  streaming.value = true
  let currentIndex = 0

  const streamStep = () => {
    if (currentIndex >= sourceText.length) {
      // 完成流式渲染
      stopStreamRender()
      // 流式渲染完成后，将完整内容保存到 customMarkdown
      customMarkdown.value = sourceText
      return
    }
    
    // 每次截取指定数量的字符
    const nextIndex = Math.min(currentIndex + streamSpeed.value, sourceText.length)
    streamContent.value = sourceText.slice(0, nextIndex)
    currentIndex = nextIndex

    // 继续下一次渲染，使用用户设置的时间间隔
    streamTimer = window.setTimeout(streamStep, streamInterval.value)
  }

  streamStep()
}

function stopStreamRender() {
  if (streamTimer !== null){
    clearTimeout(streamTimer)
    streamTimer = null
  }
  streaming.value = false
  // 停止流式渲染后，如果 streamContent 有内容，将其保存到 customMarkdown
  if (streamContent.value) {
    const sourceText = customMarkdown.value.trim() || sampleMarkdown.value
    customMarkdown.value = sourceText
    streamContent.value = ''
  }
}

// 重置
const reset = () => {
  stopStreamRender()
  streamContent.value = ''
  customMarkdown.value = ''
  hasStartedRendering.value = false
  clearStorage()
  // 重置后使用默认数据
  customMarkdown.value = sampleMarkdown.value
}

// 监听 customMarkdown 变化，自动保存到 sessionStorage（带防抖）
let saveTimer: number | null = null
watch(
  () => customMarkdown.value,
  (newValue) => {
    // 防抖处理：延迟 500ms 保存
    if (saveTimer !== null) {
      clearTimeout(saveTimer)
    }
    saveTimer = window.setTimeout(() => {
      saveToStorage(newValue)
      saveTimer = null
    }, 500)
  }
)

onMounted(() => {
  // 初始化数据：优先从 sessionStorage 加载，否则使用默认数据
  const savedContent = loadFromStorage()
  if (savedContent !== null && savedContent.trim().length > 0) {
    customMarkdown.value = savedContent
  } else {
    // 首次加载，使用默认数据
    customMarkdown.value = sampleMarkdown.value
    // 保存默认数据到 sessionStorage
    saveToStorage(sampleMarkdown.value)
  }
})

onBeforeUnmount(() => {
  // 组件卸载前清理定时器
  stopStreamRender()
  if (saveTimer !== null) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
})
</script>

<template>
  <div class="app-container">
    <div class="controls">
      <h1>Markdown流式渲染组件演示</h1>
      <div class="config-section">
        <div class="config-item">
          <label for="streamSpeed">每次截取字符数：</label>
          <input
            id="streamSpeed"
            type="number"
            v-model.number="streamSpeed"
            min="1"
            max="100"
            :disabled="streaming"
            class="config-input"
          />
        </div>
        <div class="config-item">
          <label for="streamInterval">更新间隔（毫秒）：</label>
          <input
            id="streamInterval"
            type="number"
            v-model.number="streamInterval"
            min="10"
            max="1000"
            step="10"
            :disabled="streaming"
            class="config-input"
          />
        </div>
        <div class="config-item">
          <label class="checkbox-label">
            <input
              type="checkbox"
              v-model="enableImageRender"
              :disabled="streaming"
              class="config-checkbox"
            />
            <span>渲染图片</span>
          </label>
        </div>
        <div class="config-item">
          <label class="checkbox-label">
            <input
              type="checkbox"
              v-model="enableCodeBlockRender"
              :disabled="streaming"
              class="config-checkbox"
            />
            <span>渲染代码块</span>
          </label>
        </div>
        <div class="config-item">
          <label class="checkbox-label">
            <input
              type="checkbox"
              v-model="enableFormulaRender"
              :disabled="streaming"
              class="config-checkbox"
            />
            <span>渲染公式</span>
          </label>
        </div>
        <div class="config-item">
          <label class="checkbox-label">
            <input
              type="checkbox"
              v-model="enableDebugParseTree"
              class="config-checkbox"
            />
            <span>调试解析树</span>
          </label>
        </div>
        <div class="button-group">
          <button @click="startStreamRender">
            {{ streaming ? '停止流式渲染' : '开始流式渲染' }}
          </button>
          <button @click="loadSampleData">使用示例数据</button>
          <button @click="reset" :disabled="!streamContent && !customMarkdown">重置</button>
        </div>
      </div>
    </div>
    <div class="content-wrapper">
      <div class="markdown-editor">
        <div class="editor-header">
          <h2>Markdown 输入</h2>
        </div>
        <textarea
          v-model="customMarkdown"
          class="markdown-textarea"
          placeholder="在此输入 Markdown 内容，右侧将实时渲染..."
        ></textarea>
      </div>
      <div class="markdown-preview">
        <div class="preview-header">
          <h2>渲染结果</h2>
        </div>
        <div class="preview-content">
          <StreamDown
            :key="`custom-${renderMode}`"
            :stream-content="finalMarkdownContent"
            :streaming="streaming"
            :speed="10"
            :enable-image-render="enableImageRender"
            :enable-code-block-render="enableCodeBlockRender"
            :enable-formula-render="enableFormulaRender"
            :enable-debug-parse-tree="enableDebugParseTree"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.app-container {
  min-height: 100vh;
  background: #f5f5f5;
}

.controls {
  background: white;
  padding: 12px 16px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  margin-bottom: 12px;
}

.controls h1 {
  margin: 0 0 12px 0;
  font-size: 18px;
  color: #333;
  font-weight: 600;
}

.config-section {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 0;
  padding: 10px 12px;
  background: #f8f9fa;
  border-radius: 4px;
  flex-wrap: wrap;
}

.config-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.config-item label {
  font-size: 13px;
  color: #333;
  font-weight: 500;
  white-space: nowrap;
}

.config-input {
  width: 80px;
  padding: 4px 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 13px;
  outline: none;
  transition: border-color 0.3s;
}

.config-input:focus {
  border-color: #0366d6;
}

.config-input:disabled {
  background: #e9ecef;
  color: #6c757d;
  cursor: not-allowed;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  font-size: 13px;
  color: #333;
  font-weight: 500;
  user-select: none;
}

.checkbox-label:has(input:disabled) {
  cursor: not-allowed;
  opacity: 0.6;
}

.config-checkbox {
  width: 16px;
  height: 16px;
  cursor: pointer;
  accent-color: #0366d6;
}

.config-checkbox:disabled {
  cursor: not-allowed;
}

.render-mode-selector {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 15px;
  padding: 10px;
  background: #f8f9fa;
  border-radius: 4px;
}

.render-mode-selector label {
  font-weight: 500;
  color: #333;
}

.render-mode-selector button {
  padding: 8px 16px;
  background: white;
  color: #0366d6;
  border: 1px solid #0366d6;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s;
}

.render-mode-selector button:hover:not(:disabled) {
  background: #f0f7ff;
}

.render-mode-selector button.active {
  background: #0366d6;
  color: white;
}

.render-mode-selector button:disabled {
  background: #e9ecef;
  color: #6c757d;
  border-color: #dee2e6;
  cursor: not-allowed;
}

.button-group {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.button-group button {
  padding: 6px 14px;
  background: #0366d6;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.3s;
}

.button-group button:hover:not(:disabled) {
  background: #0256c2;
}

.button-group button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.content-wrapper {
  display: flex;
  height: calc(100vh - 160px);
  gap: 0;
  margin: 0;
  max-width: 100%;
  overflow: hidden;
}

.markdown-editor {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: white;
  border-right: 2px solid #eaecef;
  overflow: hidden;
}

.editor-header {
  padding: 15px 20px;
  background: #f8f9fa;
  border-bottom: 1px solid #eaecef;
}

.editor-header h2 {
  margin: 0;
  font-size: 18px;
  color: #333;
  font-weight: 600;
}

.markdown-textarea {
  flex: 1;
  width: 100%;
  padding: 20px;
  border: none;
  outline: none;
  resize: none;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 14px;
  line-height: 1.6;
  color: #333;
  background: #fff;
  overflow-y: auto;
}

.markdown-textarea::placeholder {
  color: #999;
}

.markdown-preview {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #fff;
  overflow: hidden;
}

.preview-header {
  padding: 15px 20px;
  background: #f8f9fa;
  border-bottom: 1px solid #eaecef;
}

.preview-header h2 {
  margin: 0;
  font-size: 18px;
  color: #333;
  font-weight: 600;
}

.preview-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}
</style>