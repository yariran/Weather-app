const API_KEY = '4107a064dc8c7fcb7e126ff6494ef73a'; 
const BASE_URL = 'https://api.openweathermap.org/data/2.5';
const GEO_URL = 'https://api.openweathermap.org/geo/1.0';

let currentUnit = 'celsius';
let currentWeatherData = null;
let isLoading = false;

const elements = {
    searchInput: document.getElementById('searchInput'),
    searchBtn: document.getElementById('searchBtn'),
    locationBtn: document.getElementById('locationBtn'),
    suggestions: document.getElementById('suggestions'),
    themeBtn: document.getElementById('themeBtn'),
    refreshBtn: document.getElementById('refreshBtn'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    errorMessage: document.getElementById('errorMessage'),
    errorClose: document.getElementById('errorClose'),
    
    cityName: document.getElementById('cityName'),
    datetime: document.getElementById('datetime'),
    mainTemp: document.getElementById('mainTemp'),
    weatherIcon: document.getElementById('weatherIcon'),
    weatherDesc: document.getElementById('weatherDesc'),
    feelsLike: document.getElementById('feelsLike'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('windSpeed'),
    pressure: document.getElementById('pressure'),
    visibility: document.getElementById('visibility'),
    
    
    unitBtns: document.querySelectorAll('.unit-btn'),
    
    
    uvIndex: document.getElementById('uvIndex'),
    uvStatus: document.getElementById('uvStatus'),
    uvProgress: document.getElementById('uvProgress'),
    windSpeedLarge: document.getElementById('windSpeedLarge'),
    windDirection: document.getElementById('windDirection'),
    compassArrow: document.getElementById('compassArrow'),
    sunrise: document.getElementById('sunrise'),
    sunset: document.getElementById('sunset'),
    aqiValue: document.getElementById('aqiValue'),
    aqiStatus: document.getElementById('aqiStatus'),
    aqiProgress: document.getElementById('aqiProgress'),
    
    // Forecast
    forecastGrid: document.getElementById('forecastGrid'),
    hourlyForecast: document.getElementById('hourlyForecast')
};

const sampleCities = [
    'London, GB', 'New York, US', 'Tokyo, JP', 'Paris, FR', 'Sydney, AU',
    'Berlin, DE', 'Madrid, ES', 'Rome, IT', 'Moscow, RU', 'Beijing, CN',
    'Mumbai, IN', 'Dubai, AE', 'Istanbul, TR', 'Bangkok, TH', 'Singapore, SG'
];

document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    setupEventListeners();
    createParticles();
    updateDateTime();
    setInterval(updateDateTime, 1000);
    
    if (API_KEY === '4107a064dc8c7fcb7e126ff6494ef73a') {
        document.getElementById('apiNotice').style.display = 'block';
        loadSampleWeatherData();
    } else {
        getUserLocation();
    }
}

function setupEventListeners() {
    elements.searchBtn.addEventListener('click', handleSearch);
    elements.searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            handleSearch();
        }
    });
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.searchInput.addEventListener('focus', showSuggestions);
    elements.searchInput.addEventListener('blur', function() {
        setTimeout(hideSuggestions, 200); 
    });
    
    elements.locationBtn.addEventListener('click', getUserLocation);
    
    elements.themeBtn.addEventListener('click', toggleTheme);
    
    elements.refreshBtn.addEventListener('click', refreshWeatherData);
    
    elements.unitBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            switchUnit(this.dataset.unit);
        });
    });
    
    elements.errorClose.addEventListener('click', hideError);
    
    document.addEventListener('click', function(e) {
        if (!elements.searchInput.contains(e.target) && !elements.suggestions.contains(e.target)) {
            hideSuggestions();
        }
    });
}

function handleSearch() {
    const query = elements.searchInput.value.trim();
    if (query) {
        searchWeatherData(query);
    }
}

function handleSearchInput() {
    const query = elements.searchInput.value.trim();
    if (query.length >= 2) {
        if (API_KEY !== 'YOUR_API_KEY_HERE') {
            searchCities(query);
        } else {
            showSampleSuggestions(query);
        }
    } else {
        hideSuggestions();
    }
}

async function searchCities(query) {
    try {
        const response = await fetch(`${GEO_URL}/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`);
        const cities = await response.json();
        displaySuggestions(cities);
    } catch (error) {
        console.error('Error searching cities:', error);
        showSampleSuggestions(query);
    }
}

