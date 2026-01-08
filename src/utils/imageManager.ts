/**
 * 图片管理器
 * 用于防止流式渲染过程中重复加载和渲染同一图片
 */

interface ImageCacheEntry {
  src: string;
  loaded: boolean;
  dimensions?: { width: number; height: number };
  error: boolean;
  loadPromise?: Promise<{ width: number; height: number } | null>;
}

class ImageManager {
  private imageCache = new Map<string, ImageCacheEntry>();
  private loadingImages = new Map<
    string,
    Promise<{ width: number; height: number } | null>
  >();

  /**
   * 检查图片是否已加载
   */
  isImageLoaded(src: string): boolean {
    const entry = this.imageCache.get(src);
    return entry?.loaded ?? false;
  }

  /**
   * 检查图片是否正在加载
   */
  isImageLoading(src: string): boolean {
    return this.loadingImages.has(src);
  }

  /**
   * 获取图片缓存信息
   */
  getImageCache(src: string): ImageCacheEntry | undefined {
    return this.imageCache.get(src);
  }

  /**
   * 预加载图片并获取尺寸
   */
  preloadImage(src: string): Promise<{ width: number; height: number } | null> {
    // 如果已有缓存，直接返回
    const cached = this.imageCache.get(src);
    if (cached?.loadPromise) {
      return cached.loadPromise;
    }

    // 如果正在加载，返回现有的 Promise
    if (this.loadingImages.has(src)) {
      return this.loadingImages.get(src)!;
    }

    // 创建新的加载 Promise
    const loadPromise = new Promise<{ width: number; height: number } | null>(
      (resolve) => {
        const img = new Image();

        img.onload = () => {
          const dimensions = {
            width: img.naturalWidth,
            height: img.naturalHeight,
          };
          this.imageCache.set(src, {
            src,
            loaded: true,
            dimensions,
            error: false,
            loadPromise,
          });
          this.loadingImages.delete(src);
          resolve(dimensions);
        };

        img.onerror = () => {
          this.imageCache.set(src, {
            src,
            loaded: false,
            error: true,
            loadPromise,
          });
          this.loadingImages.delete(src);
          resolve(null);
        };

        img.src = src;
      }
    );

    this.loadingImages.set(src, loadPromise);
    return loadPromise;
  }

  /**
   * 标记图片为已渲染（用于防重复渲染）
   */
  markImageRendered(src: string): void {
    if (!this.imageCache.has(src)) {
      this.imageCache.set(src, {
        src,
        loaded: false,
        error: false,
      });
    }
  }

  /**
   * 检查图片是否已渲染
   */
  isImageRendered(src: string): boolean {
    return this.imageCache.has(src);
  }

  /**
   * 清理缓存（可选，用于内存管理）
   */
  clearCache(): void {
    this.imageCache.clear();
    this.loadingImages.clear();
  }

  /**
   * 清理指定图片的缓存
   */
  removeImage(src: string): void {
    this.imageCache.delete(src);
    this.loadingImages.delete(src);
  }

  /**
   * 获取缓存统计信息
   */
  getCacheStats(): {
    total: number;
    loaded: number;
    loading: number;
    errors: number;
  } {
    let loaded = 0;
    let errors = 0;

    this.imageCache.forEach((entry) => {
      if (entry.loaded) loaded++;
      if (entry.error) errors++;
    });

    return {
      total: this.imageCache.size,
      loaded,
      loading: this.loadingImages.size,
      errors,
    };
  }

  /**
   * 获取所有缓存的图片 URL 列表
   */
  getAllCachedImages(): string[] {
    return Array.from(this.imageCache.keys());
  }

  /**
   * 保留指定列表的图片，删除其他图片
   * @param keepList 需要保留的图片 URL 列表
   */
  removeImagesExcept(keepList: string[]): void {
    const keepSet = new Set(keepList);
    const toRemove: string[] = [];

    this.imageCache.forEach((_, src) => {
      if (!keepSet.has(src)) {
        toRemove.push(src);
      }
    });

    toRemove.forEach((src) => {
      this.removeImage(src);
    });
  }
}

// 导出单例
export const imageManager = new ImageManager();
