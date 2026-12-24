// =====================================================
// OSGM15 Elevation Correction
// Loads the OSGM15 grid and provides height corrections
// for converting GPS ellipsoidal elevations to ODN.
// =====================================================

let osgm15Grid = null;


// =====================================================
// Load OSGM15 Grid
// =====================================================

async function loadOSGM15() {
	try {
		// Load grid metadata.
		const metadataResponse = await fetch('data/osgm15/osgm15.json');

		if (!metadataResponse.ok) {
			throw new Error('OSGM15 metadata could not be loaded');
		}

		const metadata = await metadataResponse.json();

		// Load binary correction values.
		const binaryResponse = await fetch('data/osgm15/osgm15.bin');

		if (!binaryResponse.ok) {
			throw new Error('OSGM15 binary grid could not be loaded');
		}

		const buffer = await binaryResponse.arrayBuffer();

		// Verify file dimensions.
		const expectedBytes = metadata.width * metadata.height * 4;

		if (buffer.byteLength !== expectedBytes) {
			throw new Error('OSGM15 binary file size mismatch');
		}

		// Store metadata and binary data.
		osgm15Grid = {
			metadata: metadata,
			data: new DataView(buffer)
		};

		console.log('OSGM15 loaded successfully:', metadata.width, 'x', metadata.height, 'cells');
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
    if (c0 < 0 || r0 < 0 || c0 >= metadata.width - 1 ||
        r0 >= metadata.height - 1) {
        return null;
    }

    // Fractional position between grid cells
    const fx = col - c0;
    const fy = row - r0;

    // Read a Float32 value from the binary grid
    function readValue(r, c) {
        const byteOffset = (r * metadata.width + c) * 4;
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