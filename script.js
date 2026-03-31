/**
 * EARS SYSTEM — script.js
 * Emergency Ambulance Routing System
 * Location: Hyderabad, Telangana, India
 *
 * FIX: Leaflet (L) is loaded via <script> tag in HTML BEFORE this file,
 *      so L is always defined when this script runs.
 */

// ══════════════════════════════════════════════════════
// DATA — Hyderabad hospitals & ambulances
// ══════════════════════════════════════════════════════

const PATIENT_LOCATION = [17.3850, 78.4867]; // Hyderabad city center

const HOSPITALS = [
  {
    name:   "Yashoda Hospitals",
    area:   "Somajiguda",
    lat:    17.4156,
    lng:    78.4491,
    dist:   3.2,
    beds:   14,
    status: "available",
  },
  {
    name:   "Apollo Hospitals",
    area:   "Jubilee Hills",
    lat:    17.4323,
    lng:    78.4078,
    dist:   5.1,
    beds:   8,
    status: "available",
  },
  {
    name:   "NIMS Hyderabad",
    area:   "Punjagutta",
    lat:    17.4260,
    lng:    78.4518,
    dist:   4.0,
    beds:   0,
    status: "busy",
  },
  {
    name:   "Osmania General Hospital",
    area:   "Afzalgunj",
    lat:    17.3741,
    lng:    78.4702,
    dist:   1.4,
    beds:   22,
    status: "available",
  },
];

const AMBULANCES = [
  { id: "AMB-HYD-01", lat: 17.3850, lng: 78.4867 },
  { id: "AMB-HYD-02", lat: 17.3950, lng: 78.4700 },
  { id: "AMB-HYD-03", lat: 17.3750, lng: 78.5000 },
];

// ══════════════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════════════

const state = {
  role:             "Admin",
  user:             "",
  map:              null,
  selectedHosp:     null,
  selectedHospIdx:  null,
  ambulanceMarker:  null,   // moving marker
  routeLine:        null,
  hospMarkers:      [],
  ambMarkers:       [],
  routeCoords:      [],
};

// ══════════════════════════════════════════════════════
// LOGIN
// ══════════════════════════════════════════════════════

// Role selector buttons
document.querySelectorAll('.role-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.role = btn.dataset.role;
  });
});

// Login button
document.getElementById('loginBtn').addEventListener('click', login);

// Also allow Enter key
document.getElementById('password').addEventListener('keydown', e => {
  if (e.key === 'Enter') login();
});

function login() {
  const u = document.getElementById('username').value.trim();
  const p = document.getElementById('password').value.trim();

  if (!u || !p) {
    showToast('⚠️ Enter username and password', true);
    return;
  }

  state.user = u;
  document.getElementById('loginPage').style.display  = 'none';
  document.getElementById('app').style.display        = 'flex';
  document.getElementById('userBadge').textContent    = `${state.role.toUpperCase()} · ${u}`;

  // Small delay so the app layout renders before map init
  setTimeout(initApp, 200);
}

// ══════════════════════════════════════════════════════
// INIT APP
// ══════════════════════════════════════════════════════

function initApp() {
  initMap();
  renderHospitalList();
  initChart();
  initButtons();
  initPeriodicLog();
  setPhase('📡', 'SCANNING NEARBY HOSPITALS — HYDERABAD', 'Locating emergency facilities near your position...');
  addLog('System initialized · GPS locked on Hyderabad', 'ok');
  addLog(`Logged in as ${state.role}: ${state.user}`);
}

// ══════════════════════════════════════════════════════
// MAP  (Leaflet — L is guaranteed loaded before this file)
// ══════════════════════════════════════════════════════

function initMap() {
  // ✅ L is loaded via <script src="leaflet.js"> in index.html BEFORE script.js
  const map = L.map('map', {
    zoomControl:      true,
    attributionControl: false,
  }).setView(PATIENT_LOCATION, 13);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
  }).addTo(map);

  state.map = map;

  // Patient / emergency location marker
  const patientIcon = L.divIcon({
    html: '<div style="font-size:26px;line-height:1;filter:drop-shadow(0 0 6px #ff2244);">📍</div>',
    iconAnchor: [13, 26],
    className: '',
  });
  L.marker(PATIENT_LOCATION, { icon: patientIcon })
   .addTo(map)
   .bindPopup('<b>🚨 Emergency Location</b><br>Patient · Hyderabad Centre');

  // Ambulance markers
  AMBULANCES.forEach((a, i) => {
    const icon = L.divIcon({
      html: '<div class="amb-marker-icon">🚑</div>',
      iconAnchor: [14, 14],
      className: '',
    });
    const m = L.marker([a.lat, a.lng], { icon })
               .addTo(map)
               .bindPopup(`<b>${a.id}</b><br>Status: Standby`);
    state.ambMarkers.push(m);
  });

  // Hospital markers — distinctive glowing hospital symbol
  HOSPITALS.forEach((h, i) => {
    const icon = buildHospitalIcon(h.status);
    const m = L.marker([h.lat, h.lng], { icon })
               .addTo(map)
               .bindPopup(buildHospPopup(h));
    state.hospMarkers.push(m);
  });
}

