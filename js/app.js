// =====================================================
// JT's Munros - Main Application
// Map initialisation, Munro data and application controls.
// Functionality is being separated into related JS files.
// =====================================================

// =====================================================
// Map Initialisation
// Create the Leaflet map using the British National
// Grid coordinate system. Max zoom level is 9, OSM is 13
// =====================================================

const map = L.map('map', {
    crs: basemaps[activeBasemap].crs,
    maxZoom: basemaps[activeBasemap].maxZoom
});

// Share-link support.
const urlParams = new URLSearchParams(window.location.search);
const requestedMunro = urlParams.get('munro');

map.setView([57.0, -4.5], 7);
addBasemap(map);

// Add metric scale bar.
L.control.scale({imperial: false}).addTo(map);

// Layer used to store all Munro markers.
let munroLayer;
let munroData;
let selectionLayer;

// =====================================================
// Marker Styling
// Return marker colour based on ascent status.
// =====================================================

function getMarkerColour(feature) {
	
    if (feature.properties.done === 'Y') {
        return '#008000';
    }
	
    return '#cc0000';
}

// =====================================================
// Create a custom Munro marker using a coloured
// triangular summit symbol.
// =====================================================

function createTriangleIcon(colour) {
    return L.divIcon({
        className: '',
        html: `
            <div style="
                width:0;
                height:0;
                border-left:8px solid transparent;
                border-right:8px solid transparent;
                border-bottom:14px solid black;
                position:relative;
            ">
                <div style="
                    position:absolute;
                    left:-6px;
                    top:3px;
                    width:0;
                    height:0;
                    border-left:6px solid transparent;
                    border-right:6px solid transparent;
                    border-bottom:10px solid ${colour};
                ">
                </div>
            </div>
        `,
        iconSize: [16, 14],
        iconAnchor: [8, 14]
    });
}

// =====================================================
// Create URL-friendly version of a Munro name.
// =====================================================

