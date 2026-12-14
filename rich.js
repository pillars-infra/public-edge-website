// Draws Mermaid diagrams and maths on generated Wiki pages. The HTML keeps the
// source text, so readers without JavaScript and crawlers still get it.
const root = document.documentElement;
const base = new URL('./vendor/', import.meta.url);

async function drawMath() {
  const nodes = document.querySelectorAll('.math[data-math]');
  if (!nodes.length) return;
  if (!window.katex) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('katex/katex.min.js', base).href;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }
  for (const node of nodes) {
    const tex = node.dataset.tex || node.textContent;
    node.dataset.tex = tex;
    window.katex.render(tex, node, { displayMode: node.dataset.math === 'display', throwOnError: false, output: 'htmlAndMathml' });
  }
}

let mermaid;
async function drawDiagrams() {
  const nodes = [...document.querySelectorAll('pre.mermaid[data-diagram]')];
  if (!nodes.length) return;
  mermaid = mermaid || (await import(new URL('mermaid/mermaid.esm.min.mjs', base).href)).default;
  const dark = root.dataset.theme === 'dark';
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: dark ? 'dark' : 'default', fontFamily: getComputedStyle(document.body).fontFamily });
  for (const node of nodes) {
    if (!node.dataset.source) node.dataset.source = node.textContent;
    node.removeAttribute('data-processed');
    node.textContent = node.dataset.source;
  }
  await mermaid.run({ nodes, suppressErrors: true });
}

drawMath().catch(error => console.warn('math', error));
drawDiagrams().catch(error => console.warn('mermaid', error));
let theme = root.dataset.theme;
new MutationObserver(() => {
  if (root.dataset.theme === theme) return;
  theme = root.dataset.theme;
  drawDiagrams().catch(error => console.warn('mermaid', error));
}).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
