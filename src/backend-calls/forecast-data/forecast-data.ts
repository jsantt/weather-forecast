import { LitElement } from 'lit';

import {
  getByAttributeValue,
  getTime,
  getTimeAndValuePairs,
  getValue,
  parseLocationName,
  raiseEvent,
  value,
  parseRegion,
} from '../xml-parser.ts';
import {
  dayRainProbability,
  snowAmount,
  totalRain,
  totalSnow,
} from './rain-helper.ts';

import { feelsLike } from '../feels-like.ts';
import { rainType } from './rain-type.ts';
import { customElement, property } from 'lit/decorators.js';
import { LocationCoordinates } from '../../app-sections/forecast-header/station-map.ts';
import { windClassification } from '../../app-sections/weather-days/wind-helper.js';

const ADJUST_FOR_TESTING = false;
const ADJUST_FOR_TESTING_VALUES = {
  temperature: 20,
  wind: 12,
  windGust: 23,
  rain: 1,
};

function getForecastValue(
  value: number,
  property: keyof typeof ADJUST_FOR_TESTING_VALUES
) {
  return ADJUST_FOR_TESTING
    ? value + ADJUST_FOR_TESTING_VALUES[property]
    : value;
}

type ForecastResponse = {
  thunderProbability: HTMLAllCollection;
  humidity: HTMLCollection;
  pressure: HTMLCollection;
  rain: HTMLCollection;
  rainProbability: HTMLCollection;
  smartSymbol: HTMLCollection;
  temperature: HTMLCollection;
  wind: HTMLCollection;
  windDirection: HTMLCollection;
  windGust: HTMLCollection;
};

/**
example data structure:
const forecast: Forecast =
  location: {
    geoid: '840741', name: 'Latokaski', coordinates: '60.1762468,24.6488656', lat: 60.1762468, lon: 24.6488656, region: 'Espoo',
  },
  days: [
    {
      dayMaxFeels: -1,
      dayMaxFeelsVisible: -1,
      dayMaxTemp: 5.18,
      dayMaxTempVisible: 5.12,
      dayMinFeels: -12,
      dayMinFeelsVisible: -12,
      dayMinTemp: -6.04,
      dayMinTempVisible: -6.04,
      hours: [
        {
          humidity: 77.34, time: 1,
        }, ...
      ],
    }, ...
  ],
};
*/
type Forecast = {
  location?: { name: string; coordinates: string };
  days: ForecastDay[];
};

type ForecastDay = {
  dayMinTemp?: number;
  dayMinFeels?: number;
  dayMinTempVisible?: number;
  dayMinFeelsVisible?: number;
  dayMaxTemp?: number;
  dayMaxFeels?: number;
  dayMaxTempVisible?: number;
  dayMaxFeelsVisible?: number;
  dayRainAmount: number;
  dayRainProbability: number;
  daySnowAmount: number;
  dayHighestWindGustHour?: number;
  hours: ForecastHour[];
};

type ForecastHourPartial = {
  thunderProbability: number;
  humidity: number;
  time: Date;
  threeHourWindMax: number;

  threeHourWindMaxGust: number;
  pressure: number;
  rain: number;
  rainProbability: number;
  roundWind: number;

  roundWindGust: number;
  snow: number;
  wind: number;

  windGust: number;
  windRating: number;
  temperature: number;

  windDirection: number;
  feelsLike?: number;
  hour?: number;
};

type ForecastHourOptional = {
  smartSymbol?: number;
  smartSymbolAggregate?: number;
  rainProbabilityAggregate?: number;
  thunderProbabilityAggregate?: number;
  rainType?: string;
  summerTimeStarts?: boolean;
};

type ForecastHour = Required<ForecastHourPartial> & ForecastHourOptional;

/**
 *  Fetches weather forecast from Ilmatieteen laitos API.
 */
@customElement('forecast-data')
class ForecastData extends LitElement {
  @property({ type: Object, reflect: true })
  location?: LocationCoordinates;

  updated(changedProperties: Map<string, any>) {
    changedProperties.forEach((_, propName) => {
      if (propName === 'location' && this.location !== undefined) {
        this._newLocation();
      }
    });
  }

