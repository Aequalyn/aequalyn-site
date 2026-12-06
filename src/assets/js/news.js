// news.js -- filter the news list as you type. Tags are pages of their own (/news/tag/<tag>/),
// so the tag chips stay plain links; on a tag page the search looks only through that tag's
// posts. ?q= keeps the words in the address, so a search can be shared.
(() => {
  const form = document.querySelector(".news-tools");
  const list = document.querySelector(".news");
  if (!form || !list) return;
  const input = form.querySelector("input[name=q]");
  const none = document.querySelector(".news-none");
  const posts = [...list.querySelectorAll("article[data-tags]")];
  input.value = new URLSearchParams(location.search).get("q") || "";

  const apply = typed => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const p of posts) {
      const ok = words.every(w => p.dataset.text.includes(w));
      p.hidden = !ok;
      // a card the search brings back is shown at once: the scroll-in animation only reveals
      // cards it sees scroll into view, so one un-hidden in place would stay invisible
      if (ok) { shown++; if (words.length || typed) p.classList.add("in"); }
    }
    if (none) none.hidden = shown > 0;
    if (typed) {
      const q = input.value.trim();
      history.replaceState(null, "", location.pathname + (q ? "?q=" + encodeURIComponent(q) : ""));
    }
  };
  input.addEventListener("input", () => apply(true));
  form.addEventListener("submit", ev => { ev.preventDefault(); apply(true); });
  apply(false);
})();
