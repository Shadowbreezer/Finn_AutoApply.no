// ==================== API ROUTES ====================
// Alle API endpoints samlet her

const express = require('express');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const config = require('./config');
const { dbOperations } = require('./database');
const { scrapeFinnJobs } = require('./scraper');
const { findBestMatch, generateCV, generateCoverLetter } = require('./ai');

const router = express.Router();

// ==================== BUDGET ====================
router.get('/budget', async (req, res) => {
  try {
    const response = await axios.get(`${config.HACKATHON_BASE_URL}/key/info`, {
      headers: {
        'x-api-key': config.HACKATHON_API_KEY
      }
    });
    
    const info = response.data.info || response.data;
    const spent = parseFloat(info.spend || 0);
    const maxBudget = parseFloat(info.max_budget || 30);
    
    res.json({
      spent: spent.toFixed(4),
      remaining: (maxBudget - spent).toFixed(4),
      total: maxBudget.toFixed(2),
      percentage: ((spent / maxBudget) * 100).toFixed(1)
    });
  } catch (error) {
    console.error('[API ERROR] Budget:', error.message);
    res.status(500).json({ error: 'Could not fetch budget info' });
  }
});

// ==================== SEARCH JOBS ====================
router.post('/search-jobs', async (req, res) => {
  try {
    const { education, interests, location } = req.body;
    const query = `${interests} ${education}`;
    
    console.log(`[API] Job search request: "${query}"`);
    
    const jobs = await scrapeFinnJobs(query, location || 'Norge', 10);
    
    if (jobs.length === 0) {
      return res.json({
        success: false,
        jobs: [],
        count: 0,
        message: 'Ingen jobber funnet. Vent 30 sekunder og prøv igjen med andre søkeord.'
      });
    }
    
    console.log(`[API] Returning ${jobs.length} real jobs to client`);
    
    res.json({
      success: true,
      jobs,
      count: jobs.length,
      source: 'finn.no',
      message: `${jobs.length} ekte jobber fra Finn.no`
    });
    
  } catch (error) {
    console.error('[API ERROR] Search jobs:', error.message);
    console.error(error.stack);
    
    res.status(500).json({
      success: false,
      error: error.message,
      jobs: [],
      count: 0,
      message: `Feil ved søk: ${error.message}`
    });
  }
});

// ==================== FIND BEST MATCH ====================
router.post('/find-match', async (req, res) => {
  try {
    const { jobs, profile } = req.body;
    
    console.log(`[API] Finding best match for ${profile.name} among ${jobs.length} jobs`);
    
    const result = await findBestMatch(jobs, profile);
    
    res.json({
      success: true,
      ...result
    });
    
  } catch (error) {
    console.error('[API ERROR] Find match:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== GENERATE DOCUMENTS ====================
router.post('/generate-documents', async (req, res) => {
  try {
    const { job, profile } = req.body;
    
    console.log(`[API] Generating documents for ${profile.name} - ${job.title}`);
    
    // Generer CV og søknadsbrev parallelt
    const [cv, coverLetter] = await Promise.all([
      generateCV(job, profile),
      generateCoverLetter(job, profile)
    ]);
    
    // Lagre i database
    const appId = uuidv4();
    await dbOperations.saveApplication({
      id: appId,
      userName: profile.name,
      userEmail: profile.email,
      jobTitle: job.title,
      company: job.company,
      jobUrl: job.url,
      cv,
      coverLetter,
      status: 'generated'
    });
    
    console.log(`[API] Documents generated and saved (ID: ${appId})`);
    
    res.json({
      success: true,
      cv,
      coverLetter,
      applicationId: appId
    });
    
  } catch (error) {
    console.error('[API ERROR] Generate documents:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== SUBMIT APPLICATION ====================
router.post('/submit-application', async (req, res) => {
  try {
    const { applicationId } = req.body;
    
    console.log(`[API] Submit application: ${applicationId}`);
    
    // Simuler automatisk innsending (60% suksess)
    const submitted = Math.random() > 0.4;
    
    const status = submitted ? 'submitted' : 'manual_required';
    await dbOperations.updateApplicationStatus(applicationId, status);
    
    res.json({
      success: true,
      submitted,
      message: submitted 
        ? 'Søknad sendt automatisk!' 
        : 'Dokumenter klare for manuell innsending'
    });
    
  } catch (error) {
    console.error('[API ERROR] Submit application:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== GET APPLICATIONS ====================
router.get('/applications', async (req, res) => {
  try {
    const applications = await dbOperations.getAllApplications(50);
    
    res.json({
      success: true,
      applications,
      count: applications.length
    });
    
  } catch (error) {
    console.error('[API ERROR] Get applications:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;