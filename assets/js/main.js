// mehdy.me — small, dependency-free interactions.

// Theme toggle (initial theme is set inline in <head> to avoid a flash).
document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
  });
});

// Home page filters: All / tag:<name> / lang:<code>.
const filters = document.querySelector("[data-filters]");
const grid = document.querySelector("[data-grid]");
if (filters && grid) {
  filters.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-f]");
    if (!btn) return;
    filters.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("on", b === btn);
      b.setAttribute("aria-pressed", b === btn);
    });
    const [kind, value] = btn.dataset.f.split(":");
    grid.querySelectorAll(".card").forEach((card) => {
      const show =
        kind === "all" ||
        (kind === "lang" && card.dataset.lang === value) ||
        (kind === "tag" && card.dataset.tags.split("|").includes(value));
      card.hidden = !show;
    });
  });
}

// Copy buttons on code blocks.
document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const code = btn.closest(".code").querySelector("pre code, pre");
    try {
      await navigator.clipboard.writeText(code.innerText.replace(/\n$/, ""));
      btn.textContent = btn.dataset.done;
      setTimeout(() => (btn.textContent = btn.dataset.label), 1500);
    } catch {}
  });
});

// "/" focuses search (or jumps to the search page).
addEventListener("keydown", (e) => {
  if (e.key !== "/" || e.metaKey || e.ctrlKey || /input|textarea|select/i.test(e.target.tagName)) return;
  const input = document.querySelector(".search input");
  if (input) { e.preventDefault(); input.focus(); return; }
  const link = document.querySelector('.pill a[href*="search"]');
  if (link) { e.preventDefault(); location.href = link.href; }
});

// Persian digits on the Persian site.
const digits = (s) => (document.documentElement.lang.startsWith("fa") ? String(s).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]) : String(s));

// Table of contents: open beside the text on wide screens, folded on small ones; highlight the current section.
const toc = document.querySelector("[data-toc]");
if (toc) {
  const wide = matchMedia("(min-width: 1240px)");
  const sync = () => (toc.open = wide.matches);
  sync();
  wide.addEventListener("change", sync);
  toc.addEventListener("click", (e) => { if (e.target.closest("a") && !wide.matches) toc.open = false; });
  const links = new Map([...toc.querySelectorAll("a[href^='#']")].map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
  const heads = [...document.querySelectorAll(".prose h2[id], .prose h3[id]")].filter((h) => links.has(h.id));
  const update = () => {
    let current = heads[0];
    for (const h of heads) if (h.getBoundingClientRect().top < 140) current = h;
    links.forEach((a) => a.classList.toggle("on", a === links.get(current?.id)));
  };
  addEventListener("scroll", update, { passive: true });
  update();
}

// Search page: fetch the index once, match every word against title, tags and text.
const search = document.querySelector("[data-search]");
if (search) {
  const input = search.querySelector("input");
  const status = search.querySelector(".search-status");
  const list = search.querySelector(".results");
  let index = null;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const mark = (text, words) => {
    let out = esc(text);
    for (const w of words) out = out.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"), "<mark>$1</mark>");
    return out;
  };
  const run = async () => {
    const q = input.value.trim().toLowerCase();
    const params = new URLSearchParams(location.search);
    q ? params.set("q", q) : params.delete("q");
    history.replaceState(null, "", params.toString() ? `?${params}` : location.pathname);
    if (!q) { list.innerHTML = ""; status.textContent = search.dataset.hint; return; }
    index ??= await fetch(search.dataset.index).then((r) => r.json());
    const words = q.split(/\s+/).filter(Boolean);
    const hits = index
      .map((p) => {
        const title = p.title.toLowerCase(), hay = `${title} ${p.tags.join(" ")} ${p.content}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return null;
        return { p, score: words.reduce((s, w) => s + (title.includes(w) ? 10 : 0) + (p.tags.join(" ").toLowerCase().includes(w) ? 5 : 0), 0) };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);
    status.textContent = hits.length ? digits(hits.length === 1 ? search.dataset.one : search.dataset.other.replace("7", hits.length)) : search.dataset.empty;
    list.innerHTML = hits
      .map(({ p }) => `<li><a href="${p.url}"><h3>${mark(p.title, words)}</h3><p>${p.date} · ${mark(p.summary, words)}</p></a></li>`)
      .join("");
  };
  let t;
  input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(run, 120); });
  const initial = new URLSearchParams(location.search).get("q");
  if (initial) { input.value = initial; run(); }
}
