// Janus Forecast Model - Frontend Application

const API_BASE = '/api';
let isFirstLoad = true;

// DOM Elements
const alertsSection = document.getElementById('alerts-section');
const alertsHeader = document.getElementById('alerts-header');
const alertsContainer = document.getElementById('alerts-container');
const alertsCount = document.getElementById('alerts-count');
const schoolDelayContainer = document.getElementById('school-delay-container');
const currentContainer = document.getElementById('current-container');
const hourlyContainer = document.getElementById('hourly-container');
const forecastContainer = document.getElementById('forecast-container');

// Initialize
async function init() {
  await refreshAllData();

  // Alerts collapsible toggle
  alertsHeader.addEventListener('click', toggleAlerts);

  // Forecast collapsible toggle
  const forecastToggle = document.querySelector('.forecast .section-toggle');
  if (forecastToggle) {
    forecastToggle.addEventListener('click', () => {
      forecastToggle.classList.toggle('collapsed');
      forecastContainer.classList.toggle('collapsed');
    });
  }

  // Auto-refresh every 10 minutes
  setInterval(refreshAllData, 600000);
}

// Play full-screen intro animation based on weather
function playIntroAnimation(weatherType) {
  // Create fullscreen overlay
  const overlay = document.createElement('div');
  overlay.className = 'intro-weather-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  document.body.appendChild(overlay);

  // Spawn particles based on weather
  if (weatherType === 'snow') {
    for (let i = 0; i < 50; i++) {
      const flake = document.createElement('div');
      flake.className = 'intro-snowflake';
      flake.style.left = Math.random() * 100 + 'vw';
      flake.style.animationDelay = Math.random() * 2 + 's';
      flake.style.animationDuration = (2 + Math.random() * 2) + 's';
      flake.style.fontSize = (12 + Math.random() * 16) + 'px';
      flake.textContent = '❄';
      overlay.appendChild(flake);
    }
  } else if (weatherType === 'rain') {
    for (let i = 0; i < 80; i++) {
      const drop = document.createElement('div');
      drop.className = 'intro-raindrop';
      drop.style.left = Math.random() * 100 + 'vw';
      drop.style.animationDelay = Math.random() * 1.5 + 's';
      drop.style.animationDuration = (0.4 + Math.random() * 0.3) + 's';
      overlay.appendChild(drop);
    }
  } else if (weatherType === 'clear') {
    const sunburst = document.createElement('div');
    sunburst.className = 'intro-sunburst';
    overlay.appendChild(sunburst);
  } else if (weatherType === 'cloudy') {
    for (let i = 0; i < 5; i++) {
      const cloud = document.createElement('div');
      cloud.className = 'intro-cloud';
      cloud.style.top = (10 + Math.random() * 60) + 'vh';
      cloud.style.animationDelay = i * 0.3 + 's';
      cloud.style.transform = `scale(${0.6 + Math.random() * 0.8})`;
      overlay.appendChild(cloud);
    }
  } else if (weatherType === 'fog') {
    for (let i = 0; i < 4; i++) {
      const fog = document.createElement('div');
      fog.className = 'intro-fog';
      fog.style.top = (i * 25) + 'vh';
      fog.style.animationDelay = i * 0.2 + 's';
      overlay.appendChild(fog);
    }
  }

  // Fade out and remove after animation
  setTimeout(() => {
    overlay.classList.add('fade-out');
    setTimeout(() => overlay.remove(), 800);
  }, 2500);
}

// Toggle alerts section expanded/collapsed
function toggleAlerts() {
  alertsHeader.classList.toggle('collapsed');
  alertsContainer.classList.toggle('collapsed');
}

// Refresh all weather data
async function refreshAllData() {
  const location = 'indiana';

  // Load all data in parallel
  await Promise.all([
    loadCurrentConditions(location),
    loadHourlyForecast(location),
    loadForecast(location),
    loadAlerts(),
    loadSchoolDelay()
  ]);
}

// Load current conditions
async function loadCurrentConditions(location) {
  currentContainer.innerHTML = '<p>Loading current conditions...</p>';
  currentContainer.classList.add('loading');

  try {
    const response = await fetch(`${API_BASE}/weather/current?location=${location}`);
    if (!response.ok) throw new Error('Failed to fetch current conditions');

    const data = await response.json();
    currentContainer.classList.remove('loading');
    renderCurrentConditions(data);
  } catch (error) {
    console.error('Error loading current conditions:', error);
    currentContainer.classList.remove('loading');
    currentContainer.innerHTML = `<div class="error">Unable to load current conditions. Please try again.</div>`;
  }
}

