// Blog index page: renders the shared posts list (posts.js).
(() => {
  const list = document.querySelector("[data-fm-blog-list]");
  if (!list) return;
  const posts = Array.isArray(window.FmPosts) ? window.FmPosts : [];
  const el = window.FmEl;
  if (posts.length === 0) {
    list.append(el("p", "fm-body-lg", "Nothing here yet — the first post is coming soon."));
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
  list.append(frag);
})();
