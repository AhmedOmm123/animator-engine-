const fs = require("fs");
const path = require("path");

const WEBHOOK_URL =
  "https://discord.com/api/webhooks/1576426310920704030/NphGZ00H1iui8b8CBRvWLB7FTP6oTgHQzpqV1jT-wbnc5qFVVRu3GPyk3zvc-PLAKagH";

const WATCHED_FILES = new Set(["app.js", "index.html", "styles.css"]);
const pendingTimers = new Map();

async function sendFileUpdate(fileName) {
  const res = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "VS Code Dev Tracker",
      content: `🛠️ **sky-heaven-animator update:** Modified \`${fileName}\``
    })
  });

  if (res.ok) {
    console.log(`[Sent] Updated file: ${fileName}`);
  } else {
    console.error(`[Error ${res.status}] Failed to send update for: ${fileName}`);
  }
}

function scheduleNotification(fileName) {
  if (pendingTimers.has(fileName)) {
    clearTimeout(pendingTimers.get(fileName));
  }

  const timer = setTimeout(() => {
    pendingTimers.delete(fileName);
    sendFileUpdate(fileName);
  }, 1500);

  pendingTimers.set(fileName, timer);
}

fs.watch(__dirname, (eventType, rawFilename) => {
  if (!rawFilename) return;
  const cleanName = path.basename(rawFilename);
  if (!WATCHED_FILES.has(cleanName)) return;
  if (eventType === "change" || eventType === "rename") {
    scheduleNotification(cleanName);
  }
});

console.log("Watcher active... Save changes to (app.js, index.html, styles.css) to notify Discord with the file name only.");