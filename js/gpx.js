// =====================================================
// GPX Route Import
// Handles GPX file selection, loading and map display.
// Preserves separate track segments.
// =====================================================

let gpxLayer = null;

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

// =====================================================
// GPX Route Import
// Read a selected GPX file and display its route on the map.
// Preserve separate track segments and zoom to route extent.
// =====================================================

document.getElementById('gpx-file-input').addEventListener('change', function () {
	const file = this.files[0];
	const reader = new FileReader();

	reader.onload = function (e) {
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

		gpxLayer.on('loaded', function (e) {
			map.fitBounds(e.target.getBounds());
		});

		gpxLayer.addTo(map);
	};

	reader.readAsText(file);
});
