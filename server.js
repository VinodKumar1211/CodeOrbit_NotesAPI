/**
 * Notes REST API (Node.js + Express)
 * Storage: a simple JSON file (data.json) so notes survive restarts.
 *
 * Endpoints
 *   GET    /api/notes          list notes (optional ?q=search)
 *   GET    /api/notes/:id      get one note
 *   POST   /api/notes          create { title, content }
 *   PUT    /api/notes/:id      update { title?, content? }
 *   DELETE /api/notes/:id      delete
 */
const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "data.json");

app.use(express.json()); // parse JSON request bodies

// ---------- Storage helpers ----------
function readNotes() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (err) {
    return []; // first run: file does not exist yet
  }
}
function writeNotes(notes) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(notes, null, 2));
}
function nextId(notes) {
  return notes.reduce((max, n) => Math.max(max, n.id), 0) + 1;
}

// ---------- Validation ----------
// Returns an error message, or null when the input is valid.
function validate(body, { partial = false } = {}) {
  if (!body || typeof body !== "object") return "Request body must be JSON.";
  const { title, content } = body;
  if (!partial || title !== undefined) {
    if (typeof title !== "string" || !title.trim()) return "title is required and must be a non-empty string.";
    if (title.length > 100) return "title must be 100 characters or fewer.";
  }
  if (!partial || content !== undefined) {
    if (content !== undefined && typeof content !== "string") return "content must be a string.";
  }
  if (partial && title === undefined && content === undefined) return "Provide title or content to update.";
  return null;
}

// Small request logger
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});

// ---------- Routes ----------
app.get("/", (req, res) => {
  res.json({ name: "CodeOrbit Notes API", endpoints: ["/api/notes", "/api/notes/:id"] });
});

// READ all (with optional search)
app.get("/api/notes", (req, res) => {
  let notes = readNotes();
  if (req.query.q) {
    const q = String(req.query.q).toLowerCase();
    notes = notes.filter((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q));
  }
  res.json(notes);
});

// READ one
app.get("/api/notes/:id", (req, res) => {
  const note = readNotes().find((n) => n.id === Number(req.params.id));
  if (!note) return res.status(404).json({ error: "Note not found." });
  res.json(note);
});

// CREATE
app.post("/api/notes", (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });

  const notes = readNotes();
  const now = new Date().toISOString();
  const note = {
    id: nextId(notes),
    title: req.body.title.trim(),
    content: (req.body.content || "").trim(),
    createdAt: now,
    updatedAt: now,
  };
  notes.push(note);
  writeNotes(notes);
  res.status(201).json(note);
});

// UPDATE
app.put("/api/notes/:id", (req, res) => {
  const error = validate(req.body, { partial: true });
  if (error) return res.status(400).json({ error });

  const notes = readNotes();
  const note = notes.find((n) => n.id === Number(req.params.id));
  if (!note) return res.status(404).json({ error: "Note not found." });

  if (req.body.title !== undefined) note.title = req.body.title.trim();
  if (req.body.content !== undefined) note.content = req.body.content.trim();
  note.updatedAt = new Date().toISOString();
  writeNotes(notes);
  res.json(note);
});

// DELETE
app.delete("/api/notes/:id", (req, res) => {
  const notes = readNotes();
  const index = notes.findIndex((n) => n.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ error: "Note not found." });
  const [removed] = notes.splice(index, 1);
  writeNotes(notes);
  res.json({ message: "Note deleted.", note: removed });
});

// ---------- Error handling ----------
app.use((req, res) => res.status(404).json({ error: "Route not found." }));
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({ error: "Invalid JSON in request body." });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`Notes API running at http://localhost:${PORT}`));
}
module.exports = app;
