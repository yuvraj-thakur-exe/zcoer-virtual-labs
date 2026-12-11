/**
 * ZCOER Virtual Labs — Optional Backend/Cloud Sync Bridge (Offline-Safe)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  async function apiFetch(path, options) {
    const isStatic = ZCOER.isStaticHosting && ZCOER.isStaticHosting();
    if (isStatic || global.location.protocol === 'file:' || (global.navigator && global.navigator.onLine === false)) return null;
    try {
      const token = ZCOER.auth && ZCOER.auth.getToken ? ZCOER.auth.getToken() : '';
      const headers = Object.assign(
        { 'Content-Type': 'application/json' },
        token ? { Authorization: `Bearer ${token}` } : {},
        (options && options.headers) || {}
      );
      const res = await fetch(path, Object.assign({}, options, { headers }));
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  ZCOER.cloud = {
    trackLaunch: (expId, label) => apiFetch('/api/telemetry/launch', { method: 'POST', body: JSON.stringify({ expId, label }) }),
    syncObservation: (expId, row, profile) => apiFetch('/api/observations', {
      method: 'POST',
      body: JSON.stringify({ expId, studentName: profile && profile.name, prn: profile && profile.prn, payload: row })
    }),
    submitNodalRequest: (data) => apiFetch('/api/nodal-requests', { method: 'POST', body: JSON.stringify(data) }),
    submitBugReport: (data) => apiFetch('/api/bug-reports', { method: 'POST', body: JSON.stringify(data) })
  };
})(window);
