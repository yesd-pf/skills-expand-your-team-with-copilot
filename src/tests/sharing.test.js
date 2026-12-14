const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { access, mkdtemp, readFile, rm } = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { promisify } = require("node:util");

const run = promisify(execFile);
const src = path.resolve(__dirname, "..");
const activities = {
  'Chess & Games "Club" #1': {
    description: "Play games",
    schedule: "Monday",
    participants: ["student@example.com"],
    max_participants: 10,
  },
  "Chess & Games Club #1 Extra": {
    description: "More games",
    schedule: "Tuesday",
    participants: [],
    max_participants: 10,
  },
};

test("activity sharing and shared links work in a browser", async (t) => {
  let browser;
  for (const candidate of [process.env.CHROME_BIN, "/usr/bin/google-chrome", "/usr/bin/chromium"]) {
    if (!candidate) continue;
    try {
      await access(candidate);
      browser = candidate;
      break;
    } catch {
      // Try the next browser location.
    }
  }
  if (!browser) {
    t.skip("Chrome or Chromium is required");
    return;
  }

  const files = {
    "/static/index.html": ["static/index.html", "text/html"],
    "/static/app.js": ["static/app.js", "text/javascript"],
    "/static/styles.css": ["static/styles.css", "text/css"],
    "/sharing-browser.js": ["tests/sharing-browser.js", "text/javascript"],
  };
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    if (pathname === "/activities") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(activities));
      return;
    }
    if (!files[pathname]) {
      res.writeHead(404).end();
      return;
    }
    try {
      const [file, type] = files[pathname];
      let contents = await readFile(path.join(src, file), "utf8");
      if (pathname === "/static/index.html") {
        contents = contents.replace("</body>", '<script src="/sharing-browser.js"></script></body>');
      }
      res.writeHead(200, { "Content-Type": type });
      res.end(contents);
    } catch (error) {
      res.writeHead(500).end(error.message);
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const profile = await mkdtemp(path.join(os.tmpdir(), "activity-sharing-test-"));
  try {
    for (const name of ['Chess & Games "Club" #1', "Missing"]) {
      const url = new URL(`http://127.0.0.1:${server.address().port}/static/index.html`);
      url.searchParams.set("activity", name);
      url.searchParams.set("unrelated", "do-not-share");
      url.hash = "do-not-share";
      const { stdout } = await run(browser, [
        "--headless", "--no-sandbox", "--disable-gpu",
        `--user-data-dir=${profile}`, "--virtual-time-budget=10000",
        "--dump-dom", url.href,
      ], { timeout: 30000, maxBuffer: 1024 * 1024 });
      assert.match(stdout, /<pre id="test-result">PASS<\/pre>/);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(profile, { recursive: true, force: true });
  }
});
