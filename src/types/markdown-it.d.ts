declare module 'markdown-it' {
  export interface Token {
    type: string
    tag: string
    attrs: Array<[string, string]> | null
    children: Token[] | null
    content: string
    markup: string
    info: string
    meta: any
    block: boolean
    hidden: boolean
    map: [number, number] | null
    level: number
    attrGet(name: string): string | null
    attrSet(name: string, value: string): void
    attrJoin(name: string, value: string): void
    attrPush(attrData: [string, string]): void
  }

  export interface MarkdownItOptions {
    html?: boolean
    xhtmlOut?: boolean
    breaks?: boolean
    langPrefix?: string
    linkify?: boolean
    typographer?: boolean
    quotes?: string
    highlight?: (str: string, lang: string) => string
  }

  export default class MarkdownIt {
    constructor(options?: MarkdownItOptions)
    parse(src: string, env?: any): Token[]
    render(src: string, env?: any): string
    renderInline(src: string, env?: any): string
  }
}

