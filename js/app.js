// =====================================================
// British National Grid (EPSG:27700)
// Define the coordinate reference system used by
// Ordnance Survey raster mapping.
// =====================================================

const crs = new L.Proj.CRS(
    'EPSG:27700',
    '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 ' +
    '+x_0=400000 +y_0=-100000 +ellps=airy ' +
    '+towgs84=446.448,-125.157,542.06,' +
    '0.15,0.247,0.842,-20.489 +units=m +no_defs',
    {
        resolutions: [
            896, 448, 224, 112, 56, 28, 14,
            7, 3.5, 1.75, 0.875, 0.4375,
            0.21875, 0.109375
        ],
        origin: [-238375.0, 1376256.0]
    }
);

// =====================================================
// Map Initialisation
// Create the Leaflet map using the British National
// Grid coordinate system. Max zoom level is 9, OSM is 13
// =====================================================

const map = L.map('map', {
    crs: crs,
	maxZoom: 9
});

// Share-link support.
	const urlParams =
		new URLSearchParams(window.location.search);

	const requestedMunro =
		urlParams.get('munro');

map.setView(
    [57.0, -4.5],
    7
);

// Add metric scale bar.

L.control.scale({
    imperial: false
}).addTo(map);

// Layer used to store all Munro markers.

let munroLayer;
let munroData;
let selectionLayer;
let gpxLayer = null;

// =====================================================
// Ordnance Survey Leisure Mapping
// Main JT's Munros basemap using native EPSG:27700
// raster tiles from the OS Maps API.
// =====================================================

//const apiKey = 'O603GS9fvFwp8iZwjWaqP3F046JgpPTl'; //WLC
const apiKey = 'R6aU3Vv1jfZeyZJuACUnDW6maAeJRo9B'; //JT

L.tileLayer(
    `https://api.os.uk/maps/raster/v1/zxy/Leisure_27700/{z}/{x}/{y}.png?key=${apiKey}`,
    {
        attribution:
            '&copy; Crown copyright and database rights ' +
            new Date().getFullYear() +
            ' Ordnance Survey',
        maxZoom: 9
    }
).addTo(map);

// =====================================================
// Alternative OpenStreetMap Basemap
// Retained for testing and fallback purposes.
// Uncomment to use standard web mapping instead of
// OS Leisure mapping.
// =====================================================

/*
L.tileLayer(
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
        attribution:
            '&copy; OpenStreetMap contributors'
    }
).addTo(map);
*/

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
// Future enhancement:
// Experimental triangular selection halos.
// =====================================================

