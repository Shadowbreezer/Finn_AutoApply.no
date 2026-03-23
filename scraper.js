// ==================== FINN.NO SCRAPER ====================
// Håndterer all scraping fra Finn.no
// Bruker axios + cheerio (ingen Puppeteer)

const axios = require('axios');
const cheerio = require('cheerio');
const { v4: uuidv4 } = require('uuid');
const config = require('./config');

// Helper functions
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const randomDelay = (min = config.MIN_DELAY, max = config.MAX_DELAY) => {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;
  return delay(ms);
};

// Rate limiting
let lastScrapeTime = 0;

/**
 * Scrape jobber fra Finn.no
 * @param {string} query - Søkeord
 * @param {string} location - Lokasjon
 * @param {number} maxJobs - Maksimalt antall jobber
 * @returns {Promise<Array>} Array av jobb-objekter
 */
async function scrapeFinnJobs(query, location = 'Norge', maxJobs = 10) {
  console.log('');
  console.log('='.repeat(70));
  console.log('[SCRAPER] Starting Finn.no scraping');
  console.log('='.repeat(70));
  console.log(`[SCRAPER] Query: "${query}"`);
  console.log(`[SCRAPER] Max jobs: ${maxJobs}`);
  console.log('='.repeat(70));
  
  // Rate limiting
  const now = Date.now();
  const timeSinceLastScrape = now - lastScrapeTime;
  
  if (timeSinceLastScrape < config.MIN_SCRAPE_INTERVAL) {
    const waitTime = config.MIN_SCRAPE_INTERVAL - timeSinceLastScrape;
    console.log(`[RATE LIMIT] Waiting ${(waitTime/1000).toFixed(0)}s...`);
    await delay(waitTime);
  }
  
  lastScrapeTime = Date.now();
  
  const jobs = [];
  
  try {
    // STEG 1: Hent søkeside
    console.log('[SCRAPER] Step 1: Fetching search page...');
    
    const searchQuery = encodeURIComponent(query);
    const finnUrl = `https://www.finn.no/job/fulltime/search.html?q=${searchQuery}`;
    
    const searchRes = await axios.get(finnUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Accept-Language': 'nb-NO,nb;q=0.9'
      },
      timeout: config.REQUEST_TIMEOUT
    });
    
    const $ = cheerio.load(searchRes.data);
    
    // STEG 2: Parse jobb-linker
    console.log('[SCRAPER] Step 2: Extracting job links...');
    
    const jobLinks = [];
    
    $('article a[href*="/job/"]').each((i, el) => {
      let href = $(el).attr('href');
      
      if (href && !jobLinks.includes(href)) {
        if (!href.startsWith('http')) {
          href = `https://www.finn.no${href}`;
        }
        
        if (!href.includes('/search') && href.includes('/job/ad/')) {
          jobLinks.push(href);
        }
      }
    });
    
    console.log(`[SCRAPER] Found ${jobLinks.length} job links`);
    
    if (jobLinks.length === 0) {
      console.log('[SCRAPER] No jobs found - returning empty array');
      return [];
    }
    
    // STEG 3: Besøk hver jobb-side
    console.log('[SCRAPER] Step 3: Fetching job details...');
    
    const linksToVisit = jobLinks.slice(0, maxJobs);
    
    for (let i = 0; i < linksToVisit.length; i++) {
      const jobUrl = linksToVisit[i];
      
      console.log(`[SCRAPER] Job ${i+1}/${linksToVisit.length}: ${jobUrl.substring(0, 60)}...`);
      
      try {
        // Delay mellom requests
        if (i > 0) {
          await randomDelay();
        }
        
        const jobRes = await axios.get(jobUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Accept-Language': 'nb-NO,nb;q=0.9'
          },
          timeout: config.REQUEST_TIMEOUT
        });
        
        const $job = cheerio.load(jobRes.data);
        
        // Parse jobb-detaljer
        const jobData = parseJobPage($job, jobUrl, location);
        
        if (jobData) {
          jobs.push(jobData);
          console.log(`[SCRAPER] ✓ ${jobData.title}`);
          console.log(`[SCRAPER]   Company: ${jobData.company}`);
          console.log(`[SCRAPER]   Location: ${jobData.location}`);
        }
        
      } catch (error) {
        console.error(`[SCRAPER] Error on ${jobUrl}:`, error.message);
      }
    }
    
    console.log('');
    console.log('='.repeat(70));
    console.log(`[SCRAPER] SUCCESS: ${jobs.length} real jobs from Finn.no`);
    console.log('='.repeat(70));
    console.log('');
    
    return jobs;
    
  } catch (error) {
    console.error('[SCRAPER FATAL ERROR]', error.message);
    return [];
  }
}

