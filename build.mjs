// Turns src/route-cleaner.js into a bookmarklet: bookmarklet.txt (the address itself)
// and install.html (a page with a link to drag to the bookmarks bar).
// Run: node build.mjs
import { readFileSync, writeFileSync } from "node:fs";

const here = new URL(".", import.meta.url);
const source = readFileSync(new URL("src/route-cleaner.js", here), "utf8");

if (/(^|[^:])\/\/ /m.test(source.replace(/"(?:[^"\\]|\\.)*"/g, '""')))
  throw new Error("src/route-cleaner.js has a // comment; use /* */ (it becomes one line)");

// Drop block comments and collapse the layout so the address is one line.
const code = source
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean)
  .join("\n");

const href = "javascript:" + encodeURIComponent(code);
writeFileSync(new URL("bookmarklet.txt", here), href + "\n");

// The development bookmark holds no code of its own: it loads the source as it is now
// from the local server (node dev.mjs), so a change needs no new bookmark.
const DEV_PORT = 8790;
const devHref =
  "javascript:" +
  encodeURIComponent(
    `(()=>{if(window.__routeCleaner&&window.__routeCleaner.shut)window.__routeCleaner.shut();` +
      `const s=document.createElement("script");` +
      `s.src="http://localhost:${DEV_PORT}/route-cleaner.js?"+Date.now();` +
      `s.onerror=()=>alert("Couldn't load the route cleaner. Is 'node dev.mjs' running?");` +
      `document.body.append(s)})()`,
  );
const attr = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

const html = `<!doctype html>
<meta charset="utf-8">
<title>Strava route cleaner</title>
<style>
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 40em; margin: 3em auto; padding: 0 1em; }
  a.mark { display: inline-block; padding: 6px 14px; border-radius: 6px; background: #fc5200;
           color: #fff; font-weight: 600; text-decoration: none; cursor: grab; }
</style>
<h1>Strava route cleaner</h1>
<p>Drag this to your bookmarks bar: <a class="mark" href="${attr(href)}">Tidy Strava routes</a></p>
<ol>
  <li>Open <a href="https://www.strava.com/athlete/routes">strava.com/athlete/routes</a>, signed in.</li>
  <li>Click the bookmark. A tick box appears beside each route, and a panel bottom right.</li>
  <li>Tick the routes to remove and press <b>Delete ticked</b>. Deleting can't be undone.</li>
</ol>
<p>It runs only in your own browser and talks only to Strava. It isn't made or approved by Strava,
and may stop working if they change the page.</p>
<h2>While working on it</h2>
<p>Drag this one instead: <a class="mark" href="${attr(devHref)}">Tidy routes (dev)</a></p>
<p>It loads <code>src/route-cleaner.js</code> as it is now, from <code>node dev.mjs</code> on this
computer, every time it is clicked. Chrome may ask once whether strava.com may reach this
computer; allow it. It only works while that server is running.</p>
`;
writeFileSync(new URL("install.html", here), html);
console.log(`bookmarklet: ${href.length} characters`);
