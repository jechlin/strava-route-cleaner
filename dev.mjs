// Serves src/route-cleaner.js to the development bookmark (see install.html), fresh on
// every click. Run: node dev.mjs
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const PORT = 8790; // the development bookmark in build.mjs names this port
const file = new URL("src/route-cleaner.js", import.meta.url);

createServer((req, res) => {
  // Chrome asks first before a public site reaches this computer.
  const headers = {
    "access-control-allow-origin": "https://www.strava.com",
    "access-control-allow-private-network": "true",
    "cache-control": "no-store",
  };
  if (req.method === "OPTIONS") return res.writeHead(204, headers).end();
  if (!req.url.startsWith("/route-cleaner.js")) return res.writeHead(404, headers).end();
  res.writeHead(200, { ...headers, "content-type": "text/javascript; charset=utf-8" });
  res.end(readFileSync(file));
}).listen(PORT, "127.0.0.1", () => console.log(`route cleaner source on http://localhost:${PORT}/route-cleaner.js`));