/*function createSelectionTriangleIcon() {

    return L.divIcon({
        className: '',
        html: `
            <div style="
                width:0;
                height:0;
                border-left:12px solid transparent;
                border-right:12px solid transparent;
                border-bottom:20px solid #ffff00;
                position:relative;
            ">
                <div style="
                    position:absolute;
                    left:-9px;
                    top:4px;
                    width:0;
                    height:0;
                    border-left:9px solid transparent;
                    border-right:9px solid transparent;
                    border-bottom:15px solid transparent;
                ">
                </div>
            </div>
        `,
        iconSize: [24, 20],
        iconAnchor: [12, 20]
    });

}*/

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

				const latlng = map.options.crs.unproject(
					L.point(
						coords[0],
						coords[1]
					)
				);

				bounds.extend(latlng);

				const colour = getMarkerColour(feature);

				const marker = L.marker(
					latlng,
					{
						icon: createTriangleIcon(colour)
					}
				);

				marker.feature = feature;

				const p = feature.properties;
				
				if (
					requestedMunro &&
					munroToSlug(p.name) === requestedMunro
				) {
					sharedMunroMarker = marker;
				}

				const shareUrl =
					`${window.location.origin}` +
					`?munro=${munroToSlug(p.name)}`;

				// Build ascended/not ascended status text.

				const status =
					p.done === 'Y'
						? '<span class="ascended">✓ Ascended</span>'
						: '<span class="not-ascended">✗ Not Ascended</span>';

				const mwisForecastUrl =
					mwisForecastUrls[feature.properties.mwis_area];

				const visibilityInfo =
					intervisibilityData[p.id];
					
				const visibleCount =
					visibilityInfo
						? visibilityInfo.count
						: 0;				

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

						${
							p.geograph_url ?
							`
							<p>
								<a href="${p.geograph_url}"
								   target="_blank">
								   View image on Geograph site
								</a>
							</p>
							`
							: ''
						}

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

					const shareLink =
						document.querySelector('.share-link');

					if (!shareLink) {
						return;
					}

					shareLink.addEventListener(
						'click',
						async function (e) {

							e.preventDefault();
							map.closePopup();

							try {

								await navigator.clipboard.writeText(
									this.dataset.shareUrl
								);

								const originalText = this.textContent;

								this.textContent = '✓ Link copied';

								setTimeout(() => {
									this.textContent = originalText;
								}, 1500);

							} catch (err) {

								console.error(
									'Clipboard copy failed',
									err
								);
								
								alert('Clipboard copy failed: ' + err);
								
							}
						}
					);

				});

				munroLayer.addLayer(marker);

			});

			munroLayer.addTo(map);

			if (sharedMunroMarker) {

				map.setView(
					sharedMunroMarker.getLatLng(),
					7
				);

				sharedMunroMarker.openPopup();

			} else {

				// Zoom map to show all Munros.
				map.fitBounds(bounds);

			}

		})

		.catch(error => {

			// Log dataset loading errors.

			console.error(
				'Failed to load munros.geojson',
				error
			);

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

        console.log(
            'Intervisibility data loaded:',
            Object.keys(data).length,
            'observer summits'
        );

        loadMunros();

    })

// =====================================================
// Photo Overlay
// Photo enlargement
// =====================================================

