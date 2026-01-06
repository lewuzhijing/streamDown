/**
 * Markdown 解析器
 * 将 Markdown 内容解析为节点数组，用于流式渲染
 */

import MarkdownIt from "markdown-it";
import type { Token } from "markdown-it";
import type { MarkdownNode } from "../types/nodeTypes";

// 创建 markdown-it 实例
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
});

/**
 * 解析 Markdown 内容为节点数组
 */
export function parseMarkdownToNodes(content: string): MarkdownNode[] {
  if (!content || content.trim().length === 0) {
    return [];
  }

  try {
    // 使用 markdown-it 解析 tokens
    const tokens = md.parse(content, {});
    console.log("tokens", tokens);
    const nodes: MarkdownNode[] = [];
    let index = 0;

    // 遍历 tokens 并转换为节点
    let i = 0;
    while (i < tokens.length) {
      const { convertedNodes, consumed } = convertTokenToNodes(
        tokens,
        i,
        index
      );
      nodes.push(...convertedNodes);
      index += convertedNodes.length;
      i += consumed;
    }

    return nodes;
  } catch (error) {
    console.error("Markdown 解析错误:", error);
    // 解析失败时返回一个文本节点
    return [
      {
        type: "text",
        index: 0,
        content: content,
      },
    ];
  }
}

/**
 * 将 markdown-it token 转换为节点数组
 * @param tokens 所有 tokens 数组
 * @param startTokenIndex 当前处理的 token 索引
 * @param startNodeIndex 起始节点索引
 * @returns 转换后的节点数组和消耗的 token 数量
 */
