// ==================== KONFIGURASJON ====================
// Håndterer alle miljøvariabler og konstanter

require('dotenv').config();

const config = {
  // Server
  PORT: process.env.PORT || 3001,
  
  // Hackathon API
  HACKATHON_API_KEY: process.env.HACKATHON_API_KEY,
  HACKATHON_BASE_URL: 'https://hackathonlite-production.up.railway.app',
  HACKATHON_MODEL: 'gemini-3-flash-preview',
  
  // Scraper settings
  MIN_SCRAPE_INTERVAL: 30000, // 30 sekunder
  REQUEST_TIMEOUT: 30000,     // 30 sekunder
  MIN_DELAY: 3000,            // 3 sekunder
  MAX_DELAY: 6000,            // 6 sekunder
  
  // Database
  DB_PATH: './jobs.db'
};

// Valider at API-nøkkel er satt
if (!config.HACKATHON_API_KEY || config.HACKATHON_API_KEY === 'sk-din-nøkkel-her') {
  console.error('ERROR: HACKATHON_API_KEY is not configured in .env file!');
  process.exit(1);
}

module.exports = config;
