
const express = require("express");
const path = require("path");
const crypto = require("crypto");

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: false, limit: "16kb" }));
app.use(express.static(path.join(__dirname, "public")));

const pins = [
  {
    title: "Shop closed Thursday",
    note: "Acrylic cutter is down. Use the other bench."
  },
  {
    title: "Screening booth",
    note: "Jordan has the cash box. Return it after the show."
  }
];

// PATCH: Use a null-prototype preferences object.
const prefs = Object.assign(Object.create(null), {
  club: "Pins",
  theme: "paper"
});

// PATCH: Only legitimate preference fields are allowed.
const allowedPrefs = new Set(["club", "theme"]);

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (
      Object.getPrototypeOf(value) === Object.prototype ||
      Object.getPrototypeOf(value) === null
    )
  );
}

// PATCH: Replace unsafe recursive merging.
function merge(target, source) {
  if (!isObject(source)) {
    throw new Error("Preferences must be an object.");
  }

  // Validate all fields before modifying preferences.
  for (const key of Object.keys(source)) {
    if (!allowedPrefs.has(key)) {
      throw new Error("Unsupported preference: " + key);
    }

    if (
      typeof source[key] !== "string" ||
      source[key].trim().length === 0 ||
      source[key].length > 100
    ) {
      throw new Error("Invalid preference value: " + key);
    }
  }

  for (const key of Object.keys(source)) {
    target[key] = source[key].trim();
  }

  return target;
}

// PATCH: Compare credentials using fixed-length hashes.
function safeEqual(a, b) {
  const hashA = crypto
    .createHash("sha256")
    .update(a)
    .digest();

  const hashB = crypto
    .createHash("sha256")
    .update(b)
    .digest();

  return crypto.timingSafeEqual(hashA, hashB);
}

// PATCH: Administrative access is independent of preferences.
function isAuthorized(req) {
  const adminUser = process.env.ADMIN_USER;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminUser || !adminPassword) {
    return false;
  }

  const authorization = req.get("authorization") || "";

  if (!authorization.startsWith("Basic ")) {
    return false;
  }

  const decoded = Buffer.from(
    authorization.slice(6),
    "base64"
  ).toString("utf8");

  const separator = decoded.indexOf(":");

  if (separator === -1) {
    return false;
  }

  const username = decoded.slice(0, separator);
  const password = decoded.slice(separator + 1);

  const validUser = safeEqual(username, adminUser);
  const validPassword = safeEqual(password, adminPassword);

  return validUser && validPassword;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function page(error, flash) {
  const list = pins
    .map(
      (pin) =>
        `<article class="pin">
          <h2>${escapeHtml(pin.title)}</h2>
          <p>${escapeHtml(pin.note)}</p>
        </article>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Pins</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <div class="shell">
    <header class="top">
      <a class="brand" href="/">
        <span class="mark">Pn</span>
        <span>
          <strong>Pins</strong>
          <em>The club board</em>
        </span>
      </a>
      <nav><a href="/desk">Desk</a></nav>
    </header>

    <main>
      <section class="hero">
        <h1>Pin a note. Keep it short.</h1>
        <p class="lede">
          Anyone can pin. Preferences are a JSON object,
          merged onto the board.
        </p>
      </section>

      <form method="post" action="/pins" class="stack">
        <label>
          <span>Title</span>
          <input name="title" required>
        </label>

        <label>
          <span>Note</span>
          <textarea name="note" rows="3" required></textarea>
        </label>

        <button type="submit">Pin</button>
      </form>

      <form method="post" action="/prefs" class="stack">
        <label>
          <span>Preferences JSON</span>
          <textarea name="prefs" rows="4"
            placeholder='{"theme":"ink"}'></textarea>
        </label>

        <button type="submit">Save preferences</button>
      </form>

      ${error ? `<p class="flash">${escapeHtml(error)}</p>` : ""}
      ${flash ? `<p class="ok">${escapeHtml(flash)}</p>` : ""}

      <p class="meta">
        Theme: ${escapeHtml(prefs.theme)} ·
        Club: ${escapeHtml(prefs.club)}
      </p>

      <h2 class="section">Board</h2>
      ${list}
    </main>

    <footer>
      Pins is unofficial. The desk is for the people who run it.
    </footer>
  </div>
</body>
</html>`;
}

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/", (_req, res) => {
  res.type("html").send(page(null, null));
});

app.post("/pins", (req, res) => {
  const body = req.body || {};

  const title =
    typeof body.title === "string" ? body.title.trim() : "";

  const note =
    typeof body.note === "string" ? body.note.trim() : "";

  if (!title || !note) {
    return res.status(400).type("html").send(
      page("Title and note are required.", null)
    );
  }

  pins.unshift({ title, note });

  res.type("html").send(page(null, "Pinned."));
});

app.post("/prefs", (req, res) => {
  let incoming = (req.body || {}).prefs;

  if (typeof incoming === "string") {
    try {
      incoming = JSON.parse(incoming);
    } catch {
      return res.status(400).type("html").send(
        page("Preferences must be JSON.", null)
      );
    }
  }

  if (!isObject(incoming)) {
    return res.status(400).type("html").send(
      page("Preferences must be an object.", null)
    );
  }

  // PATCH: Reject unsupported or dangerous properties.
  try {
    merge(prefs, incoming);
  } catch (error) {
    return res.status(400).type("html").send(
      page(error.message, null)
    );
  }

  res.type("html").send(
    page(null, "Preferences saved.")
  );
});

app.get("/desk", (req, res) => {
  res.set("Cache-Control", "no-store");

  // PATCH: Never trust public preferences for authorization.
  if (!isAuthorized(req)) {
    return res.status(403).type("html").send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Desk</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <div class="shell">
    <header class="top">
      <a class="brand" href="/">
        <span class="mark">Pn</span>
        <span><strong>Pins</strong><em>Desk</em></span>
      </a>
    </header>
    <main>
      <h1>Desk is closed</h1>
      <p>Only the people who run the board can open this.</p>
    </main>
  </div>
</body>
</html>`);
  }

  const releaseCode =
    process.env.RELEASE_CODE || "Not configured";

  res.type("html").send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Desk</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <div class="shell">
    <header class="top">
      <a class="brand" href="/">
        <span class="mark">Pn</span>
        <span><strong>Pins</strong><em>Desk</em></span>
      </a>
    </header>
    <main>
      <h1>Desk</h1>
      <p>
        Release code ${escapeHtml(releaseCode)}.
        Clear after the spring board reset.
      </p>
    </main>
  </div>
</body>
</html>`);
});

const port = Number(process.env.PORT || 3000);

app.listen(port, "0.0.0.0", () => {
  console.log(`Pins listening on ${port}`);
});