// Render current conditions
function renderCurrentConditions(data) {
  const windDir = getWindDirection(data.windDirection);
  const updated = new Date(data.timestamp).toLocaleString();
  const weatherType = getWeatherType(data.description);

  currentContainer.innerHTML = `
    <div class="current-container" data-weather="${weatherType}">
      <div class="weather-effects" aria-hidden="true"></div>
      <div class="current-main">
        ${data.icon ? `<img src="${data.icon}" alt="${data.description}" class="current-icon">` : ''}
        <div>
          <div class="current-temp">
            ${data.temperature.fahrenheit !== null ? data.temperature.fahrenheit : '--'}<span class="unit">°F</span>
          </div>
          <div class="current-desc">${data.description || 'No data'}</div>
        </div>
      </div>
      <div class="current-details">
        <div class="detail-item">
          <div class="label">Humidity</div>
          <div class="value">${data.humidity !== null ? Math.round(data.humidity) + '%' : '--'}</div>
        </div>
        <div class="detail-item">
          <div class="label">Wind</div>
          <div class="value">${data.windSpeed.mph !== null ? data.windSpeed.mph + ' mph ' + windDir : '--'}</div>
        </div>
        <div class="detail-item">
          <div class="label">Dewpoint</div>
          <div class="value">${data.dewpoint.fahrenheit !== null ? data.dewpoint.fahrenheit + '°F' : '--'}</div>
        </div>
        <div class="detail-item">
          <div class="label">Visibility</div>
          <div class="value">${data.visibility !== null ? Math.round(data.visibility / 1609.34) + ' mi' : '--'}</div>
        </div>
      </div>
      <div class="current-meta">
        Station: ${data.station}<br>
        Updated: ${updated}
      </div>
    </div>
  `;

  // Spawn weather particles in the container
  spawnWeatherEffects(weatherType);

  // Play intro animation on first load
  if (isFirstLoad) {
    isFirstLoad = false;
    playIntroAnimation(weatherType);
  }
}

// Determine weather type from description
function getWeatherType(description) {
  if (!description) return 'clear';
  const desc = description.toLowerCase();

  if (desc.includes('snow') || desc.includes('flurr')) return 'snow';
  if (desc.includes('rain') || desc.includes('drizzle') || desc.includes('shower')) return 'rain';
  if (desc.includes('fog') || desc.includes('mist') || desc.includes('haze')) return 'fog';
  if (desc.includes('cloud') || desc.includes('overcast')) return 'cloudy';
  if (desc.includes('sun') || desc.includes('clear')) return 'clear';
  return 'clear';
}

// Spawn weather effect particles
function spawnWeatherEffects(weatherType) {
  const container = document.querySelector('.weather-effects');
  if (!container) return;

  container.innerHTML = '';

  if (weatherType === 'snow') {
    // Spawn 15 snowflakes
    for (let i = 0; i < 15; i++) {
      const flake = document.createElement('div');
      flake.className = 'snowflake';
      flake.style.left = Math.random() * 100 + '%';
      flake.style.animationDelay = Math.random() * 5 + 's';
      flake.style.animationDuration = (4 + Math.random() * 4) + 's';
      flake.style.opacity = 0.3 + Math.random() * 0.4;
      flake.style.fontSize = (8 + Math.random() * 8) + 'px';
      flake.textContent = '❄';
      container.appendChild(flake);
    }
  } else if (weatherType === 'rain') {
    // Spawn 20 rain drops
    for (let i = 0; i < 20; i++) {
      const drop = document.createElement('div');
      drop.className = 'raindrop';
      drop.style.left = Math.random() * 100 + '%';
      drop.style.animationDelay = Math.random() * 2 + 's';
      drop.style.animationDuration = (0.5 + Math.random() * 0.5) + 's';
      drop.style.opacity = 0.2 + Math.random() * 0.3;
      container.appendChild(drop);
    }
  } else if (weatherType === 'fog') {
    // Add fog layers
    for (let i = 0; i < 3; i++) {
      const fog = document.createElement('div');
      fog.className = 'fog-layer';
      fog.style.animationDelay = i * 2 + 's';
      fog.style.top = (20 + i * 25) + '%';
      container.appendChild(fog);
    }
  } else if (weatherType === 'clear') {
    // Add sun glow and rays
    const sunGlow = document.createElement('div');
    sunGlow.className = 'sun-glow';
    container.appendChild(sunGlow);

    // Add rotating rays
    const sunRays = document.createElement('div');
    sunRays.className = 'sun-rays';
    for (let i = 0; i < 8; i++) {
      const ray = document.createElement('div');
      ray.className = 'sun-ray';
      ray.style.transform = `rotate(${i * 45}deg)`;
      sunRays.appendChild(ray);
    }
    container.appendChild(sunRays);
  } else if (weatherType === 'cloudy') {
    // Add drifting clouds
    for (let i = 0; i < 3; i++) {
      const cloud = document.createElement('div');
      cloud.className = 'cloud';
      cloud.style.top = (15 + i * 30) + '%';
      cloud.style.animationDelay = i * 3 + 's';
      cloud.style.opacity = 0.08 + Math.random() * 0.06;
      container.appendChild(cloud);
    }
  }
}

