// Live facility data adapter.
// The government directory is bundled for offline resilience. Nearby results are
// refreshed from OpenStreetMap when the user grants location access.
(function () {
  'use strict';

  var DIRECTORY_URL = '../data/realHospitals.json';
  var OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function numberOrNull(value) {
    var number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function toFacility(record, source) {
    var lat = numberOrNull(record.latitude || record.lat);
    var lng = numberOrNull(record.longitude || record.lng);
    var address = record.address || record.area || record.display_name || 'Location unavailable';
    var specialties = Array.isArray(record.specialties)
      ? record.specialties
      : String(record.specialties || 'General medicine').split(/[,;\n]/).map(function (item) { return item.trim(); }).filter(Boolean);

    return {
      id: record.id || ('live-' + String(record.name || 'hospital').toLowerCase().replace(/[^a-z0-9]+/g, '-')),
      name: record.name || 'Unnamed healthcare facility',
      shortName: record.name || 'Healthcare facility',
      type: record.type || record.careType || 'Healthcare facility',
      typeBadge: record.typeBadge || record.category || 'Directory listing',
      area: record.area || record.address || record.display_name || 'Area unavailable',
      city: record.city || record.district || record.state || '',
      distanceKm: numberOrNull(record.distanceKm),
      pincode: record.pincode || '',
      accreditation: record.accreditation ? [record.accreditation] : [],
      rating: numberOrNull(record.rating),
      reviewsCount: numberOrNull(record.reviewsCount) || 0,
      phone: record.phone || '',
      timing: record.timing || 'Contact facility for current hours',
      emergency: /yes|24|emergency/i.test(String(record.emergencyServices || '')),
      cashlessInsurance: false,
      govtSchemes: [],
      tpas: [],
      pricingTier: 'directory',
      lat: lat,
      lng: lng,
      description: source + '. Prices and scheme participation are not verified in this listing.',
      features: ['Verify services, availability, and tariffs directly with the facility'],
      specialties: specialties,
      procedureCosts: {},
      source: source,
      website: record.website || ''
    };
  }

  function distanceKm(lat1, lng1, lat2, lng2) {
    var radius = 6371;
    var dLat = (lat2 - lat1) * Math.PI / 180;
    var dLng = (lng2 - lng1) * Math.PI / 180;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function getLocation() {
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by this browser.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        function (position) { resolve(position.coords); },
        function () { reject(new Error('Location access was denied.')); },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    });
  }

  async function loadDirectory() {
    var response = await fetch(DIRECTORY_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error('Government hospital directory could not be loaded.');
    var records = await response.json();
    return records.map(function (record) { return toFacility(record, 'Government hospital directory'); });
  }

  async function loadNearby(coords) {
    var query = '[out:json][timeout:15];(nwr["amenity"="hospital"](around:25000,' +
      coords.latitude + ',' + coords.longitude + ');nwr["healthcare"="hospital"](around:25000,' +
      coords.latitude + ',' + coords.longitude + '););out center tags;';
    var response = await fetch(OVERPASS_URL + '?data=' + encodeURIComponent(query), { cache: 'no-store' });
    if (!response.ok) throw new Error('Nearby facility service returned an error.');
    var payload = await response.json();
    return (payload.elements || []).map(function (item) {
      var tags = item.tags || {};
      var lat = item.lat || (item.center && item.center.lat);
      var lng = item.lon || (item.center && item.center.lon);
      var facility = toFacility({
        id: 'osm-' + item.type + '-' + item.id,
        name: tags.name || tags['name:en'],
        address: [tags['addr:street'], tags['addr:city']].filter(Boolean).join(', '),
        area: tags['addr:suburb'] || tags['addr:city'] || 'Nearby',
        phone: tags.phone || tags['contact:phone'],
        website: tags.website || tags['contact:website'],
        emergencyServices: tags.emergency,
        specialties: tags.healthcare_speciality || tags['healthcare:speciality'],
        latitude: lat,
        longitude: lng,
        type: 'Hospital',
        category: 'OpenStreetMap listing'
      }, 'OpenStreetMap');
      facility.distanceKm = distanceKm(coords.latitude, coords.longitude, facility.lat, facility.lng);
      return facility;
    }).filter(function (facility) { return facility.name && facility.lat !== null && facility.lng !== null; })
      .sort(function (a, b) { return a.distanceKm - b.distanceKm; });
  }

  window.CareCostLiveData = {
    escapeHtml: escapeHtml,
    loadForMap: async function () {
      var bundled = window.CareCostFacilities || [];
      var directory = [];
      try {
        directory = await loadDirectory();
      } catch (error) {
        console.warn('CareCost directory fallback:', error.message);
      }
      window.CareCostFacilities = bundled;
      window.CareCostDirectory = directory;
      return { count: directory.length, source: directory.length ? 'Government directory' : 'curated fallback' };
    },
    refreshNearby: async function () {
      var coords = await getLocation();
      var nearby = await loadNearby(coords);
      var existing = (window.CareCostFacilities || []).filter(function (facility) {
        return facility.source !== 'OpenStreetMap';
      });
      window.CareCostFacilities = existing.concat(nearby);
      return { count: nearby.length, latitude: coords.latitude, longitude: coords.longitude };
    }
  };
})();
