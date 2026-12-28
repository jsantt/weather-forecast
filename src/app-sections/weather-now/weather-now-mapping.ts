import type {
  Forecast,
  ForecastHour,
} from '../../backend-calls/forecast-data/forecast-data.ts';

const HOURS_TO_DISPLAY = 5;
const MINUTES_BEFORE_SKIP = 10;
const MILLISECONDS_PER_MINUTE = 60_000;

function mapWeatherNowHours(
  forecast: Forecast,
  now: Date = new Date()
): ForecastHour[] {
  const futureHours = forecast.days
    .flatMap((day) => day.hours)
    .filter(
      (hour) =>
        Number.isFinite(hour.time.getTime()) && hour.time.getTime() > now.getTime()
    )
    .sort((first, second) => first.time.getTime() - second.time.getTime());
  const nextHour = futureHours[0];

  if (nextHour === undefined) {
    return [];
  }

  const minutesUntilNextHour =
    (nextHour.time.getTime() - now.getTime()) / MILLISECONDS_PER_MINUTE;
  const firstHourIndex =
    minutesUntilNextHour < MINUTES_BEFORE_SKIP ? 1 : 0;

  return futureHours.slice(
    firstHourIndex,
    firstHourIndex + HOURS_TO_DISPLAY
  );
}

export { mapWeatherNowHours };