// Load hourly forecast
async function loadHourlyForecast(location) {
  hourlyContainer.innerHTML = '<p>Loading hourly forecast...</p>';
  hourlyContainer.classList.add('loading');

  try {
    const response = await fetch(`${API_BASE}/weather/hourly?location=${location}`);
    if (!response.ok) throw new Error('Failed to fetch hourly forecast');

    const data = await response.json();
    hourlyContainer.classList.remove('loading');
    renderHourlyForecast(data);
  } catch (error) {
    console.error('Error loading hourly forecast:', error);
    hourlyContainer.classList.remove('loading');
    hourlyContainer.innerHTML = `<div class="error">Unable to load hourly forecast. Please try again.</div>`;
  }
}

// Render hourly forecast
function renderHourlyForecast(data) {
  // Show next 24 hours
  const periods = data.periods.slice(0, 24);

  hourlyContainer.innerHTML = periods.map(period => {
    const time = new Date(period.startTime);
    const hour = time.getHours();
    const displayTime = hour === 0 ? '12 AM' :
                        hour < 12 ? `${hour} AM` :
                        hour === 12 ? '12 PM' :
                        `${hour - 12} PM`;

    return `
      <div class="hourly-item">
        <div class="time">${displayTime}</div>
        <img src="${period.icon}" alt="${period.shortForecast}" class="icon">
        <div class="temp">${period.temperature}°</div>
        ${period.probabilityOfPrecipitation > 0 ?
          `<div class="precip">${period.probabilityOfPrecipitation}%</div>` : ''}
      </div>
    `;
  }).join('');
}

// Load 7-day forecast
async function loadForecast(location) {
  forecastContainer.innerHTML = '<p>Loading forecast...</p>';
  forecastContainer.classList.add('loading');

  try {
    const response = await fetch(`${API_BASE}/weather/forecast?location=${location}`);
    if (!response.ok) throw new Error('Failed to fetch forecast');

    const data = await response.json();
    forecastContainer.classList.remove('loading');
    renderForecast(data);
  } catch (error) {
    console.error('Error loading forecast:', error);
    forecastContainer.classList.remove('loading');
    forecastContainer.innerHTML = `<div class="error">Unable to load forecast. Please try again.</div>`;
  }
}

// Render 7-day forecast
function renderForecast(data) {
  forecastContainer.innerHTML = `
    <div class="forecast-grid">
      ${data.periods.map(period => {
        const date = new Date(period.startTime);
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return `
        <div class="forecast-item">
          <div class="day">${period.name}<span class="date">${dateStr}</span></div>
          <img src="${period.icon}" alt="${period.shortForecast}" class="icon">
          <div class="desc">${period.shortForecast}</div>
          <div class="temp">${period.temperature}°${period.temperatureUnit}</div>
        </div>`;
      }).join('')}
    </div>
  `;
}

// Load alerts
async function loadAlerts() {
  try {
    const response = await fetch(`${API_BASE}/alerts`);
    if (!response.ok) throw new Error('Failed to fetch alerts');

    const data = await response.json();
    renderAlerts(data);
  } catch (error) {
    console.error('Error loading alerts:', error);
    alertsSection.classList.add('hidden');
  }
}

// Render alerts
function renderAlerts(data) {
  if (data.count === 0) {
    alertsSection.classList.add('hidden');
    alertsCount.textContent = '';
    return;
  }

  alertsSection.classList.remove('hidden');
  alertsCount.textContent = data.count;
  alertsContainer.innerHTML = data.alerts.map(alert => `
    <div class="alert-item">
      <h3>${alert.event}</h3>
      <p><strong>${alert.headline}</strong></p>
      ${alert.instruction ? `<p>${alert.instruction}</p>` : ''}
      <p><small>In effect until: ${new Date(alert.ends || alert.expires).toLocaleString()}</small></p>
    </div>
  `).join('');
}

