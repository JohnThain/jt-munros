// =====================================================
// JT's Munros - Main Application
// Map initialisation, Munro data, intervisibility,
// search and application controls.
// =====================================================

// =====================================================
// Map Initialisation
// Create the Leaflet map using the CRS and zoom limits
// defined by the selected basemap in basemaps.js.
// =====================================================

const map = L.map('map', {
    crs: basemaps[activeBasemap].crs,
    maxZoom: basemaps[activeBasemap].maxZoom
});

// Share-link support.
const urlParams = new URLSearchParams(window.location.search);
const requestedMunro = urlParams.get('munro');

//map.setView([57.0, -4.5], 7);
map.setView([56.80, -5.00], 12);
addBasemap(map);

// Add metric scale bar.
L.control.scale({imperial: false}).addTo(map);

// Munro data and map layer state.
let munroLayer;
let munroData;
let selectionLayer;
let sharedMunroMarker = null;
let intervisibilityData = {};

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
				map.setView(
					sharedMunroMarker.getLatLng(),
					activeBasemap === 'customBenNevis' ? 13 : 7
				);
				sharedMunroMarker.openPopup();

			} else if (activeBasemap === 'customBenNevis') {
				// Centre the experimental basemap on Ben Nevis.
				map.setView([56.7969, -5.0036], 13);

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
// Highlight Selected Munros
// Display matching summits and zoom to their extent.
// Optionally highlight an observer summit in red.
// =====================================================

function highlightSelectedMunros(matches, padding = [20, 20], observerFeature = null) {
    if (selectionLayer) {
        map.removeLayer(selectionLayer);
    }

    selectionLayer = L.layerGroup();
    const bounds = L.latLngBounds();

    // Highlight matching Munros.
    matches.forEach(feature => {
        const coords = feature.geometry.coordinates;
        const latlng = crs.unproject(L.point(coords[0], coords[1]));

        L.circleMarker(latlng, {
            radius: 12,
            color: '#ffff00',
            weight: 3,
            fillOpacity: 0
        }).addTo(selectionLayer);

        bounds.extend(latlng);
    });

    // Highlight the observer Munro when provided.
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

    selectionLayer.addTo(map);
    map.closePopup();

    if (bounds.isValid()) {
        map.fitBounds(bounds, {padding: padding});
    }

    return bounds;
}

// =====================================================
// SMC Section/MWIS Area/Intervisibility hyperlink clicked.
// =====================================================

document.addEventListener('click', function (e) {

	if (e.target.classList.contains('smc-section-link')) {
		e.preventDefault();

		const section = e.target.dataset.section;
		const matches = munroData.features.filter(f => f.properties.section_name === section);

		highlightSelectedMunros(matches);

		console.log('SMC:', section, 'Matches:', matches.length);
	}

	if (e.target.classList.contains('mwis-area-link')) {
		e.preventDefault();

		const area = e.target.dataset.area;
		const matches = munroData.features.filter(f => f.properties.mwis_area === area);

		highlightSelectedMunros(matches);

		console.log('MWIS:', area, 'Matches:', matches.length);
	}

	if (e.target.classList.contains('visibility-link')) {
		e.preventDefault();

		const observerId = e.target.dataset.id;
		const visibleIds = intervisibilityData[observerId].visible;

		const matches = munroData.features.filter(f =>
			visibleIds.includes(f.properties.id)
		);

		const observerFeature = munroData.features.find(f =>
			f.properties.id == observerId
		);

		highlightSelectedMunros(matches, [0, 0], observerFeature);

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

// =====================================================
// MWIS Forecast URLs
// =====================================================

const mwisForecastUrls = {
	'The Northwest Highlands': 'https://www.mwis.org.uk/forecasts/scottish/the-northwest-highlands',
	'West Highlands': 'https://www.mwis.org.uk/forecasts/scottish/west-highlands',
	'Cairngorms NP and Monadhliath': 'https://www.mwis.org.uk/forecasts/scottish/cairngorms-np-and-monadhliath',
	'Southeastern Highlands': 'https://www.mwis.org.uk/forecasts/scottish/southeastern-highlands'
};
