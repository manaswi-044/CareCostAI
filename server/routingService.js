'use strict';

// Optional live road-distance & travel-time enrichment using the free public OSRM router.
// Falls back cleanly to straight-line Haversine estimates on any timeout or network error.

const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';
const ROUTING_TIMEOUT_MS = 2500;

async function getRoadRoute(fromLat, fromLng, toLat, toLng) {
  if (
    !Number.isFinite(fromLat) || !Number.isFinite(fromLng) ||
    !Number.isFinite(toLat) || !Number.isFinite(toLng)
  ) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, ROUTING_TIMEOUT_MS);

  try {
    // OSRM expects longitude,latitude order
    const url = OSRM_BASE_URL + '/' +
      fromLng + ',' + fromLat + ';' +
      toLng + ',' + toLat +
      '?overview=false';

    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const route = data && Array.isArray(data.routes) ? data.routes[0] : null;
    if (!route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration)) {
      return null;
    }

    return {
      roadDistanceKm: Math.round((route.distance / 1000) * 10) / 10,
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      source: 'OSRM road route'
    };
  } catch (err) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function enrichJourneyWithRoadRoutes(journey, userCoords, estimateTransportFn) {
  if (!journey || !Array.isArray(journey.recommendations) || !userCoords) {
    return journey;
  }
  const lat = Number(userCoords.latitude);
  const lng = Number(userCoords.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return journey;

  const isInpatient = /inpatient/i.test(String((journey.treatment && journey.treatment.typicalStay) || ''));
  const modeId = (journey.transportMode && journey.transportMode.id) || 'auto';
  const visits = (journey.treatment && journey.treatment.visitsEstimated) || 4;
  const topTargets = journey.recommendations.slice(0, 3);

  const routes = await Promise.all(topTargets.map(function (rec) {
    return getRoadRoute(lat, lng, Number(rec.lat), Number(rec.lng));
  }));

  let enrichedCount = 0;
  for (let i = 0; i < topTargets.length; i++) {
    const rec = topTargets[i];
    const road = routes[i];
    if (!road) {
      rec.distanceSource = 'straight-line estimate';
      continue;
    }
    enrichedCount += 1;
    rec.distanceKm = road.roadDistanceKm;
    rec.durationMin = road.durationMin;
    rec.distanceSource = road.source;

    if (typeof estimateTransportFn === 'function') {
      const existingTransport = rec.transport || {};
      const updated = estimateTransportFn(road.roadDistanceKm, modeId, visits, isInpatient, {
        cityTier: existingTransport.cityTier,
        customPerVisitFare: existingTransport.fareSource === 'user custom round-trip fare' ? existingTransport.perVisitRoundTrip : undefined
      });
      rec.transport = updated;
      if (rec.pricesVerified && typeof rec.estimatedTreatmentOOP === 'number') {
        rec.totalJourneyCost = rec.estimatedTreatmentOOP + updated.totalTransportCost;
        if (journey.profile && typeof journey.profile.budget === 'number') {
          const delta = journey.profile.budget - rec.totalJourneyCost;
          rec.budgetDelta = delta;
          rec.budgetStatus = rec.totalJourneyCost <= journey.profile.budget
            ? 'within_budget'
            : (rec.totalJourneyCost <= journey.profile.budget * 1.15 ? 'stretch' : 'over_budget');
        }
      }
    }
  }

  journey.routingSource = enrichedCount > 0 ? 'OSRM live road routing' : 'straight-line estimate';
  return journey;
}

module.exports = {
  getRoadRoute: getRoadRoute,
  enrichJourneyWithRoadRoutes: enrichJourneyWithRoadRoutes
};