// Load school delay prediction
async function loadSchoolDelay() {
  schoolDelayContainer.innerHTML = '<p>Analyzing weather conditions...</p>';
  schoolDelayContainer.classList.add('loading');

  try {
    const response = await fetch(`${API_BASE}/schools/delay`);
    if (!response.ok) throw new Error('Failed to fetch school delay prediction');

    const data = await response.json();
    schoolDelayContainer.classList.remove('loading');
    renderSchoolDelay(data);
  } catch (error) {
    console.error('Error loading school delay:', error);
    schoolDelayContainer.classList.remove('loading');
    schoolDelayContainer.innerHTML = `<div class="error">Unable to load school delay prediction.</div>`;
  }
}

// Render school delay prediction
function renderSchoolDelay(data) {
  const statusLabels = {
    minimal: 'Normal Operations Expected',
    low: 'Low Risk of Delays',
    moderate: 'Moderate Risk of Delays',
    high: 'High Risk of Delay/Closure',
    unknown: 'Prediction Unavailable'
  };

  // The server names both dates, in Eastern time: today, and the school day
  // being forecast (the next day school is in session, which skips weekends
  // and breaks, so Friday's forecast is for Monday). Using the viewer's own
  // clock here would mislabel the cards for anyone in another time zone.
  const todayIso = data.today || localIsoDate(new Date());
  const calendarDay = iso => new Date(iso + 'T12:00:00');
  const targetDay = data.targetDate ? calendarDay(data.targetDate) : new Date(Date.now() + 86400000);
  const forecastDate = targetDay.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const targetRowLabel = (data.targetLabel || 'Tomorrow').toUpperCase();

  // Determine which probability is higher for styling
  const primaryType = data.closureProbability > data.delayProbability ? 'closure' : 'delay';

  // With nothing known about that morning, or once every district has posted,
  // there is no percentage worth showing
  const everyonePosted = data.announcements && data.announcements.total === data.announcements.of;
  const percent = value => (data.noData || everyonePosted ? '&ndash;' : `${value}%`);

  // Districts that have already posted for the forecast morning come first:
  // the headline must not promise a normal day above their announcements.
  let headline = statusLabels[data.status] || data.status;
  let headlineClass = data.status;
  let recommendation = data.recommendation;
  if (data.announcements) {
    const a = data.announcements;
    const when = data.targetLabel === 'This morning' ? 'this morning'
      : data.targetLabel === 'Tomorrow' ? 'tomorrow' : (data.targetLabel || 'the next school day');
    const posted = [
      a.closures ? `${a.closures} ${a.closures === 1 ? 'closure' : 'closures'}` : '',
      a.delays ? `${a.delays} ${a.delays === 1 ? 'delay' : 'delays'}` : ''
    ].filter(Boolean).join(' and ');
    headline = `${a.total} of ${a.of} districts ${a.noSchool ? 'with school ' : ''}have posted for ${when}`;
    headlineClass = a.closures > 0 ? 'high' : 'moderate';
    recommendation = `Posted so far: ${posted}. See each district below.` +
      (a.total < a.of ? ' The percentages are the weather forecast for districts that have not posted.' : '');
  }

  schoolDelayContainer.innerHTML = `
    <div class="delay-date">Forecast for ${forecastDate}</div>
    <div class="delay-status">
      <div class="delay-probabilities">
        <div class="delay-probability ${primaryType === 'delay' ? data.status : 'secondary'}">
          <div class="percentage">${percent(data.delayProbability)}</div>
          <div class="label">Delay</div>
        </div>
        <div class="delay-probability ${primaryType === 'closure' ? data.status : 'secondary'}">
          <div class="percentage">${percent(data.closureProbability)}</div>
          <div class="label">Closure</div>
        </div>
      </div>
      <div class="delay-info">
        <div class="status-label ${headlineClass}">${headline}</div>
        <div class="recommendation">${recommendation}</div>
        ${data.notice ? `<div class="recommendation">${data.notice}</div>` : ''}
      </div>
    </div>

    <div class="delay-factors">
      <h4 class="collapsible-header section-toggle collapsed" data-target="factors-content">
        <span class="caret factors-caret"></span>
        Contributing Factors
        <span class="factor-count">${data.factors?.length || 0}</span>
      </h4>
      <div id="factors-content" class="collapsible-content section-content collapsed">
        <p class="factors-explanation">Listed strongest first. Each number is what that factor adds on top of the ones above it.</p>
        ${data.factors && data.factors.length > 0 ? `
          <ul>
            ${data.factors.map(f => `
              <li>
                <span>${f.factor}</span>
                <span class="impact">${f.impact >= 0 ? '+' : ''}${f.impact}%</span>
              </li>
            `).join('')}
          </ul>
        ` : `<p class="no-factors">${data.noData ? 'No forecast is available for this day yet' : 'No significant weather factors detected'}</p>`}
      </div>
    </div>

    ${data.historicalMatch ? `
      <div class="historical-match">
        <h4 class="collapsible-header section-toggle collapsed" data-target="historical-content">
          <span class="caret historical-caret"></span>
          Today's Historical Pattern
          <span class="match-count">${data.historicalMatch.matchCount} matches</span>
        </h4>
        <div id="historical-content" class="collapsible-content section-content collapsed">
          <p>Of the <strong>${data.historicalMatch.matchCount}</strong> most similar days on record: <strong>${data.historicalMatch.closedCount}</strong> resulted in closures, <strong>${data.historicalMatch.delayCount}</strong> in delays. Records before 2026 only list days with a disruption, so this guides delay-versus-closure rather than the overall odds.</p>
          <div class="past-matches">
            ${data.historicalMatch.topMatches.map(m => `
              <div class="past-match-item">
                <span class="past-school">${m.school}</span>
                <span class="past-date">${new Date(m.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                <span class="past-type">${m.type}</span>
                <span class="past-conditions">${m.temperature}°F / Feels ${m.feelsLike}°F${m.snowfall > 0 ? ` / ${m.snowfall}" snow` : ''}</span>
                <span class="past-status ${m.status}">${m.status.charAt(0).toUpperCase() + m.status.slice(1)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    ` : ''}


    <div class="delay-schools">
      ${data.schools.map(s => {
        const riskTierLabel = getRiskTierLabel(s.riskTier);
        const shortDate = iso => calendarDay(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase();

        // The district's page says which day a posted delay or closure is for.
        // "Open" just means nothing is posted, which describes today.
        const postedForAnotherDay = s.statusDate && s.statusDate !== todayIso && s.currentStatus !== 'open';
        const statusRowLabel = postedForAnotherDay ? shortDate(s.statusDate) : `TODAY ${shortDate(todayIso)}`;

        // On a weekend, a holiday or the district's own day off, "nothing posted"
        // does not mean school is open
        const noSchoolToday = (data.todayNoSchool || s.noSchoolToday) && s.currentStatus === 'open';
        const statusClass = noSchoolToday ? 'status-unknown' : getStatusClass(s.currentStatus);
        const statusLabel = noSchoolToday ? 'No school' : getStatusLabel(s.currentStatus);

        return `
          <div class="school-card">
            <a href="${s.website}" target="_blank" class="school-name">${s.shortName}</a>
            <div class="school-row today-row">
              <span class="row-label">${statusRowLabel}:</span>
              <span class="school-current-status ${statusClass}">${statusLabel}</span>
            </div>
            <div class="school-row tomorrow-row">
              <span class="row-label">${targetRowLabel}:</span>
              ${s.noSchoolTarget ? `
                <span class="school-current-status status-unknown" title="${s.noSchoolTarget}">No school</span>
              ` : s.announced ? `
                <span class="school-current-status ${getStatusClass(s.announced)}">Announced: ${getStatusLabel(s.announced)}</span>
              ` : data.noData ? `
                <span class="school-current-status status-unknown">No forecast yet</span>
              ` : `
                <span class="school-prob delay">${s.delayProbability}% delay</span>
                <span class="school-prob closure">${s.closureProbability}% closure</span>
                <span class="school-risk-tier ${s.riskTier}">${riskTierLabel}</span>
              `}
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <div class="prediction-accuracy">
      ${renderSelfAudit(data.predictionAccuracy)}
    </div>

    <p class="delay-disclaimer">${data.disclaimer}</p>
  `;

  // Attach click handlers for collapsible sections
  attachSectionToggles();
}

// YYYY-MM-DD for a date in the viewer's own time zone
function localIsoDate(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// One-line scorecard: disruptions caught and false alarms. Each count is one
// district on one school day.
function describeScore(score) {
  const caught = score.disruptions > 0
    ? `caught ${score.caught} of ${score.disruptions} delays/closures`
    : 'no delays or closures yet';
  const alarms = `${score.falseAlarms} false alarm${score.falseAlarms === 1 ? '' : 's'}`;
  return `${caught} &middot; ${alarms}`;
}

// Self-audit. Schools are open on most days, so "percent correct" would look
// excellent for a forecast that never predicts anything. What matters is how
// many disruptions were called ahead of time and how many calls were wrong.
function renderSelfAudit(audit) {
  if (!audit || audit.status !== 'active' || (!audit.current && !audit.previous)) {
    return `
      <div class="accuracy-header">
        <span class="accuracy-label">Self-Audit:</span>
        <span class="accuracy-collecting">Collecting prediction data&hellip;</span>
      </div>
      <div class="accuracy-detail">Results will appear after predictions are verified against actual outcomes.</div>
    `;
  }

  const sinceDate = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const shortDate = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const current = audit.current;
  const previous = audit.previous;

  let headline;
  let detail;
  let barWidth = null;
  if (current && current.disruptions > 0) {
    headline = `${current.caught} of ${current.disruptions} caught`;
    detail = `Since ${sinceDate(current.since)}: ${describeScore(current)} across ${current.scored} district school days`;
    barWidth = current.hitRate;
  } else if (current) {
    headline = 'Tracking';
    detail = `Current model since ${sinceDate(current.since)}: ${describeScore(current)} across ${current.scored} district school days`;
  } else {
    headline = 'New model';
    detail = 'The current model has no verified predictions yet.';
  }

  return `
    <div class="accuracy-header">
      <span class="accuracy-label">Self-Audit:</span>
      <span class="${current && current.disruptions > 0 ? 'accuracy-value' : 'accuracy-collecting'}">${headline}</span>
    </div>
    <div class="accuracy-detail">${detail}</div>
    ${current && current.setAside > 0 ? `<div class="accuracy-detail">Not scored: ${current.setAside} closure${current.setAside === 1 ? '' : 's'} or delay${current.setAside === 1 ? '' : 's'} judged unrelated to weather (${current.setAsideDates.map(shortDate).join(', ')})</div>` : ''}
    ${previous ? `<div class="accuracy-detail">Previous model (${sinceDate(previous.since)} &ndash; ${sinceDate(previous.through)}): ${describeScore(previous)}</div>` : ''}
    ${barWidth !== null ? `
      <div class="accuracy-bar-container">
        <div class="accuracy-bar" style="width: ${barWidth}%"></div>
      </div>
    ` : ''}
  `;
}

// Attach toggle handlers for collapsible sections
function attachSectionToggles() {
  const toggles = schoolDelayContainer.querySelectorAll('.section-toggle');
  toggles.forEach(toggle => {
    toggle.addEventListener('click', () => {
      const targetId = toggle.getAttribute('data-target');
      const content = document.getElementById(targetId);
      if (content) {
        toggle.classList.toggle('collapsed');
        content.classList.toggle('collapsed');
      }
    });
  });
}

// Helper: Convert wind direction degrees to cardinal
function getWindDirection(degrees) {
  if (degrees === null || degrees === undefined) return '';

  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
                      'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(degrees / 22.5) % 16;
  return directions[index];
}

// Helper: Get CSS class for school status
function getStatusClass(status) {
  switch (status) {
    case 'open': return 'status-open';
    case 'closed': return 'status-closed';
    case '2-hour delay':
    case 'delayed': return 'status-delayed';
    case 'early dismissal': return 'status-early';
    case 'flexible instruction':
    case 'flexible instruction day': return 'status-flexible';
    default: return 'status-unknown';
  }
}

// Helper: Get display label for school status
function getStatusLabel(status) {
  switch (status) {
    case 'open': return 'Open';
    case 'closed': return 'Closed';
    case '2-hour delay': return '2-Hour Delay';
    case 'delayed': return 'Delayed';
    case 'early dismissal': return 'Early Dismissal';
    case 'flexible instruction':
    case 'flexible instruction day': return 'Flexible Instruction';
    default: return 'Checking...';
  }
}

// Helper: Get display label for risk tier
function getRiskTierLabel(tier) {
  switch (tier) {
    case 'high': return 'High Risk';
    case 'moderate': return 'Moderate';
    case 'low': return 'Low Risk';
    case 'minimal': return 'Minimal';
    default: return '';
  }
}

// Start the app
init();
