// ==================== DATABASE ====================
// Håndterer SQLite database setup og queries

const sqlite3 = require('sqlite3').verbose();
const config = require('./config');

// Opprett database-forbindelse
const db = new sqlite3.Database(config.DB_PATH, (err) => {
  if (err) {
    console.error('[DB ERROR]', err);
  } else {
    console.log('[DB] Connected to SQLite database');
  }
});

// Opprett tabeller
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    user_name TEXT,
    user_email TEXT,
    job_title TEXT,
    company TEXT,
    job_url TEXT,
    cv TEXT,
    cover_letter TEXT,
    status TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

// Database-funksjoner
const dbOperations = {
  // Lagre søknad
  saveApplication: (data) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO applications (id, user_name, user_email, job_title, company, job_url, cv, cover_letter, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [data.id, data.userName, data.userEmail, data.jobTitle, data.company, data.jobUrl, data.cv, data.coverLetter, data.status],
        (err) => {
          if (err) reject(err);
          else resolve(data.id);
        }
      );
    });
  },
  
  // Oppdater søknadsstatus
  updateApplicationStatus: (id, status) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE applications SET status = ? WHERE id = ?',
        [status, id],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  },
  
  // Hent alle søknader
  getAllApplications: (limit = 50) => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM applications ORDER BY created_at DESC LIMIT ?',
        [limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }
};

// Lukk database ved shutdown
process.on('SIGINT', () => {
  db.close(() => {
    console.log('[DB] Database connection closed');
    process.exit(0);
  });
});

module.exports = { db, dbOperations };
