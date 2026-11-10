// 화면 공용 도우미: 요소 만들기.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined) node.append(c);
  return node;
}

export function button(text, onClick, cls = '') {
  return el('button', { class: `btn ${cls}`.trim(), type: 'button', onClick }, text);
}

export function screen(root, ...children) {
  const section = el('section', { class: 'screen' }, ...children);
  root.append(section);
  return section;
}
