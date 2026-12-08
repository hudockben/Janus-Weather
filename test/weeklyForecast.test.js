const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

// This file's forecast copies go to a folder of their own, not the real copy
process.env.TMPDIR = fs.mkdtempSync(path.join(os.tmpdir(), 'janus-weekly-test-'));

const {
  generateWeeklyForecast, getWeeklyForecast, loadWeeklyForecast, getWeekStartDate, WEEKLY_FORECAST_PATH
} = require('../api/_lib/weeklyForecast');
const weeklyHandler = require('../api/weather/weekly');
const { makeGrid, makeInputs, HOUR } = require('./helpers');

// Wednesday 16 January 2030, 10 AM Eastern
const NOW = new Date('2030-01-16T15:00:00Z');
const THIS_WEEK = '2030-01-14';

// What fetchForecastInputs gives back when no NWS request got through
const OUTAGE_ERRORS = [
  { type: 'forecast_fetch', message: 'HTTP 403 Forbidden: Access Denied (/points/40.6215,-79.1525, 3 tries)' },
  { type: 'grid_fetch_IASD', message: 'fetch failed: read ECONNRESET (/points/40.6215,-79.1525, 3 tries)' }
];
const outage = async () => ({ ...makeInputs(), alertsAvailable: false, errors: OUTAGE_ERRORS });

// Thursday's forecast, as fetchForecastInputs gives it
function thursday() {
  const period = (startTime, isDaytime, temperature) => ({
    name: isDaytime ? 'Thursday' : 'Wednesday Night', startTime, isDaytime, temperature,
    temperatureUnit: 'F', windSpeed: '5 to 10 mph', windDirection: 'W',
    shortForecast: isDaytime ? 'Mostly Sunny' : 'Mostly Clear', detailedForecast: ''
  });
  return makeInputs({
    grid: makeGrid('2030-01-17', { snow: [0, 0, 0, 0], temperature: [20, 21, 22, 24, 26] }),
    forecast: {
      periods: [
        period('2030-01-16T18:00:00-05:00', false, 19),
        period('2030-01-17T06:00:00-05:00', true, 31)
      ]
    }
  });
}

function keepCopy(copy) {
  fs.writeFileSync(WEEKLY_FORECAST_PATH, JSON.stringify(copy));
}

function copyMade(hoursAgo, weekOf = THIS_WEEK) {
  return {
    generatedAt: new Date(NOW.getTime() - hoursAgo * HOUR).toISOString(),
    location: 'Indiana County, PA',
    weekOf,
    days: [{ day: 'Thursday', date: '2030-01-17', forecast: 'Mostly Sunny' }]
  };
}

test.beforeEach(() => fs.rmSync(WEEKLY_FORECAST_PATH, { force: true }));

test('an NWS outage is reported with every request that failed, and why', async () => {
  await assert.rejects(generateWeeklyForecast({ now: NOW, fetchInputs: outage }), error => {
    assert.equal(error.status, 503);
    assert.equal(error.message, 'Could not fetch NOAA forecast data (' +
      'forecast_fetch: HTTP 403 Forbidden: Access Denied (/points/40.6215,-79.1525, 3 tries); ' +
      'grid_fetch_IASD: fetch failed: read ECONNRESET (/points/40.6215,-79.1525, 3 tries))');
    assert.deepEqual(error.sources, OUTAGE_ERRORS);
    return true;
  });
});

test('a new forecast is kept, and served for two hours without asking NWS again', async () => {
  assert.equal(getWeekStartDate(NOW), THIS_WEEK);
  let asked = 0;
  const fetchInputs = async () => {
    asked++;
    return thursday();
  };

  const made = await getWeeklyForecast({ now: NOW, fetchInputs });
  assert.equal(asked, 1);
  assert.equal(made.weekOf, THIS_WEEK);
  assert.equal(made.days.find(day => day.date === '2030-01-17').forecast, 'Mostly Sunny');
  assert.deepEqual(loadWeeklyForecast(), made);

  const later = new Date(NOW.getTime() + 1.5 * HOUR);
  assert.deepEqual(await getWeeklyForecast({ now: later, fetchInputs }), made);
  assert.equal(asked, 1);

  // Asked to refresh, it asks NWS whatever the copy's age
  await getWeeklyForecast({ now: later, refresh: true, fetchInputs });
  assert.equal(asked, 2);
});

test('when NWS cannot be reached, this week\'s last copy is served, marked stale', async () => {
  keepCopy(copyMade(5));
  const served = await getWeeklyForecast({ now: NOW, fetchInputs: outage });
  assert.equal(served._stale, true);
  assert.match(served._error, /^Using cached data due to fetch error: Could not fetch NOAA forecast data \(forecast_fetch: HTTP 403/);
  assert.equal(served.generatedAt, copyMade(5).generatedAt);
  assert.deepEqual(served.days, copyMade(5).days);

  // Also when a refresh was asked for
  keepCopy(copyMade(1));
  assert.equal((await getWeeklyForecast({ now: NOW, refresh: true, fetchInputs: outage }))._stale, true);
});

test('last week\'s copy is never served for this week', async () => {
  // Not even when it is less than two hours old (made before Saturday began)
  const saturday = new Date('2030-01-19T05:30:00Z');
  keepCopy({ ...copyMade(0), generatedAt: new Date(saturday.getTime() - HOUR).toISOString() });
  let asked = 0;
  await assert.rejects(getWeeklyForecast({
    now: saturday,
    fetchInputs: async () => {
      asked++;
      return outage();
    }
  }), { status: 503 });
  assert.equal(asked, 1);

  keepCopy(copyMade(30, '2030-01-07'));
  await assert.rejects(getWeeklyForecast({ now: NOW, fetchInputs: outage }), { status: 503 });
});

test('the endpoint answers 503, uncached, with each NWS request that failed', async () => {
  const realFetch = global.fetch;
  global.fetch = async () => {
    throw new TypeError('fetch failed', { cause: Object.assign(new Error('connect ECONNREFUSED 23.0.0.1:443'), { code: 'ECONNREFUSED' }) });
  };
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  const consoleError = console.error;
  console.error = () => {};
  try {
    await weeklyHandler({ query: { refresh: 'true' } }, res);
  } finally {
    global.fetch = realFetch;
    console.error = consoleError;
  }

  assert.equal(res.statusCode, 503);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.headers['Access-Control-Allow-Origin'], '*');
  assert.match(res.body.error, /^Could not fetch NOAA forecast data \(/);
  const forecast = res.body.sources.find(source => source.type === 'forecast_fetch');
  assert.equal(forecast.message, 'fetch failed: connect ECONNREFUSED 23.0.0.1:443 (/points/40.6215,-79.1525, 3 tries)');
  assert.ok(res.body.sources.some(source => source.type === 'grid_fetch_USD'));
});
