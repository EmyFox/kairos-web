export function expandCollapsiblesTo(element, root) {
  if (!element) return 0
  let opened = 0
  let node = element.parentElement
  while (node) {
    if (node.tagName === 'DETAILS' && !node.open) {
      node.open = true
      opened += 1
    }
    if (root && node === root) break
    node = node.parentElement
  }
  return opened
}

export function nextFrames(count = 2) {
  return new Promise((resolve) => {
    const step = (remaining) => (remaining <= 0 ? resolve() : window.requestAnimationFrame(() => step(remaining - 1)))
    step(count)
  })
}

export function flashHighlight(element) {
  element.classList.remove('annotation-highlight')
  void element.offsetWidth
  element.classList.add('annotation-highlight')
  window.setTimeout(() => element.classList.remove('annotation-highlight'), 2200)
}
