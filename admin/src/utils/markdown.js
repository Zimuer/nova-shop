/**
 * 轻量 Markdown → HTML 渲染（零依赖，前台/管理端共用同一份）。
 * 先整体转义 HTML，再逐条解析 Markdown，避免 XSS；链接与图片仅允许 http(s)、相对路径与 data:image。
 */
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c])

function safeUrl(raw) {
  const u = String(raw || '').trim()
  if (/^(https?:\/\/|\/|\.\/|data:image\/(png|jpeg|gif|webp);base64,)/i.test(u)) return escapeHtml(u)
  return '#'
}

export function renderMarkdown(src = '') {
  const blocks = []
  let text = escapeHtml(src == null ? '' : src)

  // 代码块（先抽出来占位，避免内部内容被其它规则处理）
  text = text.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_m, _lang, code) => {
    blocks.push(`<pre class="md-code"><code>${code.replace(/^\n/, '').replace(/\n$/, '')}</code></pre>`)
    return `\u0000MD_B${blocks.length - 1}\u0000`
  })

  // 图片
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g,
    (_m, alt, url) => `<img class="md-img" src="${safeUrl(url)}" alt="${alt}" loading="lazy" />`)
  // 链接
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g,
    (_m, label, url) => `<a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`)

  // 标题
  text = text.replace(/^######\s+(.+)$/gm, '<h6>$1</h6>')
    .replace(/^#####\s+(.+)$/gm, '<h5>$1</h5>')
    .replace(/^####\s+(.+)$/gm, '<h4>$1</h4>')
    .replace(/^###\s+(.+)$/gm, '<h3>$1</h3>')
    .replace(/^##\s+(.+)$/gm, '<h2>$1</h2>')
    .replace(/^#\s+(.+)$/gm, '<h1>$1</h1>')

  // 分隔线
  text = text.replace(/^(?:---|\*\*\*|___)\s*$/gm, '<hr />')
  // 引用
  text = text.replace(/^&gt;\s?(.+)$/gm, '<blockquote>$1</blockquote>')
  // 列表
  text = text.replace(/^\s*[-*+]\s+(.+)$/gm, '<li>$1</li>')
    .replace(/^\s*\d+\.\s+(.+)$/gm, '<li class="md-num">$1</li>')
  text = text.replace(/((?:<li[^>]*>[^\n]*<\/li>\n?)+)/g, '<ul>$1</ul>')

  // 行内样式
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/`([^`]+)`/g, '<code class="md-inline">$1</code>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')

  // 换行（块级标签前后不留多余 <br>）
  text = text.replace(/\n/g, '<br />')
    .replace(/(<\/(?:h[1-6]|blockquote|pre|ul|hr|p)>)<br \/>/g, '$1')
    .replace(/<br \/>(<h[1-6]|<blockquote|<pre|<ul|<hr)/g, '$1')

  blocks.forEach((html, i) => { text = text.replace(`\u0000MD_B${i}\u0000`, html) })
  return text
}