function convertTokenToNodes(
  tokens: Token[],
  startTokenIndex: number,
  startNodeIndex: number
): { convertedNodes: MarkdownNode[]; consumed: number } {
  const nodes: MarkdownNode[] = [];
  let currentIndex = startNodeIndex;
  const token = tokens[startTokenIndex];
  if (!token) {
    return { convertedNodes: [], consumed: 1 };
  }
  let consumed = 1;

  switch (token.type) {
    case "heading_open": {
      // markdown-it 使用 heading_open, inline, heading_close 结构
      const level = parseInt(token.tag.substring(1)) as 1 | 2 | 3 | 4 | 5 | 6;
      let content = "";

      // 查找对应的 inline token
      const inlineToken =
        startTokenIndex + 1 < tokens.length
          ? tokens[startTokenIndex + 1]
          : undefined;
      if (inlineToken && inlineToken.type === "inline") {
        content = extractTextFromInlineTokens(inlineToken);
        consumed = 3; // heading_open, inline, heading_close
      }

      nodes.push({
        type: "heading",
        index: currentIndex++,
        level,
        content,
      });
      break;
    }

    case "paragraph_open": {
      // markdown-it 使用 paragraph_open, inline, paragraph_close 结构
      let content = "";

      // 查找对应的 inline token
      const inlineToken =
        startTokenIndex + 1 < tokens.length
          ? tokens[startTokenIndex + 1]
          : undefined;
      if (inlineToken && inlineToken.type === "inline") {
        content = extractTextFromInlineTokens(inlineToken);
        consumed = 3; // paragraph_open, inline, paragraph_close
      }

      if (content.trim()) {
        // 检查是否包含 LaTeX 公式
        const latexNodes = extractLatexNodes(content, currentIndex);
        if (latexNodes.length > 0) {
          nodes.push(...latexNodes);
          currentIndex += latexNodes.length;
        } else {
          nodes.push({
            type: "paragraph",
            index: currentIndex++,
            content,
          });
        }
      }
      break;
    }

    case "fence": {
      // markdown-it 使用 fence token 表示代码块
      const codeToken = token as Token;
      nodes.push({
        type: "code_block",
        index: currentIndex++,
        code: codeToken.content || "",
        language: codeToken.info || undefined,
      });
      break;
    }

    case "blockquote_open": {
      // markdown-it 使用 blockquote_open ... blockquote_close 结构
      let content = "";
      let i = startTokenIndex + 1;

      // 收集 blockquote 内的所有内容
      while (i < tokens.length) {
        const currentToken = tokens[i];
        if (!currentToken) break;
        if (currentToken.type === "blockquote_close") break;

        if (currentToken.type === "inline") {
          content += extractTextFromInlineTokens(currentToken) + "\n";
        } else if (currentToken.type === "paragraph_open") {
          // 跳过 paragraph_open，处理 inline
          const nextToken = i + 1 < tokens.length ? tokens[i + 1] : undefined;
          if (nextToken && nextToken.type === "inline") {
            content += extractTextFromInlineTokens(nextToken) + "\n";
            i += 2; // 跳过 paragraph_open 和 inline
            continue;
          }
        }
        i++;
      }

      consumed = i - startTokenIndex + 1; // 包括 blockquote_close
      content = content.trim();

      if (content) {
        nodes.push({
          type: "blockquote",
          index: currentIndex++,
          content,
        });
      }
      break;
    }

    case "bullet_list_open":
    case "ordered_list_open": {
      // markdown-it 使用 list_open, list_item_open, inline, list_item_close, list_close 结构
      const isOrdered = token.type === "ordered_list_open";
      const items: MarkdownNode[] = [];
      let i = startTokenIndex + 1;

      // 收集列表项
      while (i < tokens.length) {
        const currentToken = tokens[i];
        if (!currentToken) break;
        const closeType = isOrdered
          ? "ordered_list_close"
          : "bullet_list_close";
        if (currentToken.type === closeType) break;

        if (currentToken.type === "list_item_open") {
          let itemContent = "";
          i++; // 跳过 list_item_open

          // 收集 list_item 内的内容
          while (i < tokens.length) {
            const itemToken = tokens[i];
            if (!itemToken) break;
            if (itemToken.type === "list_item_close") break;

            if (itemToken.type === "inline") {
              itemContent += extractTextFromInlineTokens(itemToken);
            } else if (itemToken.type === "paragraph_open") {
              // 处理段落
              const nextToken =
                i + 1 < tokens.length ? tokens[i + 1] : undefined;
              if (nextToken && nextToken.type === "inline") {
                itemContent += extractTextFromInlineTokens(nextToken);
                i += 2;
                continue;
              }
            }
            i++;
          }

          if (itemContent.trim()) {
            items.push({
              type: "list_item",
              index: currentIndex++,
              content: itemContent.trim(),
            });
          }
        }
        i++;
      }

      consumed = i - startTokenIndex + 1; // 包括 list_close

      if (items.length > 0) {
        nodes.push({
          type: "list",
          index: currentIndex++,
          ordered: isOrdered,
          items: items as any,
        });
      }
      break;
    }

    case "table_open": {
      // markdown-it 使用 table_open, thead_open, tr_open, th_open, inline, th_close, ... 结构
      const headers: string[] = [];
      const rows: string[][] = [];
      let i = startTokenIndex + 1;
      let inHeader = false;
      let currentRow: string[] = [];

      while (i < tokens.length) {
        const currentToken = tokens[i];
        if (!currentToken) break;
        if (currentToken.type === "table_close") break;

        if (currentToken.type === "thead_open") {
          inHeader = true;
        } else if (currentToken.type === "thead_close") {
          inHeader = false;
        } else if (currentToken.type === "tbody_open") {
          // 跳过
        } else if (currentToken.type === "tr_open") {
          currentRow = [];
        } else if (currentToken.type === "tr_close") {
          if (inHeader) {
            headers.push(...currentRow);
          } else {
            rows.push([...currentRow]);
          }
          currentRow = [];
        } else if (
          currentToken.type === "th_open" ||
          currentToken.type === "td_open"
        ) {
          // 查找对应的 inline token
          const nextToken = i + 1 < tokens.length ? tokens[i + 1] : undefined;
          if (nextToken && nextToken.type === "inline") {
            const cellContent = extractTextFromInlineTokens(nextToken);
            currentRow.push(cellContent);
            i += 2; // 跳过 th_open/td_open 和 inline
            continue;
          }
        }
        i++;
      }

      consumed = i - startTokenIndex + 1; // 包括 table_close

      if (headers.length > 0 || rows.length > 0) {
        nodes.push({
          type: "table",
          index: currentIndex++,
          headers,
          rows,
        });
      }
      break;
    }

    case "hr": {
      nodes.push({
        type: "hr",
        index: currentIndex++,
      });
      break;
    }

    case "html_block":
    case "html_inline": {
      // HTML 内容作为文本处理
      if (token.content && token.content.trim()) {
        nodes.push({
          type: "text",
          index: currentIndex++,
          content: token.content,
        });
      }
      break;
    }

    case "image": {
      // markdown-it 的 image token 在 inline tokens 中
      const src = token.attrGet("src") || "";
      const alt = extractTextFromInlineTokens(token) || "";
      const titleAttr = token.attrGet("title");
      const title = titleAttr ? titleAttr : undefined;

      nodes.push({
        type: "image",
        index: currentIndex++,
        src,
        alt,
        title,
      });
      break;
    }

    case "inline": {
      // 处理独立的 inline token（可能包含图片）
      const inlineContent = extractTextFromInlineTokens(token);

      // 检查是否包含图片
      const imageTokens = (token.children?.filter(
        (t: Token) => t && t.type === "image"
      ) || []) as Token[];
      if (imageTokens.length > 0) {
        // 处理图片
        for (const imgToken of imageTokens) {
          if (!imgToken) continue;
          const src = imgToken.attrGet("src") || "";
          const alt = extractTextFromInlineTokens(imgToken) || "";
          const titleAttr = imgToken.attrGet("title");
          const title = titleAttr ? titleAttr : undefined;

          nodes.push({
            type: "image",
            index: currentIndex++,
            src,
            alt,
            title,
          });
        }
      } else if (inlineContent.trim()) {
        // 检查是否包含 LaTeX 公式
        const latexNodes = extractLatexNodes(inlineContent, currentIndex);
        if (latexNodes.length > 0) {
          nodes.push(...latexNodes);
          currentIndex += latexNodes.length;
        } else {
          nodes.push({
            type: "text",
            index: currentIndex++,
            content: inlineContent,
          });
        }
      }
      break;
    }

    default: {
      // 其他类型（如 space, softbreak 等）忽略
      if (
        token &&
        token.type === "text" &&
        token.content &&
        token.content.trim()
      ) {
        nodes.push({
          type: "text",
          index: currentIndex++,
          content: token.content,
        });
      }
    }
  }

  return { convertedNodes: nodes, consumed };
}