/**
 * Parse jobb-side og ekstraher detaljer
 * @param {CheerioStatic} $ - Cheerio instance
 * @param {string} jobUrl - URL til jobben
 * @param {string} defaultLocation - Standard lokasjon
 * @returns {Object|null} Jobb-objekt eller null
 */
function parseJobPage($, jobUrl, defaultLocation) {
  // Title
  let title = $('h1').first().text().trim();
  if (!title) {
    title = $('meta[property="og:title"]').attr('content') || '';
  }
  
  // Company - prøv flere metoder
  let company = '';
  
  // Metode 1: Company link
  const companyLink = $('a[href*="/company/"]').first();
  if (companyLink.length > 0) {
    company = companyLink.text().trim();
  }
  
  // Metode 2: Look for company name in text near "Arbeidsgiver" or similar labels
  if (!company || company.length < 2) {
    $('dt, label, span').each((i, el) => {
      const text = $(el).text().trim().toLowerCase();
      if (text.includes('arbeidsgiver') || text.includes('bedrift') || text.includes('firma')) {
        // Get the next element (dd, div, span)
        const next = $(el).next();
        const nextText = next.text().trim();
        if (nextText && nextText.length > 2 && nextText.length < 100 && !nextText.includes('{')) {
          company = nextText;
          return false; // break
        }
      }
    });
  }
  
  // Metode 3: Company elementer (but filter out FINN)
  if (!company || company.length < 2) {
    const companyElements = $('[class*="company"], [class*="employer"], [data-testid*="company"]');
    for (let i = 0; i < companyElements.length; i++) {
      const text = $(companyElements[i]).text().trim();
      if (text && !text.includes('{') && text !== 'FINN' && text !== 'Finn.no' && text.length > 2 && text.length < 100) {
        company = text;
        break;
      }
    }
  }
  
  // Metode 4: JSON-LD structured data
  if (!company || company === 'FINN') {
    const scripts = $('script[type="application/ld+json"]');
    scripts.each((i, el) => {
      try {
        const jsonData = JSON.parse($(el).html());
        if (jsonData.hiringOrganization && jsonData.hiringOrganization.name) {
          company = jsonData.hiringOrganization.name;
        }
      } catch (e) {
        // Ignore
      }
    });
  }
  
  // Metode 5: Extract from meta description or title
  if (!company || company === 'FINN') {
    const metaDesc = $('meta[name="description"]').attr('content') || '';
    const metaTitle = $('meta[property="og:title"]').attr('content') || '';
    
    // Try to extract company from patterns like "Job at CompanyName" or "CompanyName søker..."
    const patterns = [
      /hos\s+([A-ZÆØÅ][a-zæøåA-ZÆØÅ\s&.-]+(?:AS|ASA|SA|BA))/i,
      /til\s+([A-ZÆØÅ][a-zæøåA-ZÆØÅ\s&.-]+(?:AS|ASA|SA|BA))/i,
      /i\s+([A-ZÆØÅ][a-zæøåA-ZÆØÅ\s&.-]+(?:AS|ASA|SA|BA))/i
    ];
    
    for (const pattern of patterns) {
      const match = (metaDesc + ' ' + metaTitle).match(pattern);
      if (match && match[1]) {
        company = match[1].trim();
        break;
      }
    }
  }
  
  // Fallback
  if (!company || company === 'FINN' || company === 'Finn.no') {
    company = 'Se annonse for bedriftsnavn';
  }
  
  // Description
  let description = $('[class*="description"]').first().text().trim() ||
                   $('p').slice(0, 3).text().trim();
  
  // Location
  let locationText = $('[class*="location"]').first().text().trim() ||
                    $('[class*="place"]').first().text().trim() ||
                    defaultLocation;
  
  // Valider at vi har minimum data
  if (!title || title.length < 3) {
    return null;
  }
  
  return {
    id: uuidv4(),
    title,
    company,
    url: jobUrl,
    description: description.substring(0, 500) || 'Klikk URL for beskrivelse',
    location: locationText,
    source: 'finn.no_scraped',
    scrapedAt: new Date().toISOString()
  };
}

module.exports = { scrapeFinnJobs };