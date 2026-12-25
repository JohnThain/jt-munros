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