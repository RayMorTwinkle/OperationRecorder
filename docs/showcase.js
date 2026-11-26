const strategies = {
  shared: '.action',
  text: 'button:contains("生成")',
  typed: 'button:nth-of-type(2)',
  attr: '[data-action="generate"]',
}
const fixture = document.querySelector('#fixture')
const target = fixture.querySelector('[data-action="generate"]')
const inserted = document.createElement('button')
inserted.className = 'action'
inserted.disabled = true
inserted.textContent = '校对'

function inspect() {
  if (document.querySelector('#insert').checked) {
    target.before(inserted)
  } else {
    inserted.remove()
  }
  const strategy = document.querySelector('input[name="strategy"]:checked').value
  const expression = strategies[strategy]
  document.querySelector('#expression').textContent = expression
  fixture.querySelectorAll('.hit').forEach((button) => button.classList.remove('hit'))

  let result
  try {
    const matches = [...fixture.querySelectorAll(expression)]
    matches.forEach((button) => button.classList.add('hit'))
    if (matches.length === 1 && matches[0] === target) {
      result = '命中目标 · 只匹配「生成」。'
    } else if (matches.length === 1) {
      result = '目标错位 · 匹配到了「' + matches[0].textContent + '」。'
    } else {
      result = '目标不唯一 · 匹配 ' + matches.length + ' 个按钮。'
    }
  } catch (error) {
    if (error.name !== 'SyntaxError') throw error
    result = '语法错误 · 浏览器的 CSS 查询不支持 :contains()。'
  }
  document.querySelector('#readout').textContent = result
}
document.querySelector('.controls').addEventListener('change', inspect)
inspect()
