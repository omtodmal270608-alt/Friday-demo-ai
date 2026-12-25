import type { LanguageCode, WeatherData } from '../types/friday';

function describeWeatherCode(code: number, lang: LanguageCode): string {
  const map: Record<number, [string, string, string]> = {
    0: ['Clear sky', 'स्वच्छ आकाश', 'साफ़ आसमान'],
    1: ['Mainly clear', 'बहुतेक स्वच्छ', 'मुख्यतः साफ़'],
    2: ['Partly cloudy', 'अंशतः ढगाळ', 'आंशिक बादल'],
    3: ['Overcast', 'पूर्णपणे ढगाळ', 'घने बादल'],
    45: ['Foggy', 'धुके', 'कोहरा'],
    48: ['Depositing rime fog', 'दाट धुके', 'घना कोहरा'],
    51: ['Light drizzle', 'हलकी रिमझिम', 'हल्की बूंदाबांदी'],
    53: ['Moderate drizzle', 'मध्यम रिमझिम', 'मध्यम बूंदाबांदी'],
    55: ['Dense drizzle', 'तीव्र रिमझिम', 'तेज़ बूंदाबांदी'],
    61: ['Light rain', 'हलका पाऊस', 'हल्की बारिश'],
    63: ['Moderate rain', 'मध्यम पाऊस', 'मध्यम बारिश'],
    65: ['Heavy rain', 'मुसळधार पाऊस', 'भारी बारिश'],
    80: ['Rain showers', 'पावसाच्या सरी', 'बारिश की बौछारें'],
    81: ['Moderate showers', 'मध्यम पावसाच्या सरी', 'मध्यम बौछारें'],
    82: ['Heavy showers', 'जोरदार सरी', 'तेज़ बौछारें'],
    95: ['Thunderstorm', 'वादळी पाऊस', 'आंधी-तूफ़ान'],
  };
  const entry = map[code] ?? ['Clear to mild clouds', 'सामान्य हवामान', 'सामान्य मौसम'];
  if (lang === 'mr-IN') return entry[1];
  if (lang === 'hi-IN') return entry[2];
  return entry[0];
}

export async function fetchWeatherForCity(
  city: string,
  lang: LanguageCode
): Promise<WeatherData> {
  const trimmed = city.trim() || 'Pune';
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=1&language=en`;

  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) {
    throw new Error('Geocoding service unavailable.');
  }
  const geoData = (await geoRes.json()) as {
    results?: Array<{
      name: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };

  if (!geoData.results?.length) {
    throw new Error(`Could not find weather location for "${trimmed}".`);
  }

  const place = geoData.results[0];
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}` +
    `&longitude=${place.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
    `&hourly=precipitation_probability&forecast_days=1`;

  const wxRes = await fetch(weatherUrl);
  if (!wxRes.ok) {
    throw new Error('Weather forecast service unavailable.');
  }
  const wxData = (await wxRes.json()) as {
    current: {
      temperature_2m: number;
      relative_humidity_2m: number;
      wind_speed_10m: number;
      weather_code: number;
    };
    hourly?: {
      precipitation_probability?: number[];
    };
  };

  const currentHour = new Date().getHours();
  const rainProb =
    wxData.hourly?.precipitation_probability?.[currentHour] ??
    wxData.hourly?.precipitation_probability?.[0];

  const code = wxData.current.weather_code ?? 0;

  return {
    city: place.name,
    country: place.country,
    temperature: Math.round(wxData.current.temperature_2m * 10) / 10,
    humidity: Math.round(wxData.current.relative_humidity_2m),
    windSpeed: Math.round(wxData.current.wind_speed_10m),
    precipitationProbability: typeof rainProb === 'number' ? rainProb : undefined,
    weatherCode: code,
    conditionLabel: describeWeatherCode(code, lang),
    updatedAt: Date.now(),
  };
}

export function formatWeatherReply(data: WeatherData, lang: LanguageCode): string {
  const rainTextEn =
    typeof data.precipitationProbability === 'number'
      ? ` Rain chance is ${data.precipitationProbability}%.`
      : '';
  const rainTextMr =
    typeof data.precipitationProbability === 'number'
      ? ` पावसाची शक्यता ${data.precipitationProbability}% आहे.`
      : '';
  const rainTextHi =
    typeof data.precipitationProbability === 'number'
      ? ` बारिश की संभावना ${data.precipitationProbability}% है।`
      : '';

  if (lang === 'mr-IN') {
    return `${data.city} मध्ये सध्या ${data.temperature} अंश सेल्सिअस तापमान असून हवामान ${data.conditionLabel} आहे. आर्द्रता ${data.humidity}% आणि वारा ${data.windSpeed} किमी/तास आहे.${rainTextMr}`;
  }
  if (lang === 'hi-IN') {
    return `${data.city} में अभी ${data.temperature} डिग्री सेल्सियस तापमान है और मौसम ${data.conditionLabel} है। नमी ${data.humidity}% और हवा ${data.windSpeed} किमी/घंटा है।${rainTextHi}`;
  }
  return `In ${data.city}, it is ${data.temperature}°C with ${data.conditionLabel.toLowerCase()}. Humidity is ${data.humidity}% and wind is ${data.windSpeed} km/h.${rainTextEn}`;
}