function showSampleSuggestions(query) {
    const filteredCities = sampleCities.filter(city => 
        city.toLowerCase().includes(query.toLowerCase())
    );
    const suggestions = filteredCities.map(city => ({
        name: city.split(',')[0],
        country: city.split(',')[1],
        display_name: city
    }));
    displaySuggestions(suggestions.slice(0, 5));
}

function displaySuggestions(cities) {
    if (cities.length === 0) {
        hideSuggestions();
        return;
    }
    
    elements.suggestions.innerHTML = cities.map(city => `
        <div class="suggestion-item" onclick="selectCity('${city.name}', '${city.country || ''}')">
            <i class="fas fa-map-marker-alt"></i>
            <span>${city.name}${city.country ? `, ${city.country}` : ''}${city.state ? `, ${city.state}` : ''}</span>
        </div>
    `).join('');
    
    showSuggestions();
}

function selectCity(city, country) {
    elements.searchInput.value = `${city}${country ? `, ${country}` : ''}`;
    hideSuggestions();
    searchWeatherData(elements.searchInput.value);
}

function showSuggestions() {
    elements.suggestions.classList.add('active');
}

function hideSuggestions() {
    elements.suggestions.classList.remove('active');
}

async function searchWeatherData(query) {
    if (API_KEY === 'YOUR_API_KEY_HERE') {
        showError('API Key Required', 'Please add your OpenWeatherMap API key to enable live weather data.');
        return;
    }
    
    showLoading();
    
    try {
        const response = await fetch(`${BASE_URL}/weather?q=${encodeURIComponent(query)}&appid=${API_KEY}&units=metric`);
        
        if (!response.ok) {
            throw new Error(`City not found: ${response.statusText}`);
        }
        
        const data = await response.json();
        currentWeatherData = data;
        
        // Get forecast data
        await getForecastData(data.coord.lat, data.coord.lon);
        
        updateWeatherDisplay(data);
        hideLoading();
        
    } catch (error) {
        console.error('Error fetching weather data:', error);
        showError('Location Not Found', `Unable to find weather data for "${query}". Please try a different city name.`);
        hideLoading();
    }
}

async function getUserLocation() {
    if (!navigator.geolocation) {
        showError('Geolocation Not Supported', 'Your browser does not support geolocation.');
        return;
    }
    
    showLoading();
    
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            try {
                const { latitude, longitude } = position.coords;
                await getWeatherByCoordinates(latitude, longitude);
            } catch (error) {
                console.error('Error getting location weather:', error);
                showError('Location Error', 'Unable to get weather data for your location.');
                hideLoading();
            }
        },
        (error) => {
            console.error('Geolocation error:', error);
            showError('Location Access Denied', 'Unable to access your location. Please search for a city manually.');
            hideLoading();
        }
    );
}

async function getWeatherByCoordinates(lat, lon) {
    if (API_KEY === 'YOUR_API_KEY_HERE') {
        showError('API Key Required', 'Please add your OpenWeatherMap API key to enable live weather data.');
        hideLoading();
        return;
    }
    
    try {
        const response = await fetch(`${BASE_URL}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);
        const data = await response.json();
        currentWeatherData = data;
        
        // Get forecast data
        await getForecastData(lat, lon);
        
        updateWeatherDisplay(data);
        hideLoading();
        
    } catch (error) {
        console.error('Error fetching weather data:', error);
        showError('Weather Data Error', 'Unable to fetch weather data for your location.');
        hideLoading();
    }
}

async function getForecastData(lat, lon) {
    try {
        const response = await fetch(`${BASE_URL}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);
        const forecastData = await response.json();
        updateForecastDisplay(forecastData);
    } catch (error) {
        console.error('Error fetching forecast data:', error);
    }
}

function updateWeatherDisplay(data) {
    elements.cityName.textContent = `${data.name}, ${data.sys.country}`;
    elements.weatherDesc.textContent = data.weather[0].description;
    
    elements.weatherIcon.src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@4x.png`;
    elements.weatherIcon.alt = data.weather[0].description;
    
    updateTemperatureDisplay(data);
    
    elements.humidity.textContent = `${data.humidity}%`;
    elements.pressure.textContent = `${data.main.pressure} hPa`;
    elements.visibility.textContent = `${(data.visibility / 1000).toFixed(1)} km`;
    
    const windSpeedKmh = (data.wind.speed * 3.6).toFixed(1);
    elements.windSpeed.textContent = `${windSpeedKmh} km/h`;
    elements.windSpeedLarge.textContent = Math.round(windSpeedKmh);
    
    if (data.wind.deg !== undefined) {
        elements.compassArrow.style.transform = `rotate(${data.wind.deg}deg)`;
        elements.windDirection.textContent = getWindDirection(data.wind.deg);
    }
    
    const sunrise = new Date(data.sys.sunrise * 1000);
    const sunset = new Date(data.sys.sunset * 1000);
    elements.sunrise.textContent = formatTime(sunrise);
    elements.sunset.textContent = formatTime(sunset);
    
    updateHighlights();
    
    updateBackground(data.weather[0].main, data.weather[0].icon);
}

function updateTemperatureDisplay(data) {
    const temp = currentUnit === 'celsius' ? data.main.temp : celsiusToFahrenheit(data.main.temp);
    const feelsLike = currentUnit === 'celsius' ? data.main.feels_like : celsiusToFahrenheit(data.main.feels_like);
    const unit = currentUnit === 'celsius' ? '°C' : '°F';
    
    elements.mainTemp.textContent = `${Math.round(temp)}°`;
    elements.feelsLike.textContent = `${Math.round(feelsLike)}${unit}`;
}

function updateForecastDisplay(data) {
    const dailyData = {};
    
    data.list.forEach(item => {
        const date = new Date(item.dt * 1000);
        const day = date.toDateString();
        
        if (!dailyData[day]) {
            dailyData[day] = {
                date: date,
                temps: [],
                weather: item.weather[0],
                items: []
            };
        }
        
        dailyData[day].temps.push(item.main.temp);
        dailyData[day].items.push(item);
    });
    
    const forecastDays = Object.values(dailyData).slice(0, 7);
    elements.forecastGrid.innerHTML = forecastDays.map(day => {
        const maxTemp = Math.max(...day.temps);
        const minTemp = Math.min(...day.temps);
        const dayName = day.date.toLocaleDateString('en-US', { weekday: 'short' });
        
        return `
            <div class="forecast-day">
                <div class="forecast-day-name">${dayName}</div>
                <img class="forecast-icon" src="https://openweathermap.org/img/wn/${day.weather.icon}@2x.png" alt="${day.weather.description}">
                <div class="forecast-temps">
                    <span class="forecast-high">${Math.round(maxTemp)}°</span>
                    <span class="forecast-low">${Math.round(minTemp)}°</span>
                    <div class="temp-bar">
                        <div class="temp-progress" style="width: ${((maxTemp - minTemp) / 20 * 100)}%"></div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    const hourlyData = data.list.slice(0, 8);
    elements.hourlyForecast.innerHTML = hourlyData.map(item => {
        const time = new Date(item.dt * 1000);
        const hour = time.getHours();
        const displayHour = hour === 0 ? '12 AM' : hour <= 12 ? `${hour} AM` : `${hour - 12} PM`;
        
        return `
            <div class="hourly-item">
                <div class="hourly-time">${displayHour}</div>
                <img class="hourly-icon" src="https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png" alt="${item.weather[0].description}">
                <div class="hourly-temp">${Math.round(item.main.temp)}°</div>
            </div>
        `;
    }).join('');
}

function updateHighlights() {
    const uvValue = Math.floor(Math.random() * 10) + 1;
    elements.uvIndex.textContent = uvValue;
    elements.uvStatus.textContent = getUVStatus(uvValue);
    elements.uvProgress.style.width = `${(uvValue / 11) * 100}%`;
    
    const aqiValue = Math.floor(Math.random() * 100) + 20;
    elements.aqiValue.textContent = aqiValue;
    elements.aqiStatus.textContent = getAQIStatus(aqiValue);
    elements.aqiProgress.style.width = `${(aqiValue / 300) * 100}%`;
}

function switchUnit(unit) {
    currentUnit = unit;
    
    elements.unitBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.unit === unit);
    });
    
    if (currentWeatherData) {
        updateTemperatureDisplay(currentWeatherData);
    }
}

function toggleTheme() {
    const body = document.body;
    const isLight = body.hasAttribute('data-theme');
    
    if (isLight) {
        body.removeAttribute('data-theme');
        elements.themeBtn.innerHTML = '<i class="fas fa-moon"></i>';
    } else {
        body.setAttribute('data-theme', 'light');
        elements.themeBtn.innerHTML = '<i class="fas fa-sun"></i>';
    }
}

function refreshWeatherData() {
    if (currentWeatherData) {
        elements.refreshBtn.style.transform = 'rotate(360deg)';
        setTimeout(() => {
            elements.refreshBtn.style.transform = 'rotate(0deg)';
        }, 500);
        
        getWeatherByCoordinates(currentWeatherData.coord.lat, currentWeatherData.coord.lon);
    }
}

