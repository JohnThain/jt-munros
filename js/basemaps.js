// =====================================================
// JT's Munros - Basemap Configuration
// Defines and loads the Ordnance Survey Leisure basemap.
// =====================================================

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