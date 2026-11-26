/**
 * 选择器生成器
 * 为页面元素生成稳定、可靠的 CSS 选择器
 */

// CSS-in-JS 生成的类名前缀（不稳定，应避免使用）
const UNSTABLE_CLASS_PREFIXES = [
  /^css-/,
  /^styled-/,
  /^sc-/,
  /^emotion-/,
  /^jss/,
  /^Mui/,
  /^ant-/,
  /^el-/,
  /^van-/,
  /^weui-/,
  /^t-/,
  /^arco-/,
]

// 稳定的属性列表
const STABLE_ATTRIBUTES = [
  'data-testid',
  'data-test',
  'data-id',
  'id',
  'name',
  'role',
  'aria-label',
  'aria-labelledby',
  'aria-describedby',
  'type',
  'placeholder',
  'title',
  'alt',
  'href',
  'src',
]

/**
 * 检查类名是否稳定
 * @param {string} className - 类名
 * @returns {boolean}
 */
function isStableClassName(className) {
  if (!className) return false
  return !UNSTABLE_CLASS_PREFIXES.some((prefix) => prefix.test(className))
}

// 只接受在当前文档中唯一且确实指向原元素的候选。
function matchesTarget(selector, element) {
  const matches = element.ownerDocument.querySelectorAll(selector)
  return matches.length === 1 && matches[0] === element
}

function getStableSelector(element) {
  const tag = window.CSS.escape(element.localName)
  for (const attr of STABLE_ATTRIBUTES) {
    const value = element.getAttribute(attr)
    const isIdentifier = attr === 'id' || attr === 'name' || attr.startsWith('data-')
    if (!value || (!isIdentifier && value.length >= 50)) continue

    const candidate = `[${attr}="${window.CSS.escape(value)}"]`
    if (matchesTarget(candidate, element)) return candidate
    if (matchesTarget(tag + candidate, element)) return tag + candidate
  }

  const classes = Array.from(element.classList).filter(isStableClassName).slice(0, 3)
  if (classes.length) {
    const candidate = classes.map((name) => `.${window.CSS.escape(name)}`).join('')
    if (matchesTarget(candidate, element)) return candidate
    if (matchesTarget(tag + candidate, element)) return tag + candidate
  }
  return null
}

/**
 * 从目标向上寻找唯一属性锚点；没有锚点时保留直至文档根的结构路径。
 * 同类兄弟的序号使用 nth-of-type，与浏览器的匹配语义一致。
 */
export function generateSelector(element) {
  if (!element || element === element.ownerDocument.body) return 'body'

  const path = []
  for (let current = element; current; current = current.parentElement) {
    const anchor = getStableSelector(current)
    if (anchor) {
      path.unshift(anchor)
      break
    }
    let segment = window.CSS.escape(current.localName)
    if (current.parentElement) {
      const siblings = Array.from(current.parentElement.children).filter(
        (sibling) =>
          sibling.localName === current.localName && sibling.namespaceURI === current.namespaceURI,
      )
      if (siblings.length > 1) segment += `:nth-of-type(${siblings.indexOf(current) + 1})`
    }
    path.unshift(segment)
  }
  return path.join(' > ')
}

/**
 * 验证选择器是否有效且唯一
 * @param {string} selector - CSS 选择器
 * @returns {{ valid: boolean, unique: boolean, count: number }}
 */
export function validateSelector(selector) {
  try {
    const elements = document.querySelectorAll(selector)
    return {
      valid: true,
      unique: elements.length === 1,
      count: elements.length,
    }
  } catch (e) {
    return {
      valid: false,
      unique: false,
      count: 0,
      error: e.message,
    }
  }
}

/**
 * 为选择器生成更稳定的版本
 * @param {string} selector - 原始选择器
 * @returns {string|null}
 */
export function optimizeSelector(selector) {
  const validation = validateSelector(selector)

  if (!validation.valid) return null
  if (validation.unique) return selector

  // 如果选择器不唯一，尝试添加更多限定
  const elements = document.querySelectorAll(selector)
  if (elements.length === 0) return null

  return generateSelector(elements[0])
}

/**
 * 获取元素的 XPath
 * @param {Element} element - DOM 元素
 * @returns {string}
 */
export function generateXPath(element) {
  if (!element) return ''
  if (element.id) {
    return `//*[@id="${element.id}"]`
  }

  const parts = []
  let current = element

  while (current && current.nodeType === Node.ELEMENT_NODE) {
    let index = 1
    let sibling = current.previousSibling

    while (sibling) {
      if (sibling.nodeType === Node.ELEMENT_NODE && sibling.nodeName === current.nodeName) {
        index++
      }
      sibling = sibling.previousSibling
    }

    const tagName = current.nodeName.toLowerCase()
    const part = index > 1 ? `${tagName}[${index}]` : tagName
    parts.unshift(part)

    current = current.parentNode
  }

  return '/' + parts.join('/')
}

/**
 * 获取元素的完整信息
 * @param {Element} element - DOM 元素
 * @returns {Object}
 */
export function getElementInfo(element) {
  return {
    tagName: element.tagName.toLowerCase(),
    id: element.id || null,
    className: element.className || null,
    textContent: element.textContent?.trim().slice(0, 100) || null,
    selector: generateSelector(element),
    xpath: generateXPath(element),
    attributes: Array.from(element.attributes).reduce((acc, attr) => {
      acc[attr.name] = attr.value
      return acc
    }, {}),
  }
}

// 默认导出
export default {
  generateSelector,
  validateSelector,
  optimizeSelector,
  generateXPath,
  getElementInfo,
}
