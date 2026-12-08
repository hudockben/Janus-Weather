const { getWeeklyForecast } = require('../_lib/weeklyForecast');
const { tolerateBrokenCalendar } = require('../_lib/schoolCalendar');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');

  try {
    // A typo in the days-off file must not take the week off the page
    tolerateBrokenCalendar();

    const data = await getWeeklyForecast({ refresh: req.query?.refresh === 'true' });
    res.setHeader('Cache-Control', 's-maxage=600');
    res.json(data);
  } catch (error) {
    console.error('Error generating weekly forecast:', error);

    // 503 when NWS could not be reached, with each request that failed and
    // why; not cached, so the next request tries again
    res.setHeader('Cache-Control', 'no-store');
    res.status(error.status || 500).json({ error: error.message, sources: error.sources });
  }
};
