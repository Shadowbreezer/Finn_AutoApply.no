// ==================== FINN.NO AUTO-APPLY - MAIN SERVER ====================
// Modulær arkitektur for profesjonell kodebase
// Hver modul har sitt eget ansvarsområde

const express = require('express');
const cors = require('cors');

// Import moduler
const config = require('./config');
const { db } = require('./database');
const routes = require('./routes');

// Opprett Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Mount API routes
app.use('/api', routes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Start server
app.listen(config.PORT, () => {
  console.log('');
  console.log('='.repeat(70));
  console.log('   FINN.NO AUTO-APPLY - MODULAR ARCHITECTURE');
  console.log('='.repeat(70));
  console.log('');
  console.log(`   Server: http://localhost:${config.PORT}`);
  console.log('');
  console.log('   Architecture:');
  console.log('   ├── config.js      (Configuration)');
  console.log('   ├── database.js    (SQLite operations)');
  console.log('   ├── scraper.js     (Finn.no scraping)');
  console.log('   ├── ai.js          (AI matching & generation)');
  console.log('   ├── routes.js      (API endpoints)');
  console.log('   └── server.js      (Main entry point)');
  console.log('');
  console.log('   Features:');
  console.log('   ✓ Real Finn.no scraping (axios + cheerio)');
  console.log('   ✓ AI matching (Gemini via Hackathon API)');
  console.log('   ✓ CV & cover letter generation');
  console.log('   ✓ SQLite database');
  console.log('   ✓ Rate limiting & delays');
  console.log('');
  console.log('   Ready for hackathon demo! 🏆');
  console.log('');
  console.log('='.repeat(70));
  console.log('');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n[SERVER] Shutting down gracefully...');
  db.close(() => {
    console.log('[SERVER] Server stopped');
    process.exit(0);
  });
});

// Error handling
process.on('unhandledRejection', (reason, promise) => {
  console.error('[SERVER] Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[SERVER] Uncaught Exception:', error);
  process.exit(1);
});
