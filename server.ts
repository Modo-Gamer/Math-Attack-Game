import express from "express";
import { createServer as createViteServer } from "vite";
import Database from 'better-sqlite3';
import path from 'path';

const db = new Database('ranking.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS ranking (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    score INTEGER NOT NULL,
    difficulty TEXT NOT NULL,
    date DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/ranking", (req, res) => {
    const { difficulty } = req.query;
    const stmt = db.prepare("SELECT name, score, date FROM ranking WHERE difficulty = ? ORDER BY score DESC LIMIT 10");
    const rows = stmt.all(difficulty || 'easy');
    res.json(rows);
  });

  app.post("/api/ranking", (req, res) => {
    const { name, score, difficulty } = req.body;
    if (!name || score === undefined || !difficulty) {
      return res.status(400).json({ error: "Missing fields" });
    }
    const stmt = db.prepare("INSERT INTO ranking (name, score, difficulty) VALUES (?, ?, ?)");
    stmt.run(name, score, difficulty);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