/**
 * Build a glowing hospital map icon (custom HTML div icon)
 */
function buildHospitalIcon(status) {
  const borderColor = status === 'busy' ? '#ff2244' : '#00e5cc';
  const glowColor   = status === 'busy' ? '#ff224488' : '#00e5cc88';

  return L.divIcon({
    html: `
      <div class="hosp-marker-icon">
        <div class="pin" style="border-color:${borderColor};box-shadow:0 0 14px ${glowColor};">
          🏥
        </div>
        <div class="pin-tail" style="background:${borderColor};"></div>
        <div class="pin-dot"  style="background:${borderColor};"></div>
      </div>`,
    iconAnchor: [19, 54],
    popupAnchor: [0, -54],
    className: '',
  });
}

function buildHospPopup(h) {
  const statusColor = h.status === 'busy' ? '#ff2244' : '#00e5cc';
  return `
    <div style="font-family:Rajdhani,sans-serif;min-width:160px;">
      <b style="font-size:14px;">🏥 ${h.name}</b><br>
      <span style="color:#888;font-size:12px;">${h.area}, Hyderabad</span><br><br>
      <span>📏 ${h.dist} km away</span><br>
      <span>🛏 ${h.beds} beds free</span><br>
      <span style="color:${statusColor};font-weight:700;">● ${h.status.toUpperCase()}</span>
    </div>`;
}

// ══════════════════════════════════════════════════════
// HOSPITAL LIST (sidebar)
// ══════════════════════════════════════════════════════

function renderHospitalList() {
  const list = document.getElementById('hospitalList');
  list.innerHTML = '';

  HOSPITALS.forEach((h, i) => {
    const div = document.createElement('div');
    div.className = 'hosp-item';
    div.id = `hosp-${i}`;
    div.innerHTML = `
      <div>
        <div class="hosp-name">🏥 ${h.name}</div>
        <div class="hosp-dist">${h.area} · ${h.dist} km · ${h.beds} beds free</div>
      </div>
      <div class="hosp-badge ${h.status === 'busy' ? 'busy' : ''}">${h.status.toUpperCase()}</div>`;

    div.addEventListener('click', () => selectHospital(i));
    list.appendChild(div);
  });
}

function selectHospital(i) {
  // Prevent re-selection after dispatch
  if (document.getElementById('btnDispatch').disabled === false &&
      state.selectedHospIdx !== null) return;

  state.selectedHospIdx = i;
  state.selectedHosp    = HOSPITALS[i];

  // Highlight selected
  document.querySelectorAll('.hosp-item').forEach((el, j) => {
    el.classList.toggle('selected', j === i);
  });

  // Fly to hospital
  state.map.flyTo([state.selectedHosp.lat, state.selectedHosp.lng], 14, { duration: 1.2 });
  state.hospMarkers[i].openPopup();

  // Draw candidate route (dashed teal)
  drawRoute([16.5062, 80.6480], false);   // dashed preview — still from patient loc
  drawRouteFromPatient(false);

  // Enable contact button
  document.getElementById('btnContact').disabled = false;

  setPhase(
    '🏥',
    `HOSPITAL SELECTED: ${state.selectedHosp.name.toUpperCase()}`,
    `${state.selectedHosp.area} · ${state.selectedHosp.dist} km · ${state.selectedHosp.beds} beds available`
  );

  updateMapOverlay(state.selectedHosp.dist, Math.ceil(state.selectedHosp.dist * 3));
  addLog(`Selected: ${state.selectedHosp.name} (${state.selectedHosp.dist} km)`, 'ok');
}

// ══════════════════════════════════════════════════════
// ROUTE
// ══════════════════════════════════════════════════════

