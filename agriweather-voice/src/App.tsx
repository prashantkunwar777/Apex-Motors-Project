import { useMemo, useState } from 'react';

const OPENWEATHER_BASE = 'https://api.openweathermap.org/data/2.5';

type CurrentWeather = {
	name: string;
	weather: { description: string; icon: string }[];
	main: { temp: number; humidity: number };
	wind: { speed: number };
};

type ForecastItem = {
	dt: number;
	main: { temp: number };
	pop?: number;
	weather: { description: string; icon: string }[];
	dt_txt?: string;
};

type ForecastResponse = {
	list: ForecastItem[];
	city: { name: string };
};

function formatTempC(temp: number): string {
	return `${Math.round(temp)}°C`;
}

function getRainChancePercent(items: ForecastItem[]): number {
	if (!items || items.length === 0) return 0;
	const horizon = items.slice(0, 8); // ~24h (3h steps)
	const maxPop = horizon.reduce((acc, item) => Math.max(acc, item.pop ?? 0), 0);
	return Math.round(maxPop * 100);
}

function buildSpeechReport(city: string, current: CurrentWeather | null, forecast: ForecastResponse | null): string {
	if (!current) return 'No weather data available to speak.';
	const desc = current.weather?.[0]?.description ?? 'unknown conditions';
	const temp = Math.round(current.main.temp);
	const humidity = Math.round(current.main.humidity);
	const items = forecast?.list ?? [];
	const rainChance = getRainChancePercent(items);
	return `Weather for ${city}. ${desc}. Temperature ${temp} degrees Celsius. Humidity ${humidity} percent. Chance of rain in the next day ${rainChance} percent.`;
}

