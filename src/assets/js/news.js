// news.js -- filter the news list as you type or pick a tag; ?q= and ?tag= keep the choice in
// the address, so the footer's search box and a shared link open the same list.
(() => {
  const form = document.querySelector(".news-tools");
  const list = document.querySelector(".news");
  if (!form || !list) return;
  const input = form.querySelector("input[name=q]");
  const none = document.querySelector(".news-none");
  const chips = [...form.querySelectorAll(".chip.tag")];
  const posts = [...list.querySelectorAll("article[data-tags]")];
  const params = new URLSearchParams(location.search);
  const onTagPage = location.pathname.startsWith("/news/tag/");
  let tag = params.get("tag") || "";
  if (onTagPage) tag = (chips.find(c => c.hasAttribute("aria-current")) || {}).dataset?.tag || "";
  input.value = params.get("q") || "";

  const apply = push => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const p of posts) {
      const ok = (!tag || p.dataset.tags.split(" ").includes(tag)) && words.every(w => p.dataset.text.includes(w));
      p.hidden = !ok;
      if (ok) shown++;
    }
    if (none) none.hidden = shown > 0;
    chips.forEach(c => c.toggleAttribute("aria-current", c.dataset.tag === tag));
    if (push && !onTagPage) {
      const q = new URLSearchParams();
      if (input.value.trim()) q.set("q", input.value.trim());
      if (tag) q.set("tag", tag);
      history.replaceState(null, "", "/news/" + (q.toString() ? "?" + q : ""));
    }
  };
  chips.forEach(c => c.addEventListener("click", ev => {
    if (onTagPage) return;            // on a tag page the chips stay plain links
    ev.preventDefault();
    tag = c.dataset.tag === tag ? "" : c.dataset.tag;
    apply(true);
  }));
  input.addEventListener("input", () => apply(true));
  form.addEventListener("submit", ev => { ev.preventDefault(); apply(true); });
  apply(false);
})();
