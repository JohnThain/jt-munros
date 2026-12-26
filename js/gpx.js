// =====================================================
// JT's Munros - GPX Functionality
// Import and display GPX routes, record GPS tracks,
// manage recording Screen Wake Lock, and export
// recorded routes as GPX files.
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

// GPS route recording state
let routeRecordingActive = false;
let recordingWatchId = null;
let recordedTrack = [];
let recordedRouteLine = null;
const MAX_RECORDING_GAP_MS = 60000;
const MIN_RECORDING_INTERVAL_MS = 3000;
let recordedSegments = [];

// Screen Wake Lock state
let recordingWakeLock = null;
let recordingWakeLockRequest = null;
let recordingKeepScreenAwake = false;

// =====================================================
// Capture GPS positions
// =====================================================

function recordRoutePosition(position) {
    if (!routeRecordingActive) {
		return;
	}

    const lat = position.coords.latitude;
    const lon = position.coords.longitude;
    const timestamp = position.timestamp;

    // Validate the GPS observation
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(timestamp)) {
        return;
    }

    // Get the previous recorded position
    const previousPoint = recordedTrack[recordedTrack.length - 1];

    let newSegment = false;

    if (previousPoint) {
        const previousTime = Date.parse(previousPoint.timestamp);
        const timeGap = timestamp - previousTime;

        // Ignore duplicate or out-of-order timestamps
        if (timeGap <= 0) {
			return;
		}

        // Detect recording interruptions
        if (timeGap > MAX_RECORDING_GAP_MS) {
            newSegment = true;
            console.log('GPS recording gap:', Math.round(timeGap / 1000), 'seconds');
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
        const lineSegments = recordedSegments.map(segment => segment.map(p => [p.lat, p.lon]));
        recordedRouteLine.setLatLngs(lineSegments);
    }

    console.log('Recorded points:', recordedTrack.length, 'Segments:', recordedSegments.length);
}

// =====================================================
// Screen Wake Lock for route recording
// =====================================================

async function requestRecordingWakeLock() {
	if (!recordingKeepScreenAwake || !routeRecordingActive ||
		!('wakeLock' in navigator) || document.visibilityState !== 'visible' ||
		recordingWakeLock || recordingWakeLockRequest) {
		return;
	}

	try {
		recordingWakeLockRequest = navigator.wakeLock.request('screen');
		const lock = await recordingWakeLockRequest;

		// Recording may have stopped while awaiting the lock.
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
		console.warn('Could not activate screen wake lock:', error);
	} finally {
		recordingWakeLockRequest = null;
	}
}

// Release the screen wake lock when route recording stops.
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
    if (document.visibilityState === 'visible' && routeRecordingActive) {
        requestRecordingWakeLock();
    }
});

// =====================================================
// Save Recorded Track as GPX
// =====================================================

function saveRecordedTrackGPX() {
	if (recordedTrack.length < 2) {
		alert('Not enough GPS points to save a route.');
		return;
	}

	// Do not export until elevation corrections are available.
	if (!osgm15Grid) {
		alert('OSGM15 elevation data is not available. ' +
			'The recording has been retained. Please try saving again.'
		);
		return;
	}

	const trackName = 'JT Munros Recorded Walk';

	const trackSegments = recordedSegments.map(segment => {
		const trackPoints = segment.map(point => {
			let xml = `      <trkpt lat="${point.lat}" lon="${point.lon}">\n`;

			// Convert GPS ellipsoidal height to ODN height.
			if (Number.isFinite(point.elevation)) {
				const correction = getOSGM15Correction(point.lon, point.lat);

				if (correction !== null) {
					const odnElevation = point.elevation - correction;
					xml += `        <ele>${odnElevation.toFixed(2)}</ele>\n`;
				}
			}

			xml += `        <time>${point.timestamp}</time>\n`;
			xml += `      </trkpt>`;
			return xml;
		}).join('\n');

		return `    <trkseg> ${trackPoints} </trkseg>`;
	}).join('\n');

	const gpx = `<?xml version="1.0" encoding="UTF-8"?>
	<gpx version="1.1" creator="JT's Munros" xmlns="http://www.topografix.com/GPX/1/1">
	  <trk> <name>${trackName}</name>
	${trackSegments}
	  </trk>
	</gpx>`;

	const blob = new Blob([gpx], {type: 'application/gpx+xml;charset=utf-8'});
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');

	// Generate filename using local date and time.
	const now = new Date();
	const pad = value => String(value).padStart(2, '0');

	const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
	const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

	link.href = url;
	link.download = `JT-Munros-Walk-${date}-${time}.gpx`;

	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);

	setTimeout(() => {
		URL.revokeObjectURL(url);
	}, 60000);

	console.log('GPX exported:', recordedTrack.length, 'track points');
}

// =====================================================
// Record Route Button
// Start and stop GPS route recording, manage Screen
// Wake Lock and export the recorded route as GPX.
// =====================================================

document.getElementById('record-route-button').addEventListener('click', function () {
	const recordIcon = document.getElementById('record-route-icon');

	if (!routeRecordingActive) {
		// Start a new recording.
		if (!navigator.geolocation) {
			alert('Geolocation is not supported by this browser.');
			return;
		}

		recordedTrack = [];
		recordedSegments = [];

		// Ask whether to keep the screen awake during recording.
		recordingKeepScreenAwake = window.confirm(
			'Keep screen awake while recording?\n\n' +
			'OK: Keep screen on.\n' +
			'Cancel: Allow normal screen timeout.\n\n' +
			'Recording will start either way.'
		);

		routeRecordingActive = true;
		requestRecordingWakeLock();

		// Load elevation corrections for GPX export.
		loadOSGM15();

		// Remove any previously recorded route from the map.
		if (recordedRouteLine) {
			map.removeLayer(recordedRouteLine);
		}

		// Create a new empty route polyline.
		recordedRouteLine = L.polyline([], {
			color: '#ff0000',
			weight: 4,
			opacity: 0.9
		}).addTo(map);

		// Start monitoring GPS positions independently of Track Me.
		recordingWatchId = navigator.geolocation.watchPosition(
			recordRoutePosition,
			function (error) {
				console.error('Route recording GPS error:', error.message);

				if (error.code === 1) {
					routeRecordingActive = false;
					releaseRecordingWakeLock();
					navigator.geolocation.clearWatch(recordingWatchId);
					recordingWatchId = null;
					recordIcon.src = 'images/start-recording.svg';
				}
			},
			{
				enableHighAccuracy: true,
				maximumAge: 0,
				timeout: 15000
			}
		);

		recordIcon.src = 'images/stop-recording.svg';
		this.title = 'Stop route recording';
		console.log('Route recording started');

	} else {
		// Stop recording.
		routeRecordingActive = false;
		releaseRecordingWakeLock();

		if (recordingWatchId !== null) {
			navigator.geolocation.clearWatch(recordingWatchId);
			recordingWatchId = null;
		}

		recordIcon.src = 'images/start-recording.svg';
		this.title = 'Start route recording';
		console.log('Route recording stopped. Points collected:', recordedTrack.length);

		saveRecordedTrackGPX();
	}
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