export default function App() {
	const [location, setLocation] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [current, setCurrent] = useState<CurrentWeather | null>(null);
	const [forecast, setForecast] = useState<ForecastResponse | null>(null);

	const apiKey = import.meta.env.VITE_OPENWEATHER_API_KEY as string | undefined;

	const rainChance = useMemo(() => getRainChancePercent(forecast?.list ?? []), [forecast]);

	async function fetchWeather() {
		setError(null);
		setLoading(true);
		setCurrent(null);
		setForecast(null);
		try {
			if (!apiKey) {
				throw new Error('Missing OpenWeather API key. Define VITE_OPENWEATHER_API_KEY in .env');
			}
			if (!location.trim()) {
				throw new Error('Please enter a city or village.');
			}
			const q = encodeURIComponent(location.trim());
			const [currentRes, forecastRes] = await Promise.all([
				fetch(`${OPENWEATHER_BASE}/weather?q=${q}&appid=${apiKey}&units=metric`),
				fetch(`${OPENWEATHER_BASE}/forecast?q=${q}&appid=${apiKey}&units=metric`),
			]);
			if (!currentRes.ok) {
				const text = await currentRes.text();
				throw new Error(`Current weather failed: ${text}`);
			}
			if (!forecastRes.ok) {
				const text = await forecastRes.text();
				throw new Error(`Forecast failed: ${text}`);
			}
			const currentJson = (await currentRes.json()) as CurrentWeather;
			const forecastJson = (await forecastRes.json()) as ForecastResponse;
			setCurrent(currentJson);
			setForecast(forecastJson);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Unknown error');
		} finally {
			setLoading(false);
		}
	}

	function speak() {
		if (!('speechSynthesis' in window)) {
			alert('Speech synthesis is not supported in this browser.');
			return;
		}
		const cityName = current?.name || location || 'your location';
		const utterance = new SpeechSynthesisUtterance(buildSpeechReport(cityName, current, forecast));
		utterance.rate = 1.0;
		utterance.pitch = 1.0;
		window.speechSynthesis.cancel();
		window.speechSynthesis.speak(utterance);
	}

	return (
		<div className="min-h-screen bg-green-50 flex flex-col">
			<header className="px-4 py-6 sm:px-6">
				<h1 className="text-3xl sm:text-4xl font-extrabold text-green-700 tracking-tight">AgriWeather Voice</h1>
				<p className="text-green-900/80 mt-1 text-sm sm:text-base">Real-time weather with voice reports for farmers and field work.</p>
			</header>

			<main className="flex-1 px-4 sm:px-6 pb-8">
				<div className="max-w-xl mx-auto">
					<div className="bg-white shadow rounded-2xl p-4 sm:p-6 border border-green-100">
						<label htmlFor="loc" className="block text-sm font-medium text-green-900 mb-2">City or village</label>
						<div className="flex items-stretch gap-2">
							<input
								id="loc"
								value={location}
								onChange={(e) => setLocation(e.target.value)}
								placeholder="e.g., Dhaka, Nairobi, Fresno"
								className="flex-1 rounded-xl border border-green-300 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 px-4 py-3 text-base"
								inputMode="text"
							/>
							<button
								onClick={fetchWeather}
								disabled={loading}
								className="min-w-40 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-5 py-3 rounded-xl text-lg shadow"
							>
								{loading ? 'Loading…' : 'Get Weather'}
							</button>
						</div>
						{error && (
							<p className="text-red-600 mt-3 text-sm">{error}</p>
						)}
					</div>

					{current && (
						<div className="mt-6 grid gap-4 sm:gap-6">
							<div className="bg-white border border-green-100 rounded-2xl p-4 sm:p-6 shadow">
								<div className="flex items-center justify-between">
									<div>
										<h2 className="text-xl sm:text-2xl font-bold text-green-800">{current.name}</h2>
										<p className="text-green-700 capitalize">{current.weather?.[0]?.description}</p>
									</div>
									{current.weather?.[0]?.icon && (
										<img
											className="w-16 h-16"
											src={`https://openweathermap.org/img/wn/${current.weather[0].icon}@2x.png`}
											alt="icon"
										/>
									)}
								</div>
								<div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
									<div className="rounded-xl bg-green-50 p-3 text-center">
										<p className="text-sm text-green-700">Temp</p>
										<p className="text-2xl font-bold text-green-800">{formatTempC(current.main.temp)}</p>
									</div>
									<div className="rounded-xl bg-green-50 p-3 text-center">
										<p className="text-sm text-green-700">Humidity</p>
										<p className="text-2xl font-bold text-green-800">{Math.round(current.main.humidity)}%</p>
									</div>
									<div className="rounded-xl bg-green-50 p-3 text-center">
										<p className="text-sm text-green-700">Wind</p>
										<p className="text-2xl font-bold text-green-800">{Math.round(current.wind.speed)} m/s</p>
									</div>
									<div className="rounded-xl bg-green-50 p-3 text-center">
										<p className="text-sm text-green-700">Rain chance</p>
										<p className="text-2xl font-bold text-green-800">{rainChance}%</p>
									</div>
								</div>
								<div className="mt-4">
									<button
										onClick={speak}
										className="w-full sm:w-auto bg-green-600 hover:bg-green-700 text-white font-semibold px-5 py-3 rounded-xl text-lg shadow"
									>
										Speak Report
									</button>
								</div>
							</div>

							{forecast && (
								<div className="bg-white border border-green-100 rounded-2xl p-4 sm:p-6 shadow">
									<h3 className="text-lg font-semibold text-green-800">Upcoming forecast</h3>
									<div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
										{forecast.list.slice(0, 4).map((item) => (
											<div key={item.dt} className="rounded-xl bg-green-50 p-3 text-center">
												<p className="text-xs text-green-700">
													{item.dt_txt ? new Date(item.dt_txt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
												</p>
												<p className="text-xl font-bold text-green-800">{formatTempC(item.main.temp)}</p>
												<p className="text-xs capitalize text-green-700">{item.weather?.[0]?.description}</p>
											</div>
										))}
									</div>
								</div>
							)}
						</div>
					)}
				</div>
			</main>

			<footer className="px-4 sm:px-6 py-6 text-center text-xs text-green-800/70">
				Data by OpenWeather. Built for mobile-first use with large controls.
			</footer>
		</div>
	);
}
