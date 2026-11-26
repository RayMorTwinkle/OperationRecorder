// 旧版 Chrome Storage 将响应式数组写成连续数字键对象。仅恢复脚本模型中的数组字段。
function restoreArray(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  const keys = Object.keys(value)
  return keys.every((key, index) => key === String(index)) ? Object.values(value) : value
}

function restoreActions(value) {
  const actions = restoreArray(value)
  if (!Array.isArray(actions)) return actions
  for (const action of actions) {
    if (!action || typeof action !== 'object') continue
    if ('children' in action) action.children = restoreActions(action.children)
    if (action.type === 'keypress' && action.params && 'modifiers' in Object(action.params)) {
      action.params.modifiers = restoreArray(action.params.modifiers)
    }
  }
  return actions
}

// chrome.storage.get 返回独立副本，在读取边界修复；读取本身不会写入磁盘。
export function restoreScripts(scripts = {}) {
  for (const script of Object.values(scripts)) {
    if (!script || typeof script !== 'object') continue
    if ('actions' in script) script.actions = restoreActions(script.actions)
    if ('variables' in script) script.variables = restoreArray(script.variables)
  }
  return scripts
}