document.addEventListener('click', function (e) {

    if (e.target.classList.contains('popup-photo')) {

        const overlay =
            document.getElementById('photo-overlay');

        const overlayImage =
            document.getElementById('overlay-image');

        overlayImage.src =
            e.target.src;

        overlay.style.display =
            'block';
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
// SMC Section/MWIS Area hyperlink clicked.
// =====================================================

document.addEventListener('click', function (e) {
	
    if (e.target.classList.contains('smc-section-link')) {
		
		if (selectionLayer) {
			map.removeLayer(selectionLayer);
		}
		
		e.preventDefault();

		const section = e.target.dataset.section;

		const matches = munroData.features.filter(
			f => f.properties.section_name === section
		);

		selectionLayer = L.layerGroup();

		matches.forEach(feature => {

			const coords = feature.geometry.coordinates;

			const latlng = map.options.crs.unproject(
				L.point(
					coords[0],
					coords[1]
				)
			);

			L.circleMarker(latlng, {
				radius: 12,
				color: '#ffff00',
				weight: 3,
				fillOpacity: 0
			}).addTo(selectionLayer);
			
			/*L.marker(latlng, {
				icon: createSelectionTriangleIcon(),
				interactive: false
			}).addTo(selectionLayer);*/

		});

		selectionLayer.addTo(map);
		
		map.closePopup();

		const bounds = L.latLngBounds();

		matches.forEach(feature => {

			const coords = feature.geometry.coordinates;

			const latlng = map.options.crs.unproject(
				L.point(
					coords[0],
					coords[1]
				)
			);

			bounds.extend(latlng);

		});

		map.fitBounds(bounds, {
			padding: [20, 20]
		});

		console.log(
			'SMC:',
			section,
			'Matches:',
			matches.length
		);
	}

	if (e.target.classList.contains('mwis-area-link')) {

		if (selectionLayer) {
			map.removeLayer(selectionLayer);
		}

		e.preventDefault();
		map.closePopup();

		const area = e.target.dataset.area;

		const matches = munroData.features.filter(
			f => f.properties.mwis_area === area
		);

		selectionLayer = L.layerGroup();
		
		matches.forEach(feature => {

			const coords = feature.geometry.coordinates;

			const latlng = map.options.crs.unproject(
				L.point(
					coords[0],
					coords[1]
				)
			);

			L.circleMarker(latlng, {
				radius: 12,
				color: '#ffff00',
				weight: 3,
				fillOpacity: 0
			}).addTo(selectionLayer);
			
			/*L.marker(latlng, {
				icon: createSelectionTriangleIcon(),
				interactive: false
			}).addTo(selectionLayer);*/

		});
		
		selectionLayer.addTo(map);
		
		map.closePopup();
		
		const bounds = L.latLngBounds();

		matches.forEach(feature => {

			const coords = feature.geometry.coordinates;

			const latlng = map.options.crs.unproject(
				L.point(
					coords[0],
					coords[1]
				)
			);

			bounds.extend(latlng);

		});

		map.fitBounds(bounds, {
			padding: [20, 20]
		});
		
		console.log(
			'MWIS:',
			area,
			'Matches:',
			matches.length
		);
	}
	
	if (e.target.classList.contains('visibility-link')) {

        e.preventDefault();

        const observerId = e.target.dataset.id;

		const visibleIds =
			intervisibilityData[observerId].visible;

		if (selectionLayer) {
			map.removeLayer(selectionLayer);
		}

		e.preventDefault();
		map.closePopup();

		const matches = munroData.features.filter(
			f => visibleIds.includes(f.properties.id)
		);
		
		if (selectionLayer) {
			map.removeLayer(selectionLayer);
		}

		selectionLayer = L.layerGroup();
		
		matches.forEach(feature => {

			const coords = feature.geometry.coordinates;

			const latlng = map.options.crs.unproject(
				L.point(
					coords[0],
					coords[1]
				)
			);

			L.circleMarker(latlng, {
				radius: 12,
				color: '#ffff00',
				weight: 3,
				fillOpacity: 0
			}).addTo(selectionLayer);

		});
		
		selectionLayer.addTo(map);
		
		const observerFeature =
			munroData.features.find(
				f => f.properties.id == observerId
			);
		
		const bounds = L.latLngBounds();

		matches.forEach(feature => {

			const coords = feature.geometry.coordinates;

			const latlng = map.options.crs.unproject(
				L.point(
					coords[0],
					coords[1]
				)
			);

			bounds.extend(latlng);

		});
		
		if (observerFeature) {

			const coords =
				observerFeature.geometry.coordinates;

			const observerLatLng =
				map.options.crs.unproject(
					L.point(
						coords[0],
						coords[1]
					)
				);
				
				L.circleMarker(observerLatLng, {
					radius: 14,
					color: '#ff0000',
					weight: 4,
					fillOpacity: 0
				}).addTo(selectionLayer);

			bounds.extend(observerLatLng);

		}

		map.fitBounds(bounds);

		console.log(
			'Observer:',
			observerId,
			'Matches:',
			matches.length
		);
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

    const searchText = document.getElementById('search-input')
        .value
        .trim()
        .toLowerCase();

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

				map.setView(
					layer.getLatLng(),
					Math.max(currentZoom, 7)
				);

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
// GPX Route Control
// Test for click on GPX Button
// =====================================================

document.getElementById('gpx-button').addEventListener('click', function () {

    if (gpxLayer) {

        map.removeLayer(gpxLayer);
        gpxLayer = null;

        return;
    }

    document.getElementById('gpx-file-input').click();

});

document.getElementById('gpx-file-input').addEventListener('change', function () {

    const file = this.files[0];

    const reader = new FileReader();

    reader.onload = function(e) {
        console.log('GPX file read successfully');
		
		gpxLayer = new L.GPX(e.target.result, {
			async: true,

			gpx_options: {
				joinTrackSegments: false
			},
			
			marker_options: {
				iconSize: [16, 22],
				iconAnchor: [8, 22]
			},
			
			polyline_options: {
				color: '#cc00cc',
				weight: 5,
				opacity: 0.7
			}
		});

		gpxLayer.on('loaded', function(e) {
			map.fitBounds(e.target.getBounds());
		});

		gpxLayer.addTo(map);
    };

    reader.readAsText(file);

});

// =====================================================
// Locate Me
// Store and display the user's location and accuracy.
// =====================================================

document.getElementById('locate-button').addEventListener('click', function () {

    map.locate({
        setView: true,
        maxZoom: 8,
        enableHighAccuracy: true
    });

});

let locationMarker;
let accuracyCircle;
let currentElevation = null;
let trackingActive = false;
let watchId = null;
let previousLatLng = null;
let currentBearing = 0;
let routeRecordingActive = false;
let recordedTrack = [];
let recordedRouteLine = null;
const MAX_RECORDING_GAP_MS = 60000;
const MIN_RECORDING_INTERVAL_MS = 3000;
let recordedSegments = [];
let recordingWakeLock = null;
let recordingWakeLockRequest = null;
let recordingKeepScreenAwake = false;

// =====================================================
// Screen Wake Lock for route recording
// =====================================================

async function requestRecordingWakeLock() {

    if (!recordingKeepScreenAwake ||
		!routeRecordingActive ||
        !('wakeLock' in navigator) ||
        document.visibilityState !== 'visible' ||
        recordingWakeLock ||
        recordingWakeLockRequest) {
        return;
    }

    try {

        recordingWakeLockRequest =
            navigator.wakeLock.request('screen');

        const lock = await recordingWakeLockRequest;

        // Recording may have stopped while awaiting the lock
        if (!routeRecordingActive) {
            await lock.release();
            return;
        }

        recordingWakeLock = lock;

        lock.addEventListener('release', () => {

            if (recordingWakeLock === lock) {
                recordingWakeLock = null;
            }

            console.log('Recording screen wake lock released');

        });

        console.log('Recording screen wake lock active');

    } catch (error) {

        console.warn(
            'Could not activate screen wake lock:',
            error
        );

    } finally {

        recordingWakeLockRequest = null;

    }

}


function releaseRecordingWakeLock() {

    if (recordingWakeLock) {

        const lock = recordingWakeLock;

        recordingWakeLock = null;

        lock.release().catch(error => {
            console.warn('Wake lock release failed:', error);
        });

    }

}


// Reacquire wake lock when returning to the page
document.addEventListener('visibilitychange', () => {

    if (document.visibilityState === 'visible' &&
        routeRecordingActive) {

        requestRecordingWakeLock();

    }

});

// =====================================================
// OSGM15 elevation correction grid
// =====================================================

let osgm15Grid = null;

async function loadOSGM15() {

    try {

        // Load grid metadata
        const metadataResponse = await fetch(
            'data/osgm15/osgm15.json'
        );

        if (!metadataResponse.ok) {
            throw new Error('OSGM15 metadata could not be loaded');
        }

        const metadata = await metadataResponse.json();

        // Load binary correction values
        const binaryResponse = await fetch(
            'data/osgm15/osgm15.bin'
        );

        if (!binaryResponse.ok) {
            throw new Error('OSGM15 binary grid could not be loaded');
        }

        const buffer = await binaryResponse.arrayBuffer();

        // Verify file dimensions
        const expectedBytes =
            metadata.width * metadata.height * 4;

        if (buffer.byteLength !== expectedBytes) {
            throw new Error('OSGM15 binary file size mismatch');
        }

        // Store metadata and binary data
        osgm15Grid = {
            metadata: metadata,
            data: new DataView(buffer)
        };

        console.log(
            'OSGM15 loaded successfully:',
            metadata.width,
            'x',
            metadata.height,
            'cells'
        );

        return true;

    } catch (error) {

        osgm15Grid = null;

        console.error('OSGM15 loading failed:', error);

        return false;

    }

}

// =====================================================
// Get OSGM15 Correction
// =====================================================

function getOSGM15Correction(lon, lat) {

    // Check grid availability and coordinates
    if (!osgm15Grid ||
        !Number.isFinite(lon) ||
        !Number.isFinite(lat)) {
        return null;
    }

    const { metadata, data } = osgm15Grid;

    // Convert geographical coordinates to grid position
    const col = (lon - metadata.x0) / metadata.dx;
    const row = (lat - metadata.y0) / metadata.dy;

    const c0 = Math.floor(col);
    const r0 = Math.floor(row);

    // Check that all four surrounding cells exist
    if (c0 < 0 || r0 < 0 ||
        c0 >= metadata.width - 1 ||
        r0 >= metadata.height - 1) {
        return null;
    }

    // Fractional position between grid cells
    const fx = col - c0;
    const fy = row - r0;

    // Read a Float32 value from the binary grid
    function readValue(r, c) {

        const byteOffset =
            (r * metadata.width + c) * 4;

        return data.getFloat32(byteOffset, true);

    }

    // Four surrounding correction values
    const v00 = readValue(r0, c0);
    const v10 = readValue(r0, c0 + 1);
    const v01 = readValue(r0 + 1, c0);
    const v11 = readValue(r0 + 1, c0 + 1);

    // Reject missing correction values
    if (![v00, v10, v01, v11].every(Number.isFinite)) {
        return null;
    }

    // Bilinear interpolation
    const correction =
        v00 * (1 - fx) * (1 - fy) +
        v10 * fx * (1 - fy) +
        v01 * (1 - fx) * fy +
        v11 * fx * fy;

    return correction;

}

// =====================================================
// MWIS Forecast URLs
// =====================================================

const mwisForecastUrls = {

    "The Northwest Highlands":
        "https://www.mwis.org.uk/forecasts/scottish/the-northwest-highlands",

    "West Highlands":
        "https://www.mwis.org.uk/forecasts/scottish/west-highlands",

    "Cairngorms NP and Monadhliath":
        "https://www.mwis.org.uk/forecasts/scottish/cairngorms-np-and-monadhliath",

    "Southeastern Highlands":
        "https://www.mwis.org.uk/forecasts/scottish/southeastern-highlands"

};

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
        .bindPopup(
			'<strong>Your Location</strong><br>' +
			(currentElevation !== null
				? 'Elevation: ' + currentElevation + ' m<br>'
				: '') +
			'Accuracy: ' +
			Math.round(accuracy) +
			' m'
	);

    accuracyCircle = L.circle(latlng, {
        radius: accuracy,
        color: '#136aec',
        fillColor: '#136aec',
        fillOpacity: 0.15
    }).addTo(map);
}

// =====================================================
// Get Elevation for Current Location from 
// open-meteo.com
// =====================================================

async function fetchElevation(lat, lon) {

    try {

        const response = await fetch(
            `https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`
        );

        const data = await response.json();

        if (
            !response.ok ||
            !data.elevation ||
            data.elevation.length === 0
        ) {
            return null;
        }

        return Math.round(
            data.elevation[0]
        );

    } catch (error) {

        console.error(
            'Elevation lookup failed:',
            error
        );

        return null;
    }
}

// =====================================================
// Calculate Bearing - that user is walking on
// =====================================================

function calculateBearing(start, end) {

    const lat1 = start.lat * Math.PI / 180;
    const lat2 = end.lat * Math.PI / 180;

    const dLon =
        (end.lng - start.lng) *
        Math.PI / 180;

    const y = Math.sin(dLon) * Math.cos(lat2);

    const x =
        Math.cos(lat1) *
        Math.sin(lat2) -
        Math.sin(lat1) *
        Math.cos(lat2) *
        Math.cos(dLon);

    let bearing =
        Math.atan2(y, x) *
        180 / Math.PI;

    bearing =
        (bearing + 360) % 360;

    return bearing;

}

// =====================================================
// Update Tracking Display
// =====================================================

function updateTrackingDisplay(latlng, accuracy) {

    let markerRadius;

    if (accuracy <= 10) {
        markerRadius = 6;
    } else if (accuracy <= 20) {
        markerRadius = 8;
    } else if (accuracy <= 50) {
        markerRadius = 10;
    } else {
        markerRadius = 12;
    }

    if (locationMarker) {
        map.removeLayer(locationMarker);
    }

    if (accuracyCircle) {
        map.removeLayer(accuracyCircle);
    }
	
	locationMarker = L.marker(latlng, {
		//high layer priority to draw on top start/end route markers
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
// Capture GPS positions
// =====================================================

function recordRoutePosition(position) {

    if (!routeRecordingActive) return;

    const lat = position.coords.latitude;
    const lon = position.coords.longitude;
    const timestamp = position.timestamp;

    // Validate the GPS observation
    if (!Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        !Number.isFinite(timestamp)) {
        return;
    }

    // Get the previous recorded position
    const previousPoint =
        recordedTrack[recordedTrack.length - 1];

    let newSegment = false;

    if (previousPoint) {

        const previousTime =
            Date.parse(previousPoint.timestamp);

        const timeGap = timestamp - previousTime;

        // Ignore duplicate or out-of-order timestamps
        if (timeGap <= 0) return;

        // Detect recording interruptions
        if (timeGap > MAX_RECORDING_GAP_MS) {

            newSegment = true;

            console.log(
                'GPS recording gap:',
                Math.round(timeGap / 1000),
                'seconds'
            );

        } else if (timeGap < MIN_RECORDING_INTERVAL_MS) {

            // Too soon since previous recorded position
            return;

        }

    }

    // Store the accepted GPS position
    const point = {
        lat: lat,
        lon: lon,
        timestamp: new Date(timestamp).toISOString(),
        elevation: position.coords.altitude,
        accuracy: position.coords.accuracy,
		altitudeAccuracy: position.coords.altitudeAccuracy
    };

    recordedTrack.push(point);

    // Create a new segment when necessary
    if (recordedSegments.length === 0 || newSegment) {
        recordedSegments.push([]);
    }

    // Add point to current segment
    recordedSegments[recordedSegments.length - 1].push(point);

    // Update displayed route
    if (recordedRouteLine) {

        const lineSegments = recordedSegments.map(segment =>
            segment.map(p => [p.lat, p.lon])
        );

        recordedRouteLine.setLatLngs(lineSegments);

    }

    console.log(
        'Recorded points:',
        recordedTrack.length,
        'Segments:',
        recordedSegments.length
    );

}

// =====================================================
// Save recorded track
// =====================================================

function saveRecordedTrackGPX() {

    if (recordedTrack.length < 2) {
        alert('Not enough GPS points to save a route.');
        return;
    }

	// Do not export until elevation corrections are available
	if (!osgm15Grid) {
		alert(
			'OSGM15 elevation data is not available. ' +
			'The recording has been retained. Please try saving again.'
		);
		return;
	}

    const trackName = 'JT Munros Recorded Walk';

    const trackSegments = recordedSegments.map(segment => {

    const trackPoints = segment.map(point => {

        let xml =
            `      <trkpt lat="${point.lat}" lon="${point.lon}">\n`;

        // Convert GPS ellipsoidal height to ODN height
		if (Number.isFinite(point.elevation)) {

			const correction = getOSGM15Correction(
				point.lon,
				point.lat
			);

			if (correction !== null) {

				const odnElevation =
					point.elevation - correction;

				xml +=
					`        <ele>${odnElevation.toFixed(2)}</ele>\n`;

			}

		}

        xml +=
            `        <time>${point.timestamp}</time>\n`;

        xml +=
            `      </trkpt>`;

        return xml;

    }).join('\n');

    return `    <trkseg>
		${trackPoints}
			</trkseg>`;

}).join('\n');

    const gpx = `<?xml version="1.0" encoding="UTF-8"?>
	<gpx version="1.1"
		 creator="JT's Munros"
		 xmlns="http://www.topografix.com/GPX/1/1">
	  <trk>
		<name>${trackName}</name>
	${trackSegments}
	  </trk>
	</gpx>`;

    const blob = new Blob([gpx], {
        type: 'application/gpx+xml;charset=utf-8'
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    // Generate filename using local date and time
	const now = new Date();

	const pad = value => String(value).padStart(2, '0');

	const date =
		`${now.getFullYear()}-` +
		`${pad(now.getMonth() + 1)}-` +
		`${pad(now.getDate())}`;

	const time =
		`${pad(now.getHours())}` +
		`${pad(now.getMinutes())}` +
		`${pad(now.getSeconds())}`;

	link.href = url;
	link.download = `JT-Munros-Walk-${date}-${time}.gpx`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 60000);

    console.log(
        'GPX exported:',
        recordedTrack.length,
        'track points'
    );

}

// =====================================================
// Location Found
// Display the user's position and an accuracy circle.
// =====================================================

map.on('locationfound', function (e) {

    fetchElevation(
        e.latlng.lat,
        e.latlng.lng
    )
    .then(elevation => {
		
        currentElevation = elevation;

        updateLocationDisplay(
            e.latlng,
            e.accuracy
        );

        locationMarker.openPopup();

    });

});

document.getElementById('track-button').addEventListener('click', function () {

    const trackButton =
        document.getElementById('track-button');

    if (!trackingActive) {

        trackingActive = true;

        trackButton.style.background = '#dff0d8';
        trackButton.title = 'Stop live tracking';

        watchId = navigator.geolocation.watchPosition(

            function (position) {

                const latlng = L.latLng(
				
                    position.coords.latitude,
                    position.coords.longitude
                );
				
				if (routeRecordingActive) {

					recordedTrack.push({
						lat: position.coords.latitude,
						lon: position.coords.longitude,
						timestamp: new Date().toISOString()
					});

					console.log(
						'Recorded points:',
						recordedTrack.length
					);

				}
				
				if (previousLatLng) {

					currentBearing =
						calculateBearing(
							previousLatLng,
							latlng
						);

				}

				previousLatLng = latlng;
				
				console.log(
					'Bearing:',
					Math.round(currentBearing)
				);

                console.log(
                    'Tracking update:',
                    position.coords.latitude,
                    position.coords.longitude
                );

                /*fetchElevation(
                    position.coords.latitude,
                    position.coords.longitude
                )
                .then(elevation => {

                    currentElevation = elevation;*/

                    updateTrackingDisplay(
                        latlng,
                        position.coords.accuracy
                    );

                /*});*/
				
            },

            function (error) {

                console.error(
                    'Tracking error:',
                    error.message
                );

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
// Record Route event listener
// =====================================================

document.getElementById('record-route-button')
    .addEventListener('click', function () {

        const recordIcon =
            document.getElementById('record-route-icon');

        if (!routeRecordingActive) {

            // Start a new recording

            if (!navigator.geolocation) {
                alert('Geolocation is not supported by this browser.');
                return;
            }

            recordedTrack = [];
			recordedSegments = [];
			
			recordingKeepScreenAwake = window.confirm(
				'Keep screen awake while recording?\n\n' +
				'OK: Keep screen on.\n' +
				'Cancel: Allow normal screen timeout.\n\n' +
				'Recording will start either way.'
			);
			
            routeRecordingActive = true;
			requestRecordingWakeLock();
			
			// Load elevation corrections for GPX export
			loadOSGM15();
			
			// Remove any previously recorded route from the map
			if (recordedRouteLine) {
				map.removeLayer(recordedRouteLine);
			}

			// Create a new empty route polyline
			recordedRouteLine = L.polyline([], {
				color: '#ff0000',
				weight: 4,
				opacity: 0.9
			}).addTo(map);

            recordingWatchId =
                navigator.geolocation.watchPosition(
                    recordRoutePosition,

                    function (error) {
                        console.error(
                            'Route recording GPS error:',
                            error.message
                        );

                        if (error.code === 1) {
                            routeRecordingActive = false;
							releaseRecordingWakeLock();

                            navigator.geolocation.clearWatch(
                                recordingWatchId
                            );

                            recordingWatchId = null;

                            recordIcon.src =
                                'images/start-recording.svg';
                        }
                    },

                    {
                        enableHighAccuracy: true,
                        maximumAge: 0,
                        timeout: 15000
                    }
                );

            recordIcon.src =
                'images/stop-recording.svg';

            this.title = 'Stop route recording';

            console.log('Route recording started');

        } else {

            // Stop recording

            routeRecordingActive = false;
			releaseRecordingWakeLock();

            if (recordingWatchId !== null) {
                navigator.geolocation.clearWatch(
                    recordingWatchId
                );

                recordingWatchId = null;
            }

            recordIcon.src =
                'images/start-recording.svg';

            this.title = 'Start route recording';

            console.log(
                'Route recording stopped. Points collected:',
                recordedTrack.length
            );

			saveRecordedTrackGPX();

        }

    });