function munroToSlug(name) {
    return name
        .toLowerCase()
        .replace(/'/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

let sharedMunroMarker = null;

// =====================================================
// Load Munro Dataset
// Read Munro locations and attributes from the
// GeoJSON file exported from QGIS using EPSG:27700.
// =====================================================

function loadMunros() {
	fetch('data/munros.geojson')
		.then(response => response.json())
		.then(data => {
			munroData = data;
			munroLayer = L.layerGroup();
			const bounds = L.latLngBounds();
			data.features.forEach(function (feature) {
				const coords = feature.geometry.coordinates;
				
				// Convert British National Grid coordinates
				// to Leaflet latitude/longitude.
				const latlng = crs.unproject(L.point(coords[0], coords[1]));
				bounds.extend(latlng);
				const colour = getMarkerColour(feature);
				const marker = L.marker(latlng, {
						icon: createTriangleIcon(colour)
				});
				marker.feature = feature;
				const p = feature.properties;
				
				if (requestedMunro && munroToSlug(p.name) === requestedMunro) {
					sharedMunroMarker = marker;
				}

				const shareUrl = `${window.location.origin}` + `?munro=${munroToSlug(p.name)}`;
				// Build ascended/not ascended status text.
				const status = p.done === 'Y'
						? '<span class="ascended">✓ Ascended</span>'
						: '<span class="not-ascended">✗ Not Ascended</span>';
				const mwisForecastUrl = mwisForecastUrls[feature.properties.mwis_area];
				const visibilityInfo = intervisibilityData[p.id];
				const visibleCount = visibilityInfo ? visibilityInfo.count : 0;	
				
				// Build popup contents for the selected Munro.
				const popupHtml = `
					<div class="munro-popup">
						<h3>${p.name}</h3>
						<img src="photos/${p.photo}"
							alt="${p.name}"
							class="popup-photo"
							style="cursor:pointer;">
						<p>
							<strong>Height:</strong>
							${p.height} m
						</p>
						<p>
							<strong>Potentially Visible Munros:</strong>
							<a href="#"
							   class="visibility-link"
							   data-id="${p.id}">
							   ${visibleCount}
							</a>
						</p>
						${p.section_name ? `
						<p>
							<strong>SMC Section:</strong>
							<a href="#"
							   class="smc-section-link"
							   data-section="${p.section_name}">
							   ${p.section_name}
							</a>
						</p>` : ''}
						${p.mwis_area ? `
						<p>
							<strong>MWIS Area:</strong>
							<a href="#"
							   class="mwis-area-link"
							   data-area="${p.mwis_area}">
							   ${p.mwis_area}
							</a>
						</p>` : ''}
						${p.mwis_area ? `
						<p>
							<strong>MWIS Forecast:</strong>
							<a href="${mwisForecastUrl}"
							   target="_blank"
							   rel="noopener noreferrer">
							   Latest Forecast
							</a>
						</p>` : ''}
						<p>
							<strong>Ascents:</strong>
							${p.ascents}
						</p>
						<p>
							${status}
						</p>
						${p.geograph_url ? `
							<p>
								<a href="${p.geograph_url}"
								   target="_blank">
								   View image on Geograph site
								</a>
							</p> ` : '' }
						<p>
							<a href="#"
							   class="share-link"
							   data-share-url="${shareUrl}">
							   Copy share link
							</a>
						</p>
					</div>
				`;
				marker.on('click', function () {
					if (selectionLayer) {
						map.removeLayer(selectionLayer);
						selectionLayer = null;
					}					
				});
				marker.bindPopup(
					popupHtml,
					{
						maxWidth: window.innerWidth <= 768 ? 200 : 300,
						autoPan: true,
						autoPanPadding: [50, 50]
					}
				);
				marker.on('popupopen', function () {
					const shareLink = document.querySelector('.share-link');
					
					if (!shareLink) {
						return;
					}
					
					shareLink.addEventListener('click', async function (e) {
						e.preventDefault();
						map.closePopup();
						try {
							await navigator.clipboard.writeText(this.dataset.shareUrl);
							const originalText = this.textContent;
							this.textContent = '✓ Link copied';
							
							setTimeout(() => {
								this.textContent = originalText;
							}, 1500);

						} catch (err) {
							console.error('Clipboard copy failed', err);					
							alert('Clipboard copy failed: ' + err);
						}
					});
				});
				munroLayer.addLayer(marker);
			});
			munroLayer.addTo(map);

			if (sharedMunroMarker) {
				map.setView(sharedMunroMarker.getLatLng(), 7);
				sharedMunroMarker.openPopup();
			} else {
				// Zoom map to show all Munros.
				map.fitBounds(bounds);
			}
			
		})
		.catch(error => {
			// Log dataset loading errors.
			console.error('Failed to load munros.geojson', error);
		});
	}
	
let intervisibilityData = {};

// =====================================================
// Load Intervisibility data calculated in QGIS using 
// OS Terrain 50 and converted from CSV to JSON 
// =====================================================

fetch('data/intervisibility.json')
    .then(response => response.json())
    .then(data => {
        intervisibilityData = data;
        console.log('Intervisibility data loaded:', Object.keys(data).length, 'observer summits');
        loadMunros();
    })

// =====================================================
// Photo Overlay
// Photo enlargement
// =====================================================

document.addEventListener('click', function (e) {
    if (e.target.classList.contains('popup-photo')) {
        const overlay = document.getElementById('photo-overlay');
        const overlayImage = document.getElementById('overlay-image');
        overlayImage.src = e.target.src;
        overlay.style.display = 'block';
    }
});

// =====================================================
// Clear SMC/MWIS selection.
// =====================================================

map.on('click', function () {
    if (selectionLayer) {
        map.removeLayer(selectionLayer);
        selectionLayer = null;
    }
});

// =====================================================
// SMC Section/MWIS Area/Intervisibility hyperlink clicked.
// =====================================================

document.addEventListener('click', function (e) {

	if (e.target.classList.contains('smc-section-link')) {
		if (selectionLayer) {
			map.removeLayer(selectionLayer);
		}

		e.preventDefault();
		const section = e.target.dataset.section;
		const matches = munroData.features.filter(f => f.properties.section_name === section);
		selectionLayer = L.layerGroup();

		matches.forEach(feature => {
			const coords = feature.geometry.coordinates;
			const latlng = crs.unproject(L.point(coords[0], coords[1]));

			L.circleMarker(latlng, {
				radius: 12,
				color: '#ffff00',
				weight: 3,
				fillOpacity: 0
			}).addTo(selectionLayer);

		});

		selectionLayer.addTo(map);
		map.closePopup();

		const bounds = L.latLngBounds();
		matches.forEach(feature => {
			const coords = feature.geometry.coordinates;
			const latlng = crs.unproject(L.point(coords[0], coords[1]));
			bounds.extend(latlng);
		});

		map.fitBounds(bounds, {padding: [20, 20]});
		console.log('SMC:', section, 'Matches:', matches.length);
	}

	if (e.target.classList.contains('mwis-area-link')) {
		if (selectionLayer) {
			map.removeLayer(selectionLayer);
		}

		e.preventDefault();
		map.closePopup();

		const area = e.target.dataset.area;
		const matches = munroData.features.filter(f => f.properties.mwis_area === area);
		selectionLayer = L.layerGroup();

		matches.forEach(feature => {
			const coords = feature.geometry.coordinates;
			const latlng = crs.unproject(L.point(coords[0], coords[1]));

			L.circleMarker(latlng, {
				radius: 12,
				color: '#ffff00',
				weight: 3,
				fillOpacity: 0
			}).addTo(selectionLayer);

		});

		selectionLayer.addTo(map);
		map.closePopup();

		const bounds = L.latLngBounds();
		matches.forEach(feature => {
			const coords = feature.geometry.coordinates;
			const latlng = crs.unproject(L.point(coords[0], coords[1]));
			bounds.extend(latlng);
		});

		map.fitBounds(bounds, {padding: [20, 20]});
		console.log('MWIS:', area, 'Matches:', matches.length);
	}

	if (e.target.classList.contains('visibility-link')) {

		const observerId = e.target.dataset.id;
		const visibleIds = intervisibilityData[observerId].visible;

		if (selectionLayer) {
			map.removeLayer(selectionLayer);
		}

		e.preventDefault();
		map.closePopup();

		const matches = munroData.features.filter(f => visibleIds.includes(f.properties.id));

		selectionLayer = L.layerGroup();

		matches.forEach(feature => {
			const coords = feature.geometry.coordinates;
			const latlng = crs.unproject(L.point(coords[0], coords[1]));

			L.circleMarker(latlng, {
				radius: 12,
				color: '#ffff00',
				weight: 3,
				fillOpacity: 0
			}).addTo(selectionLayer);
		});

		selectionLayer.addTo(map);

		const observerFeature = munroData.features.find(f => f.properties.id == observerId);
		const bounds = L.latLngBounds();

		matches.forEach(feature => {
			const coords = feature.geometry.coordinates;
			const latlng = crs.unproject(L.point(coords[0], coords[1]));
			bounds.extend(latlng);
		});

		if (observerFeature) {
			const coords = observerFeature.geometry.coordinates;
			const observerLatLng = crs.unproject(L.point(coords[0], coords[1]));

			L.circleMarker(observerLatLng, {
				radius: 14,
				color: '#ff0000',
				weight: 4,
				fillOpacity: 0
			}).addTo(selectionLayer);

			bounds.extend(observerLatLng);
		}

		map.fitBounds(bounds);
		console.log('Observer:', observerId, 'Matches:', matches.length);
	}
});

// =====================================================
// Close enlarged photos when the overlay is clicked.
// =====================================================

document.getElementById('photo-overlay').addEventListener('click', function () {
    this.style.display = 'none';
});

// =====================================================
// Munro Search
// Search Munros by name and display matching results.
// Selecting a result centres the map and opens its popup.
// =====================================================

document.getElementById('search-button').addEventListener('click', function () {
	const searchText = document.getElementById('search-input').value.trim().toLowerCase();
	const resultsDiv = document.getElementById('search-results');
	resultsDiv.innerHTML = '';

	if (!munroLayer || !searchText) {
		return;
	}

	munroLayer.eachLayer(function (layer) {
		const p = layer.feature.properties;

		if (p.name.toLowerCase().includes(searchText)) {
			const result = document.createElement('div');
			result.className = 'search-result';
			result.innerHTML = `${p.name} (${p.height}m)`;

			// Centre the selected Munro on the map, maintain
			// a minimum zoom level of 7 and open its popup.
			result.addEventListener('click', function () {
				const currentZoom = map.getZoom();
				map.setView(layer.getLatLng(), Math.max(currentZoom, 7));
				layer.openPopup();
				map.panTo(layer.getLatLng());
				resultsDiv.innerHTML = '';
			});

			resultsDiv.appendChild(result);
		}
	});
});

// =====================================================
// Allow Enter key to trigger a search.
// =====================================================

document.getElementById('search-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
        document.getElementById('search-button').click();
    }
});

// =====================================================
// Help Panel Controls
// Open and close the Help panel.
// =====================================================

document.getElementById('help-button').addEventListener('click', function () {
    document.getElementById('help-panel').style.display = 'block';
});

document.getElementById('help-close').addEventListener('click', function () {
    document.getElementById('help-panel').style.display = 'none';
});

// Reacquire wake lock when returning to the page
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && routeRecordingActive) {
        requestRecordingWakeLock();
    }
});

// =====================================================
// MWIS Forecast URLs
// =====================================================

const mwisForecastUrls = {
	'The Northwest Highlands': 'https://www.mwis.org.uk/forecasts/scottish/the-northwest-highlands',
	'West Highlands': 'https://www.mwis.org.uk/forecasts/scottish/west-highlands',
	'Cairngorms NP and Monadhliath': 'https://www.mwis.org.uk/forecasts/scottish/cairngorms-np-and-monadhliath',
	'Southeastern Highlands': 'https://www.mwis.org.uk/forecasts/scottish/southeastern-highlands'
};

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
