import { renderMarkdown } from '../utils/markdown.js'

/** 前台安全渲染 Markdown（公告正文等），零依赖、防 XSS。 */
export default function Markdown({ source = '', className = '' }) {
  return <div className={`markdown-body ${className}`} dangerouslySetInnerHTML={{ __html: renderMarkdown(source) }} />
}
