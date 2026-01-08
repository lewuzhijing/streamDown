/**
 * 节点类型定义
 * 定义统一的节点数据结构，用于流式渲染
 */

export type NodeType =
  | "text"
  | "heading"
  | "paragraph"
  | "code_block"
  | "latex_block"
  | "latex_inline"
  | "image"
  | "list"
  | "list_item"
  | "blockquote"
  | "table"
  | "table_row"
  | "table_cell"
  | "hr"
  | "link"
  | "strong"
  | "em"
  | "br";

/**
 * 基础节点接口
 */
export interface BaseNode {
  type: NodeType;
  index: number; // 稳定的索引，用于 Vue key
  content?: string; // 节点内容
}

/**
 * 文本节点
 */
export interface TextNode extends BaseNode {
  type: "text";
  content: string;
}

/**
 * 标题节点
 */
export interface HeadingNode extends BaseNode {
  type: "heading";
  level: 1 | 2 | 3 | 4 | 5 | 6;
  content: string;
}

/**
 * 段落节点
 */
export interface ParagraphNode extends BaseNode {
  type: "paragraph";
  content: string;
}

/**
 * 代码块节点
 */
export interface CodeBlockNode extends BaseNode {
  type: "code_block";
  code: string;
  language?: string;
  raw?: string; // 原始 Markdown 文本
}

/**
 * LaTeX 块级公式节点
 */
export interface LatexBlockNode extends BaseNode {
  type: "latex_block";
  formula: string;
  raw?: string;
  loading?: boolean;
}

/**
 * LaTeX 行内公式节点
 */
export interface LatexInlineNode extends BaseNode {
  type: "latex_inline";
  formula: string;
  raw?: string;
  loading?: boolean;
}

/**
 * 图片节点
 */
export interface ImageNode extends BaseNode {
  type: "image";
  src: string;
  alt?: string;
  title?: string;
  raw?: string; // 原始 Markdown 文本
}

/**
 * 列表节点
 */
export interface ListNode extends BaseNode {
  type: "list";
  ordered: boolean;
  items: ListItemNode[];
}

/**
 * 列表项节点
 */
export interface ListItemNode extends BaseNode {
  type: "list_item";
  content: string;
}

/**
 * 引用块节点
 */
export interface BlockquoteNode extends BaseNode {
  type: "blockquote";
  content: string;
}

/**
 * 表格节点
 */
export interface TableNode extends BaseNode {
  type: "table";
  headers: string[];
  rows: string[][];
}

/**
 * 水平分割线节点
 */
export interface HrNode extends BaseNode {
  type: "hr";
}

/**
 * 链接节点
 */
export interface LinkNode extends BaseNode {
  type: "link";
  href: string;
  text: string;
  title?: string;
}

/**
 * 粗体节点
 */
export interface StrongNode extends BaseNode {
  type: "strong";
  content: string;
}

/**
 * 斜体节点
 */
export interface EmNode extends BaseNode {
  type: "em";
  content: string;
}

/**
 * 换行节点
 */
export interface BrNode extends BaseNode {
  type: "br";
}

/**
 * 联合类型：所有节点类型
 */
export type MarkdownNode =
  | TextNode
  | HeadingNode
  | ParagraphNode
  | CodeBlockNode
  | LatexBlockNode
  | LatexInlineNode
  | ImageNode
  | ListNode
  | ListItemNode
  | BlockquoteNode
  | TableNode
  | HrNode
  | LinkNode
  | StrongNode
  | EmNode
  | BrNode;

/**
 * 批次渲染配置
 */
export interface BatchRenderingConfig {
  initialRenderBatchSize: number; // 初始批次大小
  renderBatchSize: number; // 后续批次大小
  renderBatchDelay: number; // 批次延迟（ms）
  renderBatchBudgetMs: number; // 每批次预算时间（ms）
}

/**
 * 默认批次渲染配置
 */
export const DEFAULT_BATCH_CONFIG: BatchRenderingConfig = {
  initialRenderBatchSize: 40,
  renderBatchSize: 16,
  renderBatchDelay: 16,
  renderBatchBudgetMs: 6,
};
