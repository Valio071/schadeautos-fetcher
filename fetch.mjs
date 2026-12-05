// Fetches the watched schadeautos.nl pages from a GitHub runner and hands the
// listings to the schadeautos-monitor Worker, which de-duplicates and emails.
import { parseCars } from "./parser.mjs";

const WORKER = process.env.WORKER_URL || "https://schadeautos-monitor.schadeautos-monitor.workers.dev";
const TOKEN = process.env.INGEST_TOKEN;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const JOBS = {
  models: [
    "https://www.schadeautos.nl/en/damaged-car/tesla/",
    "https://www.schadeautos.nl/en/damaged-car/renault/zoe",
    "https://www.schadeautos.nl/en/damaged-car/bmw/i3",
    "https://www.schadeautos.nl/en/damaged-car/hyundai/kona",
  ],
  elge: ["https://www.schadeautos.nl/en/dealer/1026/14/ardooie/elge-cars"],
};

const jar = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchPage(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) await sleep(1500);
    const headers = { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9" };
    if (jar.size) headers.Cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(20000) });
    for (const line of res.headers.getSetCookie()) {
      const pair = line.split(";")[0];
      const i = pair.indexOf("=");
      if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} for ${url}`);
      err.status = res.status;
      throw err;
    }
    const html = await res.text();
    if (html.length > 0 || !res.headers.has("refresh")) return parseCars(html, url) ?? [];
  }
  throw new Error(`Cookie check not passed after 3 attempts for ${url}`);
}

let failures = 0;
for (const [job, urls] of Object.entries(JOBS)) {
  const cars = new Map();
  const errors = [];
  let okUrls = 0, failedUrls = 0, blockedStatus = null;
  for (const url of urls) {
    try {
      for (const car of await fetchPage(url)) cars.set(car.id, car);
      okUrls++;
    } catch (error) {
      failedUrls++;
      errors.push(String(error.message || error));
      if (error.status === 429 || error.status === 403) { blockedStatus = error.status; break; }
    }
    await sleep(1000);
  }
  console.log(`${job}: ${cars.size} listing(s), ${okUrls} ok, ${failedUrls} failed ${errors.join(" | ")}`);
  const res = await fetch(`${WORKER}/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ job, cars: [...cars.values()], okUrls, failedUrls, blockedStatus, errors }),
  });
  const text = await res.text();
  console.log(`  worker -> ${res.status} ${text.slice(0, 500)}`);
  if (!res.ok) failures++;
  if (blockedStatus) break; // site asked us to slow down; skip the remaining job this round
}
process.exit(failures ? 1 : 0);