/**
 * 从 markdown-it inline token 中提取文本内容
 */
function extractTextFromInlineTokens(inlineToken: Token): string {
  if (!inlineToken.children || inlineToken.children.length === 0) {
    return inlineToken.content || "";
  }

  return inlineToken.children
    .map((token: Token) => {
      switch (token.type) {
        case "text":
          return token.content || "";
        case "strong_open":
        case "strong_close":
        case "em_open":
        case "em_close":
        case "code_open":
        case "code_close":
        case "link_open":
        case "link_close":
        case "image":
          // 图片返回 alt 文本
          return extractTextFromInlineTokens(token) || "";
        case "softbreak":
          return "\n";
        case "hardbreak":
          return "\n";
        case "html_inline":
          return token.content || "";
        default:
          // 递归处理嵌套的 inline tokens
          if (token.children && token.children.length > 0) {
            return extractTextFromInlineTokens(token);
          }
          return token.content || "";
      }
    })
    .join("");
}

/**
 * 从文本中提取 LaTeX 公式节点
 */
function extractLatexNodes(
  content: string,
  startIndex: number
): MarkdownNode[] {
  const nodes: MarkdownNode[] = [];
  let currentIndex = startIndex;
  let lastIndex = 0;

  // 处理块级公式 $$...$$
  const blockFormulaRegex = /\$\$([\s\S]*?)\$\$/g;
  let match: RegExpExecArray | null;

  // 先处理块级公式
  const blockMatches: Array<{ start: number; end: number; formula: string }> =
    [];
  while ((match = blockFormulaRegex.exec(content)) !== null) {
    blockMatches.push({
      start: match.index,
      end: match.index + match[0].length,
      formula: match[1] || "",
    });
  }

  // 处理行内公式 $...$（排除块级公式中的 $）
  const inlineMatches: Array<{ start: number; end: number; formula: string }> =
    [];
  const inlineFormulaRegex = /\$([^$\n]+?)\$/g;
  let inlineMatch: RegExpExecArray | null;
  while ((inlineMatch = inlineFormulaRegex.exec(content)) !== null) {
    // 检查是否在块级公式内
    const isInBlock = blockMatches.some(
      (block) =>
        inlineMatch!.index >= block.start && inlineMatch!.index < block.end
    );
    if (!isInBlock) {
      inlineMatches.push({
        start: inlineMatch.index,
        end: inlineMatch.index + inlineMatch[0].length,
        formula: inlineMatch[1] || "",
      });
    }
  }

  // 合并所有匹配项并按位置排序
  const allMatches = [
    ...blockMatches.map((m) => ({ ...m, isBlock: true })),
    ...inlineMatches.map((m) => ({ ...m, isBlock: false })),
  ].sort((a, b) => a.start - b.start);

  // 按顺序处理
  for (const match of allMatches) {
    // 添加匹配前的文本
    if (match.start > lastIndex) {
      const textBefore = content.substring(lastIndex, match.start);
      if (textBefore.trim()) {
        nodes.push({
          type: "text",
          index: currentIndex++,
          content: textBefore,
        });
      }
    }

    // 添加公式节点
    if (match.isBlock) {
      nodes.push({
        type: "latex_block",
        index: currentIndex++,
        formula: match.formula,
      });
    } else {
      nodes.push({
        type: "latex_inline",
        index: currentIndex++,
        formula: match.formula,
      });
    }

    lastIndex = match.end;
  }

  // 添加剩余的文本
  if (lastIndex < content.length) {
    const textAfter = content.substring(lastIndex);
    if (textAfter.trim()) {
      nodes.push({
        type: "text",
        index: currentIndex++,
        content: textAfter,
      });
    }
  }

  // 如果没有匹配到公式，返回空数组，让调用者处理为普通段落
  return nodes.length > 0 ? nodes : [];
}