function drawRouteFromPatient(solid = false) {
  const h = state.selectedHosp;
  const route = generateRoute(PATIENT_LOCATION, [h.lat, h.lng]);
  state.routeCoords = route;

  if (state.routeLine) state.map.removeLayer(state.routeLine);

  state.routeLine = L.polyline(route, {
    color:     solid ? '#ff2244' : '#00e5cc',
    weight:    solid ? 4 : 3,
    dashArray: solid ? null : '7,7',
    opacity:   solid ? 0.95 : 0.75,
  }).addTo(state.map);

  // Fit bounds so both markers are visible
  const bounds = L.latLngBounds([PATIENT_LOCATION, [h.lat, h.lng]]);
  state.map.fitBounds(bounds, { padding: [50, 50] });
}

// Reuse from selectHospital
function drawRoute() { drawRouteFromPatient(false); }

/**
 * Generate a realistic-looking route with slight jitter (simulates roads)
 */
function generateRoute(start, end, steps = 42) {
  const route = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let lat = start[0] + (end[0] - start[0]) * t;
    let lng = start[1] + (end[1] - start[1]) * t;
    if (i > 0 && i < steps) {
      lat += (Math.random() - 0.5) * 0.0012;
      lng += (Math.random() - 0.5) * 0.0012;
    }
    route.push([lat, lng]);
  }
  return route;
}

// ══════════════════════════════════════════════════════
// BUTTONS
// ══════════════════════════════════════════════════════

function initButtons() {
  document.getElementById('btnContact').addEventListener('click', contactHospital);
  document.getElementById('btnDispatch').addEventListener('click', dispatchAmbulance);
}

function contactHospital() {
  const h = state.selectedHosp;
  if (!h) return;

  document.getElementById('btnContact').disabled = true;
  setPhase('📞', `CONTACTING ${h.name.toUpperCase()}`, 'Establishing secure communication channel...');
  addLog(`Contacting ${h.name}...`, 'warn');
  showToast(`📡 Contacting ${h.name}...`);

  setTimeout(() => {
    addLog(`✅ ${h.name} responded — ${h.beds} beds confirmed`, 'ok');
    showToast(`✅ Hospital confirmed — ${h.beds} beds ready`);
    setPhase('✅', 'HOSPITAL CONFIRMED', `${h.name} confirmed ${h.beds} beds available · Ready for dispatch`);
    document.getElementById('ambState').textContent = 'CONFIRMED';
    document.getElementById('btnDispatch').disabled = false;
  }, 2400);
}

function dispatchAmbulance() {
  const h = state.selectedHosp;
  if (!h) return;

  document.getElementById('btnDispatch').disabled = true;

  addLog('AMB-HYD-01 dispatched → ' + h.name, 'ok');
  showToast('🚑 AMB-HYD-01 dispatched to ' + h.name + '!', false);
  setPhase('🚀', 'AMBULANCE DISPATCHED', `AMB-HYD-01 en route to ${h.name} · ETA ${Math.ceil(h.dist * 3)} min`);

  document.getElementById('ambState').textContent  = 'DISPATCHED';
  document.getElementById('ambState').className    = 'amb-state dispatched';

  // Redraw as solid red route
  drawRouteFromPatient(true);

  // Move ambulance marker to patient location first
  state.ambulanceMarker = state.ambMarkers[0];
  state.ambulanceMarker.setLatLng(PATIENT_LOCATION);

  animateAmbulance();
}

// ══════════════════════════════════════════════════════
// ANIMATION
// ══════════════════════════════════════════════════════

function animateAmbulance() {
  const route = state.routeCoords;
  const total = route.length;
  let i = 0;

  const movingIcon = L.divIcon({
    html: '<div class="amb-marker-icon" style="font-size:30px;">🚑</div>',
    iconAnchor: [17, 17],
    className: '',
  });

  function step() {
    if (i >= total) {
      // Arrived!
      setPhase('🏥', 'AMBULANCE ARRIVED', `AMB-HYD-01 has reached ${state.selectedHosp.name}. Patient transfer in progress.`);
      addLog(`✅ AMB-HYD-01 arrived at ${state.selectedHosp.name}`, 'ok');
      showToast(`🏥 Arrived at ${state.selectedHosp.name}!`);
      document.getElementById('ambState').textContent = 'ARRIVED';
      document.getElementById('ambState').className   = 'amb-state arrived';
      document.getElementById('progressBar').style.width = '100%';
      updateMapOverlay(0, 0);
      return;
    }

    state.ambulanceMarker.setLatLng(route[i]);
    state.ambulanceMarker.setIcon(movingIcon);

    // Update overlay
    const remaining = total - i;
    const distKm    = (remaining / total * state.selectedHosp.dist).toFixed(1);
    const etaMin    = Math.ceil(remaining / total * state.selectedHosp.dist * 3);
    const pct       = Math.round((i / total) * 100);

    document.getElementById('locDisplay').textContent  = `${route[i][0].toFixed(4)}, ${route[i][1].toFixed(4)}`;
    document.getElementById('distDisplay').textContent = `${distKm} km`;
    document.getElementById('etaDisplay').textContent  = `${etaMin} min`;
    document.getElementById('statETA').textContent     = `${etaMin} min`;
    document.getElementById('progressBar').style.width = `${pct}%`;

    i++;
    setTimeout(step, 85);
  }

  step();
}

