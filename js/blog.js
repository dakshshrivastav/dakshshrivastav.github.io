// Blog index page: renders the shared posts list (posts.js).
(() => {
  let mountedList = null;
  const mount = () => {
    const list = document.querySelector("[data-fm-blog-list]");
    if (!list) { mountedList = null; return; }
    if (list === mountedList && list.isConnected) return;
    mountedList = list;
    const posts = Array.isArray(window.FmPosts) ? window.FmPosts : [];
    const el = window.FmEl || (window.FmEl = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text != null) node.textContent = text;
      return node;
    });
    if (posts.length === 0) {
      list.replaceChildren(el("p", "fm-body-lg", "Nothing here yet — the first post is coming soon."));
      return;
    }
    const frag = document.createDocumentFragment();
    for (const post of posts) {
      const a = el("a", "fm-blog-post");
      a.href = `blog/${post.slug}.html`;
      a.append(el("span", "fm-blog-post__title", post.title), el("span", "fm-blog-post__date fm-number", post.date));
      if (post.summary) a.append(el("span", "fm-blog-post__summary", post.summary));
      frag.append(a);
    }
    list.replaceChildren(frag);
  };
  mount();
  window.FmBlog = { mount };
})();
