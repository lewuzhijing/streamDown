/**
 * 内存管理器
 * 用于监控和管理组件内存使用，防止内存泄漏
 */

interface MemoryStats {
  nodeCount: number
  imageCacheSize: number
  estimatedMemory: number // 估算的内存使用（KB）
}

class MemoryManager {
  private maxNodes = 2000 // 最大节点数
  private maxImageCache = 100 // 最大图片缓存数
  private cleanupThreshold = 0.8 // 清理阈值（达到最大值的80%时清理）

  /**
   * 检查是否需要清理内存
   */
  shouldCleanup(nodeCount: number, imageCacheSize: number): boolean {
    return (
      nodeCount > this.maxNodes * this.cleanupThreshold ||
      imageCacheSize > this.maxImageCache * this.cleanupThreshold
    )
  }

  /**
   * 获取内存统计信息
   */
  getMemoryStats(nodeCount: number, imageCacheSize: number): MemoryStats {
    // 估算内存使用
    // 每个节点约 1KB，每张图片缓存约 10KB
    const estimatedMemory = nodeCount * 1 + imageCacheSize * 10

    return {
      nodeCount,
      imageCacheSize,
      estimatedMemory
    }
  }

  /**
   * 建议保留的节点数量（用于清理）
   */
  getRecommendedNodeCount(currentCount: number): number {
    if (currentCount <= this.maxNodes * this.cleanupThreshold) {
      return currentCount
    }
    // 保留最近的60%节点
    return Math.floor(currentCount * 0.6)
  }

  /**
   * 建议保留的图片缓存数量（用于清理）
   */
  getRecommendedImageCacheSize(currentSize: number): number {
    if (currentSize <= this.maxImageCache * this.cleanupThreshold) {
      return currentSize
    }
    // 保留最近的60%缓存
    return Math.floor(currentSize * 0.6)
  }
}

// 导出单例
export const memoryManager = new MemoryManager()


