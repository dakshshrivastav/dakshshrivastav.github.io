// Tiny shared DOM builder used by the page scripts (no modules, no build step).
// Loaded before blog.js / resume.js / dashboard.js on the pages that use them.
window.FmEl = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};