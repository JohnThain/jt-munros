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

// Ordnance Survey Leisure mapping.
function addBasemap(map) {
    L.tileLayer(
        `https://api.os.uk/maps/raster/v1/zxy/Leisure_27700/{z}/{x}/{y}.png?key=${apiKey}`,
        {
            attribution:
                '&copy; Crown copyright and database rights ' +
                new Date().getFullYear() + ' Ordnance Survey',
            maxZoom: 9
        }
    ).addTo(map);
}