/*
 * Strava route cleaner: tick saved routes on strava.com/athlete/routes and delete them
 * in one go. Runs as a bookmarklet in the rider's own signed-in browser and sends the
 * same request the site's own Delete button sends: DELETE /routes/<id>.
 *
 * Use block comments only: the whole file becomes one javascript: address.
 * Route ids are 19 digits, too long for a JavaScript number, so they stay strings.
 */
(() => {
  if (window.__routeCleaner) {
    window.__routeCleaner.scan();
    return;
  }
  if (location.hostname !== "www.strava.com") {
    alert("Open https://www.strava.com/athlete/routes first, then click this again.");
    return;
  }

  const PAUSE_MS = 700; /* between deletes, to stay gentle on Strava */
  const routes = new Map(); /* id -> { box, link, name } */
  let busy = false;

  /* ---- finding the routes on the page ---- */

  const idOf = (a) => {
    const m = /\/routes\/(\d+)(?:[/?#]|$)/.exec(a.getAttribute("href") || "");
    return m ? m[1] : null;
  };

  function scan() {
    const byId = new Map(); /* id -> { link, name } */
    const area = (a) => {
      const r = a.getBoundingClientRect();
      return r.width * r.height;
    };
    for (const a of document.querySelectorAll('a[href*="/routes/"]')) {
      if (panel.contains(a)) continue;
      const id = idOf(a);
      if (!id || routes.has(id)) continue;
      /* A route can be linked more than once (picture, name): the box goes on the
         biggest link, which is the card or its map, and the name comes from any of them. */
      const had = byId.get(id) || { link: a, name: "" };
      if (area(a) > area(had.link)) had.link = a;
      if (!had.name) had.name = a.textContent.trim().replace(/\s+/g, " ").slice(0, 80);
      byId.set(id, had);
    }
    for (const [id, { link, name }] of byId) {
      const box = document.createElement("input");
      box.type = "checkbox";
      box.title = "Tick to delete this route";
      /* Sits on the card's top left corner, inside the link, so the page's own
         layout (a grid of cards) is left alone. */
      box.style.cssText =
        "position:absolute;top:10px;left:10px;z-index:5;width:26px;height:26px;margin:0;" +
        "cursor:pointer;accent-color:#fc5200;box-shadow:0 0 0 3px #fff,0 1px 6px rgba(0,0,0,.5);" +
        "border-radius:3px";
      box.addEventListener("click", (e) => e.stopPropagation());
      box.addEventListener("change", update);
      if (getComputedStyle(link).position === "static") link.style.position = "relative";
      if (getComputedStyle(link).display === "inline") link.style.display = "inline-block";
      link.append(box);
      routes.set(id, { box, link, name: name || "route " + id });
    }
    update();
  }

  /* ---- the panel ---- */

  const panel = document.createElement("div");
  panel.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#fff;color:#222;" +
    "border:1px solid #ccc;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);" +
    "padding:12px;font:14px/1.4 system-ui,sans-serif;width:260px";

  const el = (tag, text, css) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (css) n.style.cssText = css;
    return n;
  };
  const BTN =
    "font:inherit;padding:4px 10px;border:1px solid #bbb;border-radius:4px;background:#f5f5f5;" +
    "color:#222;cursor:pointer;margin:0 6px 6px 0";

  const count = el("div", "", "font-weight:600;margin-bottom:8px");
  const all = el("button", "Tick all", BTN);
  const none = el("button", "Untick all", BTN);
  const go = el("button", "Delete ticked", BTN + ";background:#fc5200;border-color:#fc5200;color:#fff");
  const close = el("button", "Close", BTN);
  const status = el("div", "", "margin-top:4px;font-size:13px;white-space:pre-wrap;max-height:140px;overflow:auto");
  panel.append(count, all, none, go, close, status);
  document.body.append(panel);

  const live = () => [...routes.values()].filter((r) => r.box.isConnected && !r.box.disabled);
  const ticked = () => live().filter((r) => r.box.checked);

  function update() {
    const n = ticked().length;
    count.textContent = n + " of " + live().length + " routes ticked";
    go.disabled = busy || n === 0;
    go.style.opacity = go.disabled ? "0.5" : "1";
    all.disabled = none.disabled = busy;
  }

  const setAll = (on) => {
    for (const r of live()) r.box.checked = on;
    update();
  };
  all.onclick = () => setAll(true);
  none.onclick = () => setAll(false);

  function shut() {
    if (busy) return;
    watcher.disconnect();
    for (const r of routes.values()) r.box.remove();
    panel.remove();
    delete window.__routeCleaner;
  }
  close.onclick = shut;

  /* ---- deleting ---- */

  /* Strava checks a token on every change. Any page's token is good for the session. */
  async function csrfToken() {
    const fromDoc = (doc) => {
      const meta = doc.querySelector('meta[name="csrf-token"]');
      if (meta && meta.content) return meta.content;
      const next = doc.getElementById("__NEXT_DATA__");
      const m = next && /"csrf[_-]?token"\s*:\s*"([^"]+)"/i.exec(next.textContent);
      return m ? m[1] : null;
    };
    const here = fromDoc(document);
    if (here) return here;
    for (const path of ["/settings/profile", "/athlete/routes"]) {
      try {
        const res = await fetch(path, { credentials: "same-origin" });
        if (!res.ok) continue;
        const found = fromDoc(new DOMParser().parseFromString(await res.text(), "text/html"));
        if (found) return found;
      } catch (e) {
        /* try the next page */
      }
    }
    return null;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  go.onclick = async () => {
    const list = ticked();
    if (!list.length || busy) return;
    const names = list.slice(0, 8).map((r) => "  " + r.name).join("\n");
    const more = list.length > 8 ? "\n  and " + (list.length - 8) + " more" : "";
    if (!confirm("Delete " + list.length + " route(s) from Strava? This can't be undone.\n\n" + names + more)) return;

    busy = true;
    update();
    status.textContent = "Getting ready…";
    const token = await csrfToken();
    if (!token) {
      status.textContent = "Couldn't find Strava's security token on this page, so nothing was deleted.";
      busy = false;
      update();
      return;
    }

    let done = 0;
    const failed = [];
    for (const r of list) {
      status.textContent = "Deleting " + (done + failed.length + 1) + " of " + list.length + "…";
      const id = [...routes].find(([, v]) => v === r)[0];
      let problem = null;
      try {
        const res = await fetch("/routes/" + id, {
          method: "DELETE",
          credentials: "same-origin",
          headers: {
            accept: "application/json",
            "x-csrf-token": token,
            "x-requested-with": "XMLHttpRequest",
          },
        });
        if (!res.ok) problem = "Strava answered " + res.status;
      } catch (e) {
        problem = "no answer from Strava";
      }
      if (problem) {
        failed.push(r.name + ": " + problem);
        /* Signed out or blocked: stop rather than fail on every route. */
        if (/ (401|403|429)$/.test(problem)) break;
      } else {
        done++;
        r.box.checked = false;
        r.box.disabled = true;
        r.box.style.visibility = "hidden";
        r.link.style.opacity = "0.3";
      }
      await sleep(PAUSE_MS);
    }

    busy = false;
    update();
    status.textContent =
      "Deleted " + done + " of " + list.length + "." +
      (failed.length ? "\nNot deleted:\n" + failed.join("\n") : "") +
      (done ? "\nReload the page to see the list as it is now." : "");
  };

  /* Strava loads more routes as you scroll or page: pick those up too. */
  let timer = 0;
  const watcher = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(scan, 300);
  });
  watcher.observe(document.body, { childList: true, subtree: true });

  window.__routeCleaner = { scan, shut };
  scan();
  if (!routes.size) status.textContent = "No routes found on this page. Open My Routes (strava.com/athlete/routes).";
})();
