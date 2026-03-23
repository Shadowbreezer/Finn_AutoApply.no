// ==================== AI FUNKSJONER ====================
// Håndterer matching, CV-generering og søknadsbrev
// Bruker Hackathon Lite API (Gemini via OpenAI SDK)

const OpenAI = require('openai');
const config = require('./config');

// OpenAI client (configured for Hackathon API)
const openai = new OpenAI({
  apiKey: config.HACKATHON_API_KEY,
  baseURL: config.HACKATHON_BASE_URL,
});

/**
 * Finn beste match mellom kandidat og jobber
 * @param {Array} jobs - Array av jobb-objekter
 * @param {Object} profile - Kandidat-profil
 * @returns {Promise<Object>} Match-resultat med index og score
 */
async function findBestMatch(jobs, profile) {
  console.log('[AI MATCHER] Finding best job match...');
  
  try {
    const response = await openai.chat.completions.create({
      model: config.HACKATHON_MODEL,
      messages: [
        {
          role: 'system',
          content: 'Du matcher kandidater med jobber basert på utdanning, interesser og erfaring.'
        },
        {
          role: 'user',
          content: `Analyser og finn beste match:

KANDIDAT:
${JSON.stringify(profile, null, 2)}

JOBBER:
${JSON.stringify(jobs.map(j => ({title: j.title, company: j.company, description: j.description.substring(0, 200)})), null, 2)}

Returner BARE JSON (ingen forklaring):
{
  "bestJobIndex": 0,
  "matchScore": 85,
  "reasoning": "Kort forklaring på hvorfor dette er beste match"
}`
        }
      ],
      temperature: 0.5,
      max_tokens: 500
    });
    
    let content = response.choices[0].message.content.trim();
    content = content.replace(/```json|```/g, '').trim();
    const result = JSON.parse(content);
    
    console.log(`[AI MATCHER] Best match: Job ${result.bestJobIndex} (${result.matchScore}%)`);
    console.log(`[AI MATCHER] Reasoning: ${result.reasoning}`);
    
    return result;
    
  } catch (error) {
    console.error('[AI MATCHER ERROR]', error.message);
    // Fallback til første jobb
    return {
      bestJobIndex: 0,
      matchScore: 75,
      reasoning: 'Auto-valgt første jobb (AI-feil)'
    };
  }
}

/**
 * Generer profesjonell CV
 * @param {Object} job - Jobb-objekt
 * @param {Object} profile - Kandidat-profil
 * @returns {Promise<string>} Generert CV
 */
async function generateCV(job, profile) {
  console.log('[AI CV] Generating CV...');
  
  try {
    const response = await openai.chat.completions.create({
      model: config.HACKATHON_MODEL,
      messages: [
        {
          role: 'system',
          content: 'Du er en profesjonell CV-skriver. Skriv BARE CV-innholdet. INGEN innledning, INGEN forklaringer, INGEN plassholdere i klammer. Bruk kandidatens faktiske navn og informasjon.'
        },
        {
          role: 'user',
          content: `Skriv en profesjonell norsk CV for:

KANDIDAT:
Navn: ${profile.name}
E-post: ${profile.email}
Telefon: ${profile.phone || 'Ikke oppgitt'}
Utdanning: ${profile.education}
Interesser/Fagområde: ${profile.interests}
Erfaring: ${profile.experience || 'Nyutdannet/begrenset erfaring'}

JOBB: ${job.title} hos ${job.company}

KRAV:
- Bruk kandidatens FAKTISKE navn (${profile.name}), IKKE "[Ditt Navn]" eller andre plassholdere
- Bruk kandidatens FAKTISKE kontaktinfo
- INGEN innledning som "Her er et utkast..." 
- INGEN *** eller markdown-formatering
- INGEN klammer-plassholdere som [Årstall], [Adresse] osv.
- INGEN tips eller forklaringer
- Bare ren, ferdig CV-tekst
- Start direkte med "CV - ${profile.name}"
- Seksjoner: PERSONALIA, PROFIL, UTDANNING, ERFARING, KOMPETANSE, REFERANSER
- Profesjonell tone, norsk format
- Tilpass CV til jobben`
        }
      ],
      temperature: 0.7,
      max_tokens: 2000
    });
    
    const cv = response.choices[0].message.content;
    console.log('[AI CV] CV generated successfully');
    
    return cv;
    
  } catch (error) {
    console.error('[AI CV ERROR]', error.message);
    throw new Error('Kunne ikke generere CV');
  }
}

/**
 * Generer profesjonelt søknadsbrev
 * @param {Object} job - Jobb-objekt
 * @param {Object} profile - Kandidat-profil
 * @returns {Promise<string>} Generert søknadsbrev
 */
async function generateCoverLetter(job, profile) {
  console.log('[AI COVER LETTER] Generating cover letter...');
  
  try {
    const response = await openai.chat.completions.create({
      model: config.HACKATHON_MODEL,
      messages: [
        {
          role: 'system',
          content: 'Du er en ekspert på norske søknadsbrev. Skriv BARE søknadsbrevet. INGEN innledning, INGEN forklaringer, INGEN tips. Bruk kandidatens faktiske navn.'
        },
        {
          role: 'user',
          content: `Skriv et profesjonelt norsk søknadsbrev for:

KANDIDAT:
Navn: ${profile.name}
E-post: ${profile.email}
Telefon: ${profile.phone || 'Ikke oppgitt'}
Utdanning: ${profile.education}
Interesser: ${profile.interests}
Erfaring: ${profile.experience || 'Nyutdannet/begrenset erfaring'}

SØKER PÅ: ${job.title} hos ${job.company}

KRAV:
- Bruk kandidatens FAKTISKE navn (${profile.name}), IKKE "[Ditt Navn]"
- INGEN innledning som "Her er et utkast..."
- INGEN *** eller markdown-formatering
- INGEN tips eller forklaringer etterpå
- Bare rent, ferdig søknadsbrev
- Start med tittel: "Søknad - ${job.title}"
- 200-300 ord
- Profesjonell, personlig tone
- Avslutt med "Med vennlig hilsen, ${profile.name}"
- Norsk format
- Tilpass til jobben og bedriften`
        }
      ],
      temperature: 0.8,
      max_tokens: 1500
    });
    
    const coverLetter = response.choices[0].message.content;
    console.log('[AI COVER LETTER] Cover letter generated successfully');
    
    return coverLetter;
    
  } catch (error) {
    console.error('[AI COVER LETTER ERROR]', error.message);
    throw new Error('Kunne ikke generere søknadsbrev');
  }
}

module.exports = {
  findBestMatch,
  generateCV,
  generateCoverLetter
};