// ══════════════════════════════════════════════════════
// CHART
// ══════════════════════════════════════════════════════

function initChart() {
  const ctx = document.getElementById('trafficChart').getContext('2d');

  const chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Traffic Density %',
          data: [],
          borderColor: '#ff2244',
          backgroundColor: 'rgba(255,34,68,0.07)',
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: '#ff2244',
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Route Clearance %',
          data: [],
          borderColor: '#00e5cc',
          backgroundColor: 'rgba(0,229,204,0.05)',
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: '#00e5cc',
          fill: true,
          tension: 0.4,
        },
      ],
    },
    options: {
      animation: false,
      responsive: true,
      plugins: {
        legend: {
          labels: { color: '#4e7099', font: { family: 'Rajdhani', size: 11 } },
        },
      },
      scales: {
        x: {
          ticks: { color: '#4e7099', font: { size: 10 } },
          grid:  { color: '#16325e44' },
        },
        y: {
          ticks: { color: '#4e7099', font: { size: 10 } },
          grid:  { color: '#16325e44' },
          min: 0,
          max: 100,
        },
      },
    },
  });

  // Push new data every 2 seconds
  setInterval(() => {
    const now = new Date().toLocaleTimeString();
    chart.data.labels.push(now);
    chart.data.datasets[0].data.push(Math.round(25 + Math.random() * 55));
    chart.data.datasets[1].data.push(Math.round(45 + Math.random() * 50));

    if (chart.data.labels.length > 12) {
      chart.data.labels.shift();
      chart.data.datasets[0].data.shift();
      chart.data.datasets[1].data.shift();
    }

    chart.update('none');
  }, 2000);
}

// ══════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════

function setPhase(icon, title, desc) {
  document.getElementById('phaseIcon').textContent  = icon;
  document.getElementById('phaseTitle').textContent = title;
  document.getElementById('phaseDesc').textContent  = desc;

  const banner = document.getElementById('phaseBanner');
  banner.classList.remove('show');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => banner.classList.add('show'));
  });
}

function updateMapOverlay(distKm, etaMin) {
  document.getElementById('distDisplay').textContent = distKm === 0 ? 'Arrived' : `${distKm} km`;
  document.getElementById('etaDisplay').textContent  = etaMin  === 0 ? 'Arrived' : `${etaMin} min`;
  document.getElementById('statETA').textContent     = etaMin  === 0 ? '—'       : `${etaMin} min`;
}

function addLog(msg, cls = '') {
  const feed = document.getElementById('logFeed');
  const now  = new Date().toLocaleTimeString();
  const div  = document.createElement('div');
  div.className  = 'log-entry';
  div.innerHTML  = `<span class="log-time">${now}</span><span class="log-msg ${cls}">${msg}</span>`;
  feed.prepend(div);
}

function showToast(msg, info = true) {
  const container = document.getElementById('toast');
  const div = document.createElement('div');
  div.className = `toast-item${info ? '' : ' red'}`;
  div.innerHTML = `<span>${msg}</span>`;
  container.appendChild(div);

  setTimeout(() => {
    div.style.animation = 'toastOut 0.4s ease forwards';
    setTimeout(() => div.remove(), 420);
  }, 3600);
}

// Periodic system log entries
function initPeriodicLog() {
  const entries = [
    ['GPS signal strong · 4 satellites', 'ok'],
    ['Traffic data updated — Hyderabad', ''],
    ['AMB-HYD-02 on patrol', ''],
    ['System heartbeat OK', 'ok'],
    ['Network latency: 18 ms', 'ok'],
    ['CCTV feed: Abids junction — clear', ''],
  ];

  setInterval(() => {
    const [msg, cls] = entries[Math.floor(Math.random() * entries.length)];
    addLog(msg, cls);
  }, 7000);
}
