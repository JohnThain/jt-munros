// =====================================================
// JT's Munros - Basemap Configuration
// Defines and loads the Ordnance Survey Leisure basemap.
// =====================================================

// =====================================================
// British National Grid (EPSG:27700)
// Coordinate reference system for OS raster mapping.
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

// Ordnance Survey Maps API key.
const apiKey = 'R6aU3Vv1jfZeyZJuACUnDW6maAeJRo9B'; //JT

// =====================================================
// Basemap Configuration
// Select the active basemap and its map settings.
// =====================================================

// Available basemaps:
// 'osLeisure'     - Ordnance Survey Leisure (EPSG:27700)
// 'openStreetMap' - OpenStreetMap (EPSG:3857)

//const activeBasemap = 'osLeisure';
//const activeBasemap = 'openStreetMap';
const activeBasemap = 'customBenNevis';

const basemaps = {
    osLeisure: {
        crs: crs,
        maxZoom: 9,
        tileUrl:
            `https://api.os.uk/maps/raster/v1/zxy/Leisure_27700/{z}/{x}/{y}.png?key=${apiKey}`,
        attribution:
            '&copy; Crown copyright and database rights ' +
            new Date().getFullYear() + ' Ordnance Survey'
    },

    openStreetMap: {
        crs: L.CRS.EPSG3857,
        maxZoom: 19,
        tileUrl:
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution:
            '&copy; OpenStreetMap contributors'
    },
	
	customBenNevis: {
		crs: L.CRS.EPSG3857,
		minZoom: 11,
		maxZoom: 14,
		maxNativeZoom: 13,
		tileUrl:
			'tiles/ben-nevis/{z}/{x}/{y}.png',
		attribution:
			'&copy; OpenStreetMap contributors | ' +
			'&copy; Crown copyright and database rights ' +
			new Date().getFullYear() + ' Ordnance Survey'
	}
};

// =====================================================
// Add Selected Basemap
// Load the tile layer defined by the active configuration.
// =====================================================

function addBasemap(map) {
    const config = basemaps[activeBasemap];

    L.tileLayer(config.tileUrl, {
        attribution: config.attribution,
        minZoom: config.minZoom,
		maxZoom: config.maxZoom,
		maxNativeZoom: config.maxNativeZoom
    }).addTo(map);
}