  /**
   * Fetches the data from the backend
   */
  _newLocation() {
    if (!this.location) {
      return;
    }

    this.dispatch('forecast-data.fetching');

    const params = {
      request: 'getFeature',
      storedquery_id:
        'fmi::forecast::edited::weather::scandinavia::point::timevaluepair',
      parameters:
        'Humidity,Temperature,WindDirection,WindSpeedMS,HourlyMaximumGust,Precipitation1h,SmartSymbol,PoP,Pressure,Humidity,ProbabilityThunderstorm',
      starttime: ForecastData._todayFirstHour(),
      endtime: ForecastData._endTime(),
      latlon: this.location.coordinates,
    };
    const queryParams = new URLSearchParams(params).toString();

    fetch(`https://opendata.fmi.fi/wfs?${queryParams}`, {
      headers: {
        'Cache-Control': 'no-cache',
      },
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(
            `Network response was not ok: ${response.status} ${response.statusText}`
          );
        }
        return response.text();
      })
      .then((str) => new window.DOMParser().parseFromString(str, 'text/xml'))
      .then((data) => {
        this._sendNotification(
          ForecastData._parseLocationGeoid(data),
          parseLocationName(data),
          this.location?.coordinates,
          this.location?.lat,
          this.location?.lon,
          parseRegion(data)
        );

        const filteredResponse = ForecastData._filterResponse(data);

        // turn data to json hours
        const hours = ForecastData._toJsonHours(filteredResponse);

        // remove extra hour if autumn day light saving time
        const dstIndex = getDstAutumnIndex(hours);
        if (dstIndex >= 0) {
          hours.splice(dstIndex, 1);
        }

        // add extra hour if spring day light saving time
        const jumpIndex = getDstSpringIndex(hours);

        if (jumpIndex >= 0) {
          const prevHour = hours[jumpIndex];
          hours.splice(jumpIndex + 1, 0, {
            ...prevHour,
            hour: 3,
            time: new Date(prevHour.time.getTime() + 60 * 60 * 1000), // add 1 hour
            summerTimeStarts: true,
          });
        }

        // enrich data here to keep logic inside components simple
        const hourAdded = ForecastData._addFullHour(hours);
        const rainTypeAdded = ForecastData._addRainType(hourAdded);
        const aggregateAdded = ForecastData._addSymbolAggregate(rainTypeAdded);

        const probabilityAggregateAdded = ForecastData._addAggregate(
          aggregateAdded,
          'rainProbability',
          'rainProbabilityAggregate'
        );

        const thunderProbabilityAggregateAdded = ForecastData._addAggregate(
          probabilityAggregateAdded,
          'thunderProbability',
          'thunderProbabilityAggregate'
        );

        const days: ForecastDay[] = ForecastData.splitToDays(
          thunderProbabilityAggregateAdded
        );

        let lastRemoved = [...days];
        const lastDayEvening = days.at(-1)?.hours.at(23)?.temperature;
        if (!lastDayEvening) {
          lastRemoved = days.slice(0, -1);
        }

        const daysWithMinAndMax =
          ForecastData._addDayMaxAndMinTemperatures(lastRemoved);

        const daysWithRainAmount =
          ForecastData._addRainAmount(daysWithMinAndMax);

        const daysWithRainProbability =
          ForecastData._addRainProbability(daysWithRainAmount);

        const daysWithHighestWindGust = ForecastData.addHighestWindGustHour(
          daysWithRainProbability
        );

        const forecast: Forecast = {
          location: undefined,
          days: daysWithHighestWindGust,
        };

        this.dispatch('forecast-data.new-data', forecast);
      })
      .catch((rejected) => {
        raiseEvent(this, 'forecast-data.fetch-error', {
          text: 'Virhe haettaessa ennustetietoja',
        });
        // eslint-disable-next-line no-console
        console.log(`error ${rejected.stack}`);
      })
      .then(() => {
        raiseEvent(this, 'forecast-data.fetch-done', {
          text: 'Fetch data done',
        });
      });
  }

  private static splitToDays(smartSymbolAggregateAdded: ForecastHour[]) {
    let dayIndex: number = -1;
    const days: ForecastDay[] = [];
    smartSymbolAggregateAdded.forEach((hour) => {
      if (hour.hour <= 1) {
        dayIndex++;
      }

      if (!isNaN(hour.temperature)) {
        const hourCopy = { ...hour };
        if (!days[dayIndex]) {
          days[dayIndex] = {
            hours: [],
            dayRainAmount: 0,
            daySnowAmount: 0,
            dayRainProbability: 0,
          };
        }
        days[dayIndex].hours.push(hourCopy);
      }
    });
    return days;
  }

  static _filterResponse(response: Document): ForecastResponse {
    const timeSeries = response.getElementsByTagName(
      'wml2:MeasurementTimeseries'
    );

    return {
      thunderProbability: getTimeAndValuePairs(
        timeSeries,
        'mts-1-1-ProbabilityThunderstorm'
      ),
      humidity: getTimeAndValuePairs(timeSeries, 'mts-1-1-Humidity'),
      pressure: getTimeAndValuePairs(timeSeries, 'mts-1-1-Pressure'),
      rain: getTimeAndValuePairs(timeSeries, 'mts-1-1-Precipitation1h'),
      rainProbability: getTimeAndValuePairs(timeSeries, 'mts-1-1-PoP'),
      smartSymbol: getTimeAndValuePairs(timeSeries, 'mts-1-1-SmartSymbol'),
      temperature: getTimeAndValuePairs(timeSeries, 'mts-1-1-Temperature'),
      wind: getTimeAndValuePairs(timeSeries, 'mts-1-1-WindSpeedMS'),
      windDirection: getTimeAndValuePairs(timeSeries, 'mts-1-1-WindDirection'),
      windGust: getTimeAndValuePairs(timeSeries, 'mts-1-1-HourlyMaximumGust'),
    };
  }

  static _toJsonHours(response: ForecastResponse): ForecastHour[] {
    const forecastDays: ForecastHour[] = [];

    for (let i = 0; i < response.temperature.length; i += 1) {
      const temperatureValue = getForecastValue(
        getValue(response.temperature[i]),
        'temperature'
      );
      const windValue = getForecastValue(getValue(response.wind[i]), 'wind');
      const windGustValue = getForecastValue(
        getValue(response.windGust[i]),
        'windGust'
      );
      const thunderProbability = Math.round(
        getValue(response.thunderProbability[i])
      );
      const humidityValue = getValue(response.humidity[i]);
      const roundWind = Math.round(windValue);
      const roundWindGust = Math.round(windGustValue);
      const rain = getForecastValue(getValue(response.rain[i]), 'rain');
      const rainProbability = getValue(response.rainProbability[i]);
      const pressure = Math.round(getValue(response.pressure[i]));
      const smartSymbol = getValue(response.smartSymbol[i]);

      // previous wind and wind gust
      let previousRoundWind = 0;
      let previousRoundWindGust = 0;

      if (i > 0) {
        previousRoundWind =
          Math.round(
            getForecastValue(getValue(response.wind[i - 1]), 'wind')
          ) || 0;
        previousRoundWindGust =
          Math.round(
            getForecastValue(getValue(response.windGust[i - 1]), 'windGust')
          ) || 0;
      }

      // next wind and wind gust
      const nextWind =
        getForecastValue(getValue(response.wind[i + 1]), 'wind') || 0;
      const nextWindGust =
        getForecastValue(getValue(response.windGust[i + 1]), 'windGust') || 0;

      const nextRoundWind = Math.round(nextWind);
      const nextRoundWindGust = Math.round(nextWindGust);

      const forecastEntry: ForecastHourPartial & ForecastHourOptional = {
        feelsLike: feelsLike(temperatureValue, windValue, humidityValue),
        thunderProbability,
        humidity: Math.round(humidityValue),
        pressure,
        rain,
        rainProbability,
        snow: snowAmount(temperatureValue, rain, smartSymbol),
        smartSymbol: smartSymbol || undefined,
        time: getTime(response.temperature[i]),
        temperature: temperatureValue,
        wind: windValue,
        roundWind,
        threeHourWindMax: Math.max(roundWind, previousRoundWind, nextRoundWind),
        windDirection: getValue(response.windDirection[i]),
        windGust: windGustValue,
        windRating: windClassification(windValue),
        roundWindGust,
        threeHourWindMaxGust: Math.max(
          roundWindGust,
          previousRoundWindGust,
          nextRoundWindGust
        ),
      };

      forecastDays.push(forecastEntry as ForecastHour);

      previousRoundWind = roundWind;
      previousRoundWindGust = roundWindGust;
    }

    return forecastDays;
  }

  static _addFullHour(forecastDays: ForecastHour[]): ForecastHour[] {
    const combined = forecastDays.map((day) => {
      const dayCopy = { ...day };
      dayCopy.hour = ForecastData._toHour(dayCopy.time);
      return dayCopy;
    });

    return combined;
  }

  static _addDayMaxAndMinTemperatures(
    forecastDays: ForecastDay[]
  ): ForecastDay[] {
    const processedForecastDays = forecastDays.map(
      (day: ForecastDay): ForecastDay => {
        let dayMaxTemp = -Infinity;
        let dayMinTemp = Infinity;
        let dayMaxTempVisible = -Infinity;
        let dayMinTempVisible = Infinity;

        let dayMaxFeels = -Infinity;
        let dayMinFeels = Infinity;
        let dayMaxFeelsVisible = -Infinity;
        let dayMinFeelsVisible = Infinity;

        day.hours.forEach((hour) => {
          if (!isNaN(hour.temperature)) {
            dayMaxTemp = Math.max(dayMaxTemp, hour.temperature);
            dayMinTemp = Math.min(dayMinTemp, hour.temperature);
            dayMaxFeels = Math.max(dayMaxFeels, hour.feelsLike);
            dayMinFeels = Math.min(dayMinFeels, hour.feelsLike);

            if (hour.hour % 3 === 0) {
              dayMaxTempVisible = Math.max(dayMaxTempVisible, hour.temperature);
              dayMinTempVisible = Math.min(dayMinTempVisible, hour.temperature);
              dayMaxFeelsVisible = Math.max(dayMaxFeelsVisible, hour.feelsLike);
              dayMinFeelsVisible = Math.min(dayMinFeelsVisible, hour.feelsLike);
            }
          }
        });

        return {
          ...day,
          dayMaxTemp,
          dayMaxFeels,
          dayMaxTempVisible,
          dayMaxFeelsVisible,
          dayMinTemp,
          dayMinFeels,
          dayMinTempVisible,
          dayMinFeelsVisible,
        };
      }
    );
    return processedForecastDays;
  }

  static _addRainAmount(forecastDays: ForecastDay[]): ForecastDay[] {
    const daysWithRain = forecastDays.map((day: ForecastDay): ForecastDay => {
      const dayRainAmount = totalRain(day);
      const daySnowAmount = totalSnow(day);

      return {
        ...day,
        dayRainAmount,
        daySnowAmount,
      };
    });
    return daysWithRain;
  }

  static _addRainProbability(forecastDays: ForecastDay[]): ForecastDay[] {
    const daysWithRain = forecastDays.map((day: ForecastDay): ForecastDay => {
      const rainProbability = dayRainProbability(day);

      return {
        ...day,
        dayRainProbability: rainProbability,
      };
    });
    return daysWithRain;
  }

  private static addHighestWindGustHour(
    forecastDays: ForecastDay[]
  ): ForecastDay[] {
    const daysWithHighestWind = forecastDays.map(
      (day: ForecastDay): ForecastDay => {
        const dayHighestWindGustHour = ForecastData.getHighestWindGustHour(day);

        return {
          ...day,
          dayHighestWindGustHour,
        };
      }
    );
    return daysWithHighestWind;
  }

  private static getHighestWindGustHour(dayData: ForecastDay): number {
    const dayHighest = dayData.hours.reduce((prev, current) =>
      prev.windGust > current.windGust ? prev : current
    );
    return dayHighest.hour;
  }

  static _addRainType(forecastDays: ForecastHour[]): ForecastHour[] {
    const result = forecastDays.map((item) => {
      const copy = { ...item };
      copy.rainType = rainType(copy.smartSymbol);
      return copy;
    });

    return result;
  }

  static _addAggregate<T extends ForecastHour>(
    forecastData: T[],
    key: keyof T,
    aggregateKey: keyof T
  ): T[] {
    return forecastData.map((item, index) => {
      const newItem = { ...item };
      if ((index + 1) % 3 === 0) {
        const prev = forecastData.at(index - 1) ?? item;
        const next = forecastData.at(index + 1) ?? item;
        newItem[aggregateKey] = Math.max(
          (prev[key] as number) ?? 0,
          (item[key] as number) ?? 0,
          (next[key] as number) ?? 0
        ) as T[keyof T];
      }
      return newItem;
    });
  }

  static _addSymbolAggregate(forecastData: ForecastHour[]): ForecastHour[] {
    return forecastData.map((item, index) => {
      const newItem = { ...item };
      if ((index + 1) % 3 === 0) {
        newItem.smartSymbolAggregate = ForecastData.infer3HourAggregate(
          forecastData.at(index - 1)?.smartSymbol,
          item.smartSymbol,
          forecastData.at(index + 1)?.smartSymbol
        );
      }
      return newItem;
    });
  }

  static infer3HourAggregate(
    prevSymbol?: number,
    currentSymbol?: number,
    nextSymbol?: number
  ): number {
    if (
      prevSymbol === undefined ||
      currentSymbol === undefined ||
      nextSymbol === undefined
    ) {
      return 0;
    }

    const previous = prevSymbol % 100;
    const current = currentSymbol % 100;
    const next = nextSymbol % 100;

    const max = Math.max(previous, current, next);

    return currentSymbol >= 100 ? max + 100 : max;
  }

  /* <gml:name codeSpace="http://xml.fmi.fi/namespace/locationcode/name">Kattilalaakso</gml:name> 
  <gml:identifier codeSpace="http://xml.fmi.fi/namespace/stationcode/geoid">7521689</gml:identifier> */
  static _parseLocationGeoid(response: Document): string {
    const locations = response.getElementsByTagName('gml:identifier');
    const locationRow = getByAttributeValue(
      locations,
      'codeSpace',
      'http://xml.fmi.fi/namespace/stationcode/geoid'
    );

    const location = value(locationRow);

    return location;
  }

  _sendNotification(
    geoid: string,
    name: any,
    coordinates: string | undefined,
    lat: number | undefined,
    lon: number | undefined,
    region: any
  ) {
    const details = {
      location: {
        geoid,
        name,
        coordinates,
        lat,
        lon,
        region,
      },
    };

    raiseEvent(this, 'forecast-data.new-place', details.location);
  }

  static _todayFirstHour() {
    const firstHour = new Date();
    firstHour.setHours(1, 0, 0, 0);

    return firstHour.toISOString();
  }

  static _toHour(time: Date) {
    const hour = time.getHours();

    return hour === 0 ? 24 : hour;
  }

  static _endTime() {
    const now = new Date();

    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 11);
    tomorrow.setHours(24, 0, 0, 0);

    return tomorrow.toISOString();
  }

  dispatch(eventName: string, message?: any): void {
    const event = new CustomEvent(eventName, {
      detail: message,
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }
}

function getDstAutumnIndex(hours: ForecastHour[]): number {
  for (let i = 1; i < hours.length; i++) {
    const prev = hours[i - 1];
    const curr = hours[i];
    if (prev.time.getTimezoneOffset() < curr.time.getTimezoneOffset()) {
      return i;
    }
  }
  return -1;
}

function getDstSpringIndex(hours: ForecastHour[]): number {
  for (let i = 1; i < hours.length; i++) {
    const prev = hours[i - 1];
    const curr = hours[i];

    if (prev.time.getTimezoneOffset() > curr.time.getTimezoneOffset()) {
      return i - 1;
    }
  }
  return -1;
}

declare global {
  interface CustomEventMap {
    'forecast-data.fetching': CustomEvent;
    'forecast-data.new-data': CustomEvent<Forecast>;
  }
}

export { ForecastData, type ForecastDay, type ForecastHour, type Forecast };
