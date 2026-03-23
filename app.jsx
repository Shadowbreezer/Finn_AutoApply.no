import React, { useState, useEffect } from 'react';
import './App.css';

const API_URL = 'http://localhost:3001/api';

function App() {
  const [step, setStep] = useState('profile');
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    education: '',
    interests: '',
    experience: '',
    location: 'Oslo'
  });
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [matchScore, setMatchScore] = useState(0);
  const [cv, setCv] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [budget, setBudget] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);

  useEffect(() => {
    fetchBudget();
  }, []);

  const fetchBudget = async () => {
    try {
      const res = await fetch(`${API_URL}/budget`);
      const data = await res.json();
      setBudget(data);
    } catch (error) {
      console.error('Budget fetch error:', error);
    }
  };

  const addLog = (message, type = 'info') => {
    setLogs(prev => [...prev, { 
      message, 
      type, 
      timestamp: new Date().toLocaleTimeString('no-NO') 
    }]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!profile.name || !profile.email || !profile.education || !profile.interests) {
      addLog('Vennligst fyll ut alle obligatoriske felt', 'error');
      return;
    }

    setLoading(true);
    setLogs([]);
    
    try {
      setStep('searching');
      addLog('Søker etter jobber på Finn.no...', 'info');
      
      const searchRes = await fetch(`${API_URL}/search-jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          education: profile.education,
          interests: profile.interests,
          location: profile.location
        })
      });
      
      // Check if response is OK
      if (!searchRes.ok) {
        const errorText = await searchRes.text();
        console.error('Backend error:', errorText);
        throw new Error(`Backend feil (${searchRes.status}). Sjekk at backend kjører!`);
      }
      
      // Try to parse JSON
      let searchData;
      try {
        searchData = await searchRes.json();
      } catch (jsonError) {
        console.error('JSON parse error:', jsonError);
        throw new Error('Backend sendte ugyldig svar. Sjekk backend-terminalen for feil!');
      }
      
      if (!searchData.success || !searchData.jobs || searchData.jobs.length === 0) {
        throw new Error(searchData.message || 'Ingen jobber funnet');
      }
      
      setJobs(searchData.jobs);
      addLog(`Fant ${searchData.jobs.length} jobber!`, 'success');
      
      setStep('matching');
      addLog('Analyserer beste match...', 'info');
      
      const matchRes = await fetch(`${API_URL}/find-match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobs: searchData.jobs, profile })
      });
      
      const matchData = await matchRes.json();
      const bestJob = searchData.jobs[matchData.bestJobIndex];
      
      setSelectedJob(bestJob);
      setMatchScore(matchData.matchScore);
      addLog(`Beste match: ${bestJob.title} (${matchData.matchScore}%)`, 'success');
      
      setStep('generating');
      addLog('Genererer CV og søknadsbrev...', 'info');
      
      const docsRes = await fetch(`${API_URL}/generate-documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job: bestJob, profile })
      });
      
      const docsData = await docsRes.json();
      
      setCv(docsData.cv);
      setCoverLetter(docsData.coverLetter);
      addLog('Dokumenter generert!', 'success');
      
      setStep('submitting');
      addLog('Forsøker automatisk innsending...', 'info');
      
      const submitRes = await fetch(`${API_URL}/submit-application`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: docsData.applicationId,
          jobUrl: bestJob.url
        })
      });
      
      const submitData = await submitRes.json();
      
      setSubmissionResult(submitData);
      
      if (submitData.submitted) {
        addLog('Søknad sendt automatisk!', 'success');
      } else {
        addLog('Manuell innsending påkrevd', 'warning');
      }
      
      setStep('complete');
      fetchBudget();
      
    } catch (error) {
      console.error('Application error:', error);
      addLog(`Feil: ${error.message}`, 'error');
      setStep('profile');
    } finally {
      setLoading(false);
    }
  };

  const downloadCV = () => {
    const blob = new Blob([cv], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CV_${profile.name.replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCoverLetter = () => {
    const blob = new Blob([coverLetter], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Soknad_${selectedJob?.title?.replace(/\s+/g, '_') || 'Jobb'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetApp = () => {
    setStep('profile');
    setJobs([]);
    setSelectedJob(null);
    setMatchScore(0);
    setCv('');
    setCoverLetter('');
    setLogs([]);
    setSubmissionResult(null);
  };

  return (
    <div className="app">
      <header className="header">
        <div className="container">
          <div className="header-content">
            <h1 className="logo">
              <span className="logo-icon">▲</span>
              Finn.no AutoApply
            </h1>
            {budget && (
              <div className="budget-display">
                <div className="budget-label">Budsjett</div>
                <div className="budget-amount">
                  ${budget.remaining || '0.00'} / ${budget.total || '30.00'}
                </div>
                <div className="budget-percentage">
                  {budget.percentage || '0'}% brukt
                </div>
                <div className="budget-bar">
                  <div 
                    className="budget-fill" 
                    style={{ width: `${100 - parseFloat(budget.percentage || 0)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="main">
        <div className="container">
          <div className="grid">
            <div className="column">
              <div className="card">
                <div className="card-header">
                  <h2>Din Profil</h2>
                  <p className="subtitle">AI finner og søker på perfekte jobber for deg</p>
                </div>

                <form onSubmit={handleSubmit} className="form">
                  <div className="form-group">
                    <label>Fullt navn *</label>
                    <input
                      type="text"
                      value={profile.name}
                      onChange={(e) => setProfile({...profile, name: e.target.value})}
                      placeholder="Ola Nordmann"
                      required
                      disabled={loading}
                    />
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label>E-post *</label>
                      <input
                        type="email"
                        value={profile.email}
                        onChange={(e) => setProfile({...profile, email: e.target.value})}
                        placeholder="ola@email.no"
                        required
                        disabled={loading}
                      />
                    </div>
                    <div className="form-group">
                      <label>Telefon</label>
                      <input
                        type="tel"
                        value={profile.phone}
                        onChange={(e) => setProfile({...profile, phone: e.target.value})}
                        placeholder="+47 123 45 678"
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Utdanning *</label>
                    <input
                      type="text"
                      value={profile.education}
                      onChange={(e) => setProfile({...profile, education: e.target.value})}
                      placeholder="Bachelor i Informatikk"
                      required
                      disabled={loading}
                    />
                  </div>

                  <div className="form-group">
                    <label>Interesser & Felt *</label>
                    <textarea
                      value={profile.interests}
                      onChange={(e) => setProfile({...profile, interests: e.target.value})}
                      placeholder="Frontend, React, UX design..."
                      rows="3"
                      required
                      disabled={loading}
                    />
                  </div>

                  <div className="form-group">
                    <label>Erfaring (valgfritt)</label>
                    <textarea
                      value={profile.experience}
                      onChange={(e) => setProfile({...profile, experience: e.target.value})}
                      placeholder="2 år som utvikler..."
                      rows="3"
                      disabled={loading}
                    />
                  </div>

                  <div className="form-group">
                    <label>Lokasjon</label>
                    <input
                      type="text"
                      value={profile.location}
                      onChange={(e) => setProfile({...profile, location: e.target.value})}
                      placeholder="Oslo"
                      disabled={loading}
                    />
                  </div>

                  <button 
                    type="submit" 
                    className="btn-primary"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <span className="spinner" />
                        {step === 'searching' && 'Søker...'}
                        {step === 'matching' && 'Analyserer...'}
                        {step === 'generating' && 'Genererer...'}
                        {step === 'submitting' && 'Sender inn...'}
                      </>
                    ) : (
                      'Start Automatisk Søknad'
                    )}
                  </button>

                  {step === 'complete' && (
                    <button 
                      type="button" 
                      onClick={resetApp}
                      className="btn-secondary"
                    >
                      Søk på ny jobb
                    </button>
                  )}
                </form>
              </div>

              {jobs.length > 0 && (
                <div className="card">
                  <div className="card-header">
                    <h3>Jobber funnet ({jobs.length})</h3>
                  </div>
                  <div className="jobs-list">
                    {jobs.map((job) => (
                      <div 
                        key={job.id} 
                        className={`job-item ${selectedJob?.id === job.id ? 'selected' : ''}`}
                      >
                        <div className="job-header">
                          <h4>{job.title}</h4>
                          {selectedJob?.id === job.id && <span className="badge">Valgt</span>}
                        </div>
                        <p className="job-company">{job.company}</p>
                        <p className="job-location">{job.location}</p>
                        <div className="job-match">
                          Match: {job.matchScore}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="column">
              <div className="card">
                <div className="card-header">
                  <h3>Aktivitetslogg</h3>
                </div>
                <div className="logs">
                  {logs.length === 0 ? (
                    <p className="logs-empty">Klar til å starte...</p>
                  ) : (
                    logs.map((log, idx) => (
                      <div key={idx} className={`log-item log-${log.type}`}>
                        <span className="log-time">{log.timestamp}</span>
                        <span className="log-message">{log.message}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {step === 'complete' && submissionResult && (
                <div className={`card result-card ${submissionResult.submitted ? 'success' : 'warning'}`}>
                  <div className="card-header">
                    <h3>
                      {submissionResult.submitted ? 'Søknad Sendt!' : 'Dokumenter Klare'}
                    </h3>
                  </div>
                  
                  {selectedJob && (
                    <div className="result-job">
                      <h4>{selectedJob.title}</h4>
                      <p>{selectedJob.company}</p>
                      <p className="match-score">Match: {matchScore}%</p>
                    </div>
                  )}

                  <div className="result-actions">
                    {cv && (
                      <button onClick={downloadCV} className="btn-download">
                        Last ned CV
                      </button>
                    )}
                    {coverLetter && (
                      <button onClick={downloadCoverLetter} className="btn-download">
                        Last ned Søknad
                      </button>
                    )}
                    {!submissionResult.submitted && selectedJob && (
                      <a 
                        href={selectedJob.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="btn-external"
                      >
                        Åpne på Finn.no
                      </a>
                    )}
                  </div>

                  <div className="result-message">
                    {submissionResult.message}
                  </div>
                </div>
              )}

              {(cv || coverLetter) && (
                <div className="card">
                  <div className="card-header">
                    <h3>Forhåndsvisning</h3>
                  </div>
                  
                  {cv && (
                    <details className="preview-section">
                      <summary>Vis CV</summary>
                      <pre className="preview-content">{cv}</pre>
                    </details>
                  )}
                  
                  {coverLetter && (
                    <details className="preview-section">
                      <summary>Vis Søknadsbrev</summary>
                      <pre className="preview-content">{coverLetter}</pre>
                    </details>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="footer">
        <div className="container">
          <p>Powered by Hackathon Lite API (Google Gemini) + Finn.no Scraping</p>
        </div>
      </footer>
    </div>
  );
}

export default App;