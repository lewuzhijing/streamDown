<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import StreamDown from './components/StreamDown.vue'
import StreamDownMarkstream from './components/StreamDownMarkstream.vue'
import defaultMarkdown from './const/markdown'
// 渲染方式：'custom' 使用自定义组件，'markstream' 使用 markstream-vue 库
const renderMode = ref<'custom' | 'markstream'>('custom')
// 测试用的Markdown内容（来自题目示例）
const sampleMarkdown = ref(`# 前端开发中的数学与可视化应用
  ![音频波形示例](https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=800&q=80)
  ![音频波形示例](https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=800&q=80)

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
  \\end{bmatrix}$$
  
  复合变换的齐次坐标表示：
  
  $$\\begin{bmatrix} x' \\\\ y' \\\\ 1 \\end{bmatrix} = \\begin{bmatrix} s_x & 0 & t_x \\\\ 0 & s_y & t_y \\\\ 0 & 0 & 1 \\end{bmatrix} \\begin{bmatrix} x \\\\ y \\\\ 1 \\end{bmatrix}$$
  
  ![3D变换示例](https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&q=80)
  
  ## 结语
  
  通过结合数学原理与现代前端技术，我们可以创建出既美观又高效的Web应用。Vue.js的响应式系统使得这些复杂计算的结果能够实时反映到用户界面上。`)

const streaming = ref(false)
const streamContent = ref('')
// 流式渲染配置
const streamSpeed = ref(10) // 每次渲染的字符数
const streamInterval = ref(110) // 渲染间隔（毫秒）

// 流式渲染定时器
let streamTimer: number | null = null

// 流式渲染函数
function startStreamRender() {
  if (streaming.value) {
    // 如果正在流式渲染，停止它
    stopStreamRender()
    return
  }

  // 重置流式内容
  // streamContent.value = ''
  streaming.value = true
  let currentIndex = 0
  const fullText = sampleMarkdown.value

  const streamStep = () => {
    if (currentIndex >= fullText.length) {
      // 完成流式渲染
      stopStreamRender()
      return
    }
    console.log('streamContent', streamContent.value)
    // 每次截取指定数量的字符
    const nextIndex = Math.min(currentIndex + streamSpeed.value, fullText.length)
    streamContent.value = fullText.slice(0, nextIndex)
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
  // 确保显示完整内容
  // if (streamContent.value && streamContent.value !== sampleMarkdown.value) {
  //   streamContent.value = sampleMarkdown.value
  // }
}

// 重置
const reset = () => {
  stopStreamRender()
  streamContent.value = ''
}
const toSwitch = (mode: 'custom' | 'markstream') => {
  renderMode.value = mode
  reset()
}

onMounted(() => {
  // 自动开始流式渲染演示
  setTimeout(() => {
    // startStreamRender()
  }, 500)
})

onBeforeUnmount(() => {
  // 组件卸载前清理定时器
  stopStreamRender()
})
</script>

<template>
  <div class="app-container">
    <div class="controls">
      <h1>Markdown流式渲染组件演示</h1>
      <div class="render-mode-selector">
        <label>渲染方式：</label>
        <button @click="toSwitch('custom')" :class="{ active: renderMode === 'custom' }" :disabled="streaming">
          自定义组件
        </button>
        <button @click="toSwitch('markstream')" :class="{ active: renderMode === 'markstream' }" :disabled="streaming">
          Markstream-Vue
        </button>
      </div>
      <div class="button-group">
        <button @click="startStreamRender">
          {{ streaming ? '停止流式渲染' : '开始流式渲染' }}
        </button>
        <button @click="reset" :disabled="streamContent.length === 0">重置</button>
      </div>
    </div>
    <div class="content-wrapper">
      <StreamDown v-if="renderMode === 'custom'" :key="`custom-${renderMode}`" :stream-content="streamContent"
        :streaming="streaming" :speed="10" />
      <StreamDownMarkstream v-else :key="`markstream-${renderMode}`" :stream-content="streamContent"
        :streaming="streaming" />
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
  padding: 20px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  margin-bottom: 20px;
}

.controls h1 {
  margin: 0 0 20px 0;
  font-size: 24px;
  color: #333;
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
  gap: 10px;
}

.button-group button {
  padding: 10px 20px;
  background: #0366d6;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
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
  max-width: 1200px;
  margin: 0 auto;
  /* background: white; */
  min-height: calc(100vh - 200px);
  /* box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1); */
}
</style>