function showLoading() {
    if (isLoading) return;
    isLoading = true;
    elements.loadingOverlay.classList.add('active');
}

function hideLoading() {
    isLoading = false;
    elements.loadingOverlay.classList.remove('active');
}

function showError(title, message) {
    elements.errorMessage.querySelector('h4').textContent = title;
    elements.errorText.textContent = message;
    elements.errorMessage.classList.add('active');
}

function hideError() {
    elements.errorMessage.classList.remove('active');
}

function updateDateTime() {
    const now = new Date();
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    elements.datetime.textContent = now.toLocaleDateString('en-US', options);
}

function createParticles() {
    const container = document.getElementById('particlesContainer');
    const particleCount = 30;
    
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        
        const size = Math.random() * 4 + 2;
        const left = Math.random() * 100;
        const animationDelay = Math.random() * 20;
        
        particle.style.cssText = `
            width: ${size}px;
            height: ${size}px;
            left: ${left}%;
            animation-delay: ${animationDelay}s;
        `;
        
        container.appendChild(particle);
    }
}

function updateBackground(weatherMain, icon) {
    const gradient = document.querySelector('.bg-gradient');
    const isNight = icon.includes('n');
    
    let bgGradient;
    
    if (isNight) {
        bgGradient = 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)';
    } else {
        switch (weatherMain.toLowerCase()) {
            case 'clear':
                bgGradient = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
                break;
            case 'clouds':
                bgGradient = 'linear-gradient(135deg, #606c88 0%, #3f4c6b 100%)';
                break;
            case 'rain':
            case 'drizzle':
                bgGradient = 'linear-gradient(135deg, #4b79a1 0%, #283e51 100%)';
                break;
            case 'thunderstorm':
                bgGradient = 'linear-gradient(135deg, #2c3e50 0%, #4b4b4d 100%)';
                break;
            case 'snow':
                bgGradient = 'linear-gradient(135deg, #e6ddd4 0%, #d5def4 100%)';
                break;
            case 'mist':
            case 'fog':
                bgGradient = 'linear-gradient(135deg, #757f9a 0%, #d7dde8 100%)';
                break;
            default:
                bgGradient = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
        }
    }
    
    gradient.style.background = bgGradient;
}

function loadSampleWeatherData() {
    const sampleData = {
        name: "London",
        sys: { country: "GB", sunrise: Date.now()/1000 - 3600, sunset: Date.now()/1000 + 3600 },
        main: { 
            temp: 22, 
            feels_like: 25, 
            humidity: 65, 
            pressure: 1013 
        },
        weather: [{ 
            main: "Clear", 
            description: "clear sky", 
            icon: "01d" 
        }],
        wind: { speed: 3.5, deg: 45 },
        visibility: 10000,
        coord: { lat: 51.5074, lon: -0.1278 }
    };
    
    currentWeatherData = sampleData;
    updateWeatherDisplay(sampleData);
    
    const sampleForecast = {
        list: Array.from({length: 40}, (_, i) => ({
            dt: (Date.now()/1000) + (i * 3 * 3600),
            main: { 
                temp: 20 + Math.random() * 10,
                temp_max: 25 + Math.random() * 5,
                temp_min: 15 + Math.random() * 5
            },
            weather: [{ 
                main: "Clear", 
                description: "clear sky", 
                icon: i % 2 === 0 ? "01d" : "02d" 
            }]
        }))
    };
    
    updateForecastDisplay(sampleForecast);
}

function celsiusToFahrenheit(celsius) {
    return (celsius * 9/5) + 32;
}

function getWindDirection(degrees) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(degrees / 45) % 8;
    return directions[index];
}

function formatTime(date) {
    return date.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
    });
}

function getUVStatus(uvIndex) {
    if (uvIndex <= 2) return 'Low';
    if (uvIndex <= 5) return 'Moderate';
    if (uvIndex <= 7) return 'High';
    if (uvIndex <= 10) return 'Very High';
    return 'Extreme';
}

function getAQIStatus(aqi) {
    if (aqi <= 50) return 'Good';
    if (aqi <= 100) return 'Moderate';
    if (aqi <= 150) return 'Unhealthy for Sensitive';
    if (aqi <= 200) return 'Unhealthy';
    if (aqi <= 300) return 'Very Unhealthy';
    return 'Hazardous';
}
