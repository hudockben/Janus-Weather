const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchForecastInputs } = require('../api/_lib/schoolForecast');
const { INDIANA_COUNTY_SCHOOLS } = require('../api/_lib/schoolDelay');

// Answer the NWS API locally: `answer(url)` returns a JSON body, or null for an
// error response. Every URL requested is recorded.
async function withNws(answer, run) {
  const realFetch = global.fetch;
  const requested = [];
  global.fetch = async url => {
    requested.push(String(url));
    const body = answer(String(url));
    if (body === null) return { ok: false, status: 503, statusText: 'staged outage', json: async () => ({}) };
    return { ok: true, status: 200, statusText: 'OK', json: async () => body };
  };
  try {
    return await run(requested);
  } finally {
    global.fetch = realFetch;
  }
}

// Each district's point gets its own grid, holding a snow amount that names it
const snowFor = code => 10 * (INDIANA_COUNTY_SCHOOLS.findIndex(school => school.code === code) + 1);
function districtGrids(url) {
  const point = INDIANA_COUNTY_SCHOOLS.find(school => url.includes(`/points/${school.lat},${school.lon}`));
  if (point) {
    return { properties: { forecastGridData: `https://api.weather.gov/gridpoints/PBZ/${point.code}`, observationStations: 'https://api.weather.gov/stations-list' } };
  }
  const grid = /\/gridpoints\/PBZ\/([A-Z]+)$/.exec(url);
  if (grid) {
    return {
      properties: {
        updateTime: '2030-01-14T20:00:00+00:00',
        snowfallAmount: { uom: 'wmoUnit:mm', values: [{ validTime: '2030-01-15T00:00:00+00:00/PT6H', value: snowFor(grid[1]) }] }
      }
    };
  }
  return undefined;
}

test('each district gets the grid for its own point', async () => {
  await withNws(url => districtGrids(url) ?? null, async () => {
    const inputs = await fetchForecastInputs();
    for (const school of INDIANA_COUNTY_SCHOOLS) {
      assert.ok(inputs.grids[school.code], school.code);
      const mm = inputs.grids[school.code].series.snowfallAmount[0].value * 25.4;
      assert.ok(Math.abs(mm - snowFor(school.code)) < 1e-9, school.code);
    }
  });
});

test('a failed alert request is reported as unavailable, never as "no alerts"', async () => {
  // The grids answer; the alert feed does not
  await withNws(url => (url.includes('/alerts') ? null : districtGrids(url) ?? null), async () => {
    const inputs = await fetchForecastInputs();
    assert.equal(inputs.alertsAvailable, false);
    assert.deepEqual(inputs.alerts, []);
    assert.ok(inputs.errors.some(error => error.type === 'alerts_fetch'));
  });

  // The alert feed answers with nothing in force: that is "no alerts"
  await withNws(url => (url.includes('/alerts') ? { features: [] } : districtGrids(url) ?? null), async () => {
    const inputs = await fetchForecastInputs();
    assert.equal(inputs.alertsAvailable, true);
    assert.deepEqual(inputs.alertTimeline, []);
  });
});