/**
 * 增量解析：解析新增内容并返回新增节点
 */
export function parseIncrementalMarkdown(
  oldContent: string,
  newContent: string,
  oldNodes: MarkdownNode[]
): MarkdownNode[] {
  // #region agent log
  fetch("http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      location: "markdownParser.ts:312",
      message: "parseIncrementalMarkdown entry",
      data: {
        oldContentLength: oldContent.length,
        newContentLength: newContent.length,
        oldNodesCount: oldNodes.length,
        lastNodeType:
          oldNodes.length > 0 ? oldNodes[oldNodes.length - 1]?.type : "none",
      },
      timestamp: Date.now(),
      sessionId: "debug-session",
      runId: "run1",
      hypothesisId: "A",
    }),
  }).catch(() => {});
  // #endregion

  // 如果新内容比旧内容短，说明是重置
  if (newContent.length < oldContent.length || !oldContent) {
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: "markdownParser.ts:318",
        message: "reset path taken",
        data: {},
        timestamp: Date.now(),
        sessionId: "debug-session",
        runId: "run1",
        hypothesisId: "A",
      }),
    }).catch(() => {});
    // #endregion
    return parseMarkdownToNodes(newContent);
  }

  // 如果新内容只是旧内容的扩展
  if (newContent.startsWith(oldContent)) {
    const newPart = newContent.substring(oldContent.length);
    // #region agent log
    const lastNodeForLog =
      oldNodes.length > 0 ? oldNodes[oldNodes.length - 1] : null;
    fetch("http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: "markdownParser.ts:325",
        message: "newPart extracted",
        data: {
          newPart: newPart,
          newPartLength: newPart.length,
          newPartTrimmed: newPart.trim(),
          lastNodeType: lastNodeForLog?.type || "none",
          lastNodeContent:
            lastNodeForLog && lastNodeForLog.type === "paragraph"
              ? (lastNodeForLog as any).content
              : "N/A",
        },
        timestamp: Date.now(),
        sessionId: "debug-session",
        runId: "run1",
        hypothesisId: "B",
      }),
    }).catch(() => {});
    // #endregion
    if (!newPart.trim()) {
      // #region agent log
      fetch(
        "http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            location: "markdownParser.ts:327",
            message: "newPart is empty after trim",
            data: {},
            timestamp: Date.now(),
            sessionId: "debug-session",
            runId: "run1",
            hypothesisId: "E",
          }),
        }
      ).catch(() => {});
      // #endregion
      return oldNodes;
    }

    // 根据Markdown语法结构判断是否应该合并
    // 关键：检查新增部分是否包含段落分隔符（两个连续换行符或换行符+空行）
    const lastNode = oldNodes.length > 0 ? oldNodes[oldNodes.length - 1] : null;
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: "markdownParser.ts:343",
        message: "checking last node for merge",
        data: {
          hasLastNode: !!lastNode,
          lastNodeType: lastNode?.type,
          newPart: newPart.substring(0, 50).replace(/\n/g, "\\n"),
        },
        timestamp: Date.now(),
        sessionId: "debug-session",
        runId: "run3",
        hypothesisId: "D",
      }),
    }).catch(() => {});
    // #endregion

    if (lastNode && lastNode.type === "paragraph") {
      // 检查新增部分是否包含段落分隔符（Markdown中段落之间需要空行分隔）
      // 段落分隔符：两个连续的换行符，或换行符后跟空白字符再换行
      const hasParagraphSeparator =
        /\n\s*\n/.test(newPart) || /^\n/.test(newPart);

      // 检查新增部分是否以块级元素开始（标题、代码块、列表等）
      const newPartTrimmed = newPart.trim();
      const newPartStartsWithBlock =
        /^(#{1,6}\s|```|```\w+|!\[|>|\*|\+|\-|\d+\.|\$\$)/.test(newPartTrimmed);

      // #region agent log
      fetch(
        "http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            location: "markdownParser.ts:352",
            message: "markdown syntax check",
            data: {
              hasParagraphSeparator: hasParagraphSeparator,
              newPartStartsWithBlock: newPartStartsWithBlock,
              newPartTrimmed: newPartTrimmed.substring(0, 30),
            },
            timestamp: Date.now(),
            sessionId: "debug-session",
            runId: "run3",
            hypothesisId: "D",
          }),
        }
      ).catch(() => {});
      // #endregion

      // 如果没有段落分隔符且不是块级元素，应该合并到最后一个段落
      if (!hasParagraphSeparator && !newPartStartsWithBlock) {
        // 解析完整的新内容，获取合并后的段落内容
        const fullParsed = parseMarkdownToNodes(newContent);

        // 找到最后一个段落节点在新解析结果中的位置
        let lastParaIndex = -1;
        for (let i = fullParsed.length - 1; i >= 0; i--) {
          const node = fullParsed[i];
          if (node && node.type === "paragraph") {
            lastParaIndex = i;
            break;
          }
        }

        // #region agent log
        const lastParaNode =
          lastParaIndex >= 0 ? fullParsed[lastParaIndex] : null;
        const oldParaContent =
          lastNode && lastNode.type === "paragraph"
            ? (lastNode as any).content
            : "";
        fetch(
          "http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              location: "markdownParser.ts:367",
              message: "full parsed result",
              data: {
                fullParsedCount: fullParsed.length,
                lastParaIndex: lastParaIndex,
                lastParaContent:
                  lastParaNode && lastParaNode.type === "paragraph"
                    ? (lastParaNode as any).content.substring(0, 50)
                    : "N/A",
                oldLastParaContent: oldParaContent.substring(0, 50),
              },
              timestamp: Date.now(),
              sessionId: "debug-session",
              runId: "run3",
              hypothesisId: "D",
            }),
          }
        ).catch(() => {});
        // #endregion

        if (lastParaIndex >= 0 && lastNode) {
          const lastParaNode = fullParsed[lastParaIndex] as any;
          const oldParaContent = (lastNode as any).content || "";

          // 检查新内容的最后一个段落是否是旧内容的最后一个段落的扩展
          const shouldMerge =
            lastParaNode.content.startsWith(oldParaContent) ||
            (oldParaContent.length > 0 &&
              lastParaNode.content.length > oldParaContent.length &&
              lastParaNode.content.substring(0, oldParaContent.length) ===
                oldParaContent);

          // #region agent log
          fetch(
            "http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                location: "markdownParser.ts:378",
                message: "merge decision",
                data: {
                  shouldMerge: shouldMerge,
                  oldParaLength: oldParaContent.length,
                  newParaLength: lastParaNode.content.length,
                },
                timestamp: Date.now(),
                sessionId: "debug-session",
                runId: "run3",
                hypothesisId: "D",
              }),
            }
          ).catch(() => {});
          // #endregion

          if (shouldMerge) {
            // 合并到最后一个段落：更新旧节点数组中的最后一个段落节点
            const updatedNodes = [...oldNodes];
            updatedNodes[updatedNodes.length - 1] = {
              ...lastNode,
              content: lastParaNode.content,
            } as any;

            // 添加新解析结果中最后一个段落节点之后的所有节点
            const nodesAfterLastPara = fullParsed.slice(lastParaIndex + 1);
            const startIndex =
              oldNodes.length > 0
                ? Math.max(...oldNodes.map((n) => n.index)) + 1
                : 0;

            nodesAfterLastPara.forEach((node, i) => {
              node.index = startIndex + i;
            });

            // #region agent log
            fetch(
              "http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  location: "markdownParser.ts:397",
                  message: "merged into last paragraph",
                  data: {
                    merged: true,
                    newNodesAfterPara: nodesAfterLastPara.length,
                    updatedParaContent: lastParaNode.content.substring(0, 50),
                  },
                  timestamp: Date.now(),
                  sessionId: "debug-session",
                  runId: "run3",
                  hypothesisId: "D",
                }),
              }
            ).catch(() => {});
            // #endregion

            return [...updatedNodes, ...nodesAfterLastPara];
          }
        }
      }
    }

    // 解析新增部分
    const newNodes = parseMarkdownToNodes(newPart);
    // #region agent log
    const firstNewNode = newNodes.length > 0 ? newNodes[0] : null;
    fetch("http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: "markdownParser.ts:380",
        message: "newNodes parsed",
        data: {
          newNodesCount: newNodes.length,
          newNodesTypes: newNodes.map((n) => n.type),
          firstNewNodeType: firstNewNode?.type || "none",
          firstNewNodeContent:
            firstNewNode && firstNewNode.type === "paragraph"
              ? (firstNewNode as any).content
              : "N/A",
        },
        timestamp: Date.now(),
        sessionId: "debug-session",
        runId: "post-fix",
        hypothesisId: "A",
      }),
    }).catch(() => {});
    // #endregion
    // 为新增节点分配索引（从旧节点的末尾开始）
    const startIndex =
      oldNodes.length > 0 ? Math.max(...oldNodes.map((n) => n.index)) + 1 : 0;

    newNodes.forEach((node, i) => {
      node.index = startIndex + i;
    });

    const result = [...oldNodes, ...newNodes];
    // #region agent log
    const lastResultNode = result.length > 0 ? result[result.length - 1] : null;
    const secondLastResultNode =
      result.length > 1 ? result[result.length - 2] : null;
    fetch("http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: "markdownParser.ts:395",
        message: "result nodes before return",
        data: {
          resultCount: result.length,
          lastNodeType: lastResultNode?.type || "none",
          lastNodeContent:
            lastResultNode && lastResultNode.type === "paragraph"
              ? (lastResultNode as any).content
              : "N/A",
          secondLastNodeType: secondLastResultNode?.type || "none",
        },
        timestamp: Date.now(),
        sessionId: "debug-session",
        runId: "post-fix",
        hypothesisId: "D",
      }),
    }).catch(() => {});
    // #endregion
    return result;
  }

  // 如果内容发生了其他变化，重新解析整个内容
  // #region agent log
  fetch("http://127.0.0.1:7242/ingest/26d67d19-a3da-4a15-94c3-e375bc94d262", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      location: "markdownParser.ts:344",
      message: "full reparse path taken",
      data: {},
      timestamp: Date.now(),
      sessionId: "debug-session",
      runId: "run1",
      hypothesisId: "C",
    }),
  }).catch(() => {});
  // #endregion
  return parseMarkdownToNodes(newContent);
}
