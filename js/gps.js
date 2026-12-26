// =====================================================
// Locate Me
// Store and display the user's location and accuracy.
// =====================================================

document.getElementById('locate-button').addEventListener('click', function () {
    map.locate({setView: true, maxZoom: 8, enableHighAccuracy: true
    });
});

// Location state
let locationMarker;
let accuracyCircle;
let currentElevation = null;
// Live tracking state
let trackingActive = false;
let watchId = null;
let previousLatLng = null;
let currentBearing = 0;

// =====================================================
// Update Location Display
// =====================================================

function updateLocationDisplay(latlng, accuracy) {
	
    if (locationMarker) {
        map.removeLayer(locationMarker);
    }
	
    if (accuracyCircle) {
        map.removeLayer(accuracyCircle);
    }
	
    locationMarker = L.marker(latlng)
        .addTo(map)
        .bindPopup('<strong>Your Location</strong><br>' +
			(currentElevation !== null ? 'Elevation: ' + currentElevation + 
			' m<br>' : '') + 'Accuracy: ' + Math.round(accuracy) + ' m'
	);

    accuracyCircle = L.circle(latlng, {
        radius: accuracy,
        color: '#136aec',
        fillColor: '#136aec',
        fillOpacity: 0.15
    }).addTo(map);
}

// =====================================================
// Calculate Bearing
// Calculate direction of travel between two GPS positions.
// =====================================================

function calculateBearing(start, end) {
	const lat1 = start.lat * Math.PI / 180;
	const lat2 = end.lat * Math.PI / 180;
	const dLon = (end.lng - start.lng) * Math.PI / 180;

	const y = Math.sin(dLon) * Math.cos(lat2);
	const x =
		Math.cos(lat1) * Math.sin(lat2) -
		Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

	let bearing = Math.atan2(y, x) * 180 / Math.PI;
	bearing = (bearing + 360) % 360;

	return bearing;
}

// =====================================================
// Create a custom tracking marker using a light blue
// arrowhead with while outline symbol.
// =====================================================

function createTrackingIcon(rotation) {
    return L.divIcon({
        className: '',
        html: `
            <img
                src="images/nav-arrow.svg"
                style="
                    width: 36px;
                    height: 36px;
                    transform: rotate(${rotation}deg);
                    transform-origin: center center;
                "
            >
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 18]
    });
}

// =====================================================
// Update Tracking Display
// =====================================================

function updateTrackingDisplay(latlng, accuracy) {
	if (locationMarker) {
		map.removeLayer(locationMarker);
	}

	if (accuracyCircle) {
		map.removeLayer(accuracyCircle);
	}

	locationMarker = L.marker(latlng, {
		// High layer priority to draw above route start/end markers.
		zIndexOffset: 10000,
		icon: createTrackingIcon(currentBearing)
	}).addTo(map);

	accuracyCircle = L.circle(latlng, {
		radius: accuracy,
		color: '#136aec',
		fillColor: '#136aec',
		fillOpacity: 0.15
	}).addTo(map);

	map.panTo(latlng);
}

// =====================================================
// Track Me Button
// Start or stop live GPS tracking and update the
// navigation marker and direction of travel.
// =====================================================

document.getElementById('track-button').addEventListener('click', function () {
	const trackButton = document.getElementById('track-button');

	if (!trackingActive) {
		trackingActive = true;
		trackButton.style.background = '#dff0d8';
		trackButton.title = 'Stop live tracking';

		watchId = navigator.geolocation.watchPosition(
			function (position) {
				const latlng = L.latLng(position.coords.latitude, position.coords.longitude);

				if (previousLatLng) {
					currentBearing = calculateBearing(previousLatLng, latlng);
				}

				previousLatLng = latlng;

				console.log('Bearing:', Math.round(currentBearing));
				console.log('Tracking update:', position.coords.latitude, position.coords.longitude);
				updateTrackingDisplay(latlng, position.coords.accuracy);

			},
			function (error) {
				console.error('Tracking error:', error.message);
			},
			{
				enableHighAccuracy: true
			}
		);

		console.log('Start tracking');

	} else {
		trackingActive = false;
		trackButton.style.background = 'white';
		trackButton.title = 'Start live tracking';

		navigator.geolocation.clearWatch(watchId);
		watchId = null;

		console.log('Stop tracking');
	}
});

// =====================================================
// Get Elevation for Current Location from Open-Meteo
// =====================================================

async function fetchElevation(lat, lon) {
	try {
		const response = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`);
		const data = await response.json();

		if (!response.ok || !data.elevation || data.elevation.length === 0) {
			return null;
		}

		return Math.round(data.elevation[0]);

	} catch (error) {
		console.error('Elevation lookup failed:', error);
		return null;
	}
}

// =====================================================
// Location Found
// Display the user's position and an accuracy circle.
// =====================================================

map.on('locationfound', function (e) {
    fetchElevation(e.latlng.lat, e.latlng.lng)
		.then(elevation => {
			currentElevation = elevation;
			updateLocationDisplay(e.latlng, e.accuracy);
			locationMarker.openPopup();
		});
});