// Mbrojtja.ks — frontend logic
// Reports now stored in MySQL via api/reports.php
// Theme + welcome overlay + location-pick remain in localStorage (client-only prefs)

const THEME_KEY = 'mbrojtja_theme_v1';
const LOCATION_PICK_KEY = 'mbrojtja_pending_location_v1';
const WELCOME_OVERLAY_SESSION_KEY = 'mbrojtja_welcome_continue_ok_v1';
const GJILAN_STREETS_CACHE_KEY = 'mbrojtja_gjilan_street_names_v1';
const GJILAN_STREETS_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const GJILAN_VILLAGES = [
    'Bilinicë', 'Bresalc', 'Bukovik', 'Burincë', 'Capar', 'Cërnicë', 'Demiraj',
    'Dobërçan', 'Dunav', 'Gadish', 'Gadish i Epërm', 'Gadish i Poshtëm', 'Haxhaj',
    'Kishnapolë', 'Livoç i Epërm', 'Livoç i Poshtëm', 'Llashticë', 'Malishevë',
    'Muçivërc', 'Nazdrakovc', 'Përlepnicë', 'Pidiq', 'Pogragjë', 'Shillovë',
    'Sllakoc i Epërm', 'Sllakoc i Poshtëm', 'Sllubicë', 'Stançiq', 'Strazhë',
    'Uglar', 'Velekincë', 'Verbicë e Zhegocit', 'Zhegër'
];

// In-memory cache of reports loaded from the server
let currentReports = [];
let activeItem = null;
let detailModal = null;

// ── API helpers ──────────────────────────────────────────────────────────────

async function fetchReports() {
    try {
        const res = await fetch('api/reports.php');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        currentReports = await res.json();
    } catch (err) {
        console.error('Nuk u ngarkuan raportet:', err);
        currentReports = [];
    }
}

async function apiSaveReport(report) {
    const res = await fetch('api/reports.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
}

async function apiDeleteReport(id) {
    const res = await fetch('api/reports.php?id=' + encodeURIComponent(id), { method: 'DELETE' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
}

// ── Boot ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
    detailModal = document.getElementById('detailModal');

    // Load reports from server before rendering anything
    await fetchReports();

    initTheme();
    initSmoothScroll();
    initWelcomeOverlay();
    initVillageLagjjaSelector();
    initLocationPicker();
    initMapPickerPage();
    await initRiskMapHome();
    updateList();

    // Modal close
    const closeModalBtn = document.querySelector('.close-modal');
    if (closeModalBtn) {
        closeModalBtn.onclick = () => detailModal?.classList.remove('active');
    }
    window.onclick = (event) => {
        if (detailModal && event.target === detailModal) {
            detailModal.classList.remove('active');
        }
    };

    const reportForm = document.getElementById('reportForm');
    if (reportForm) {
        reportForm.onsubmit = handleFormSubmit;
    }

    // PDF download from modal
    const downloadBtn = document.getElementById('downloadPdfBtn');
    if (downloadBtn) {
        downloadBtn.onclick = () => {
            if (!activeItem) return;
            downloadReportPdf(activeItem);
        };
    }

    // Delete from modal
    const deleteBtn = document.getElementById('deleteReportBtn');
    if (deleteBtn) {
        deleteBtn.onclick = async () => {
            if (!activeItem) return;
            if (!confirm('A jeni të sigurt që dëshironi ta fshini këtë raport?')) return;
            try {
                await apiDeleteReport(activeItem.id);
                currentReports = currentReports.filter(r => r.id !== activeItem.id);
                updateList();
                detailModal?.classList.remove('active');
            } catch (err) {
                alert('Fshirja dështoi. Provoni përsëri.');
            }
        };
    }
});

// ── Welcome overlay ──────────────────────────────────────────────────────────

function initWelcomeOverlay() {
    const overlay = document.getElementById('welcomeOverlay');
    const btn = document.getElementById('welcomeOverlayContinue');
    if (!overlay || !btn) return;

    if (sessionStorage.getItem(WELCOME_OVERLAY_SESSION_KEY) === '1') {
        overlay.classList.add('is-dismissed');
        return;
    }

    const show = () => {
        overlay.setAttribute('aria-hidden', 'false');
        document.body.classList.add('welcome-no-scroll');
        requestAnimationFrame(() => {
            overlay.classList.add('is-visible');
            btn.focus();
        });
    };

    const hide = () => {
        overlay.classList.remove('is-visible');
        document.body.classList.remove('welcome-no-scroll');
        overlay.setAttribute('aria-hidden', 'true');
        const finish = () => {
            if (overlay.classList.contains('is-dismissed')) return;
            overlay.classList.add('is-dismissed');
        };
        const onEnd = (e) => {
            if (e.target !== overlay || e.propertyName !== 'opacity') return;
            overlay.removeEventListener('transitionend', onEnd);
            finish();
        };
        overlay.addEventListener('transitionend', onEnd);
        window.setTimeout(() => {
            overlay.removeEventListener('transitionend', onEnd);
            if (!overlay.classList.contains('is-dismissed')) finish();
        }, 600);
    };

    btn.addEventListener('click', () => {
        sessionStorage.setItem(WELCOME_OVERLAY_SESSION_KEY, '1');
        hide();
    });

    show();
}

// ── Smooth scroll ────────────────────────────────────────────────────────────

function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
        a.addEventListener('click', (e) => {
            const href = a.getAttribute('href');
            if (!href || href === '#') return;
            const target = document.getElementById(href.slice(1));
            if (!target) return;
            e.preventDefault();
            const header = document.querySelector('header');
            const offset = header ? header.getBoundingClientRect().height + 12 : 12;
            window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
        });
    });
}

// ── Theme ────────────────────────────────────────────────────────────────────

function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    updateThemeIcon(saved);

    const btn = document.getElementById('themeToggle');
    if (btn) {
        btn.onclick = () => {
            const cur = document.documentElement.getAttribute('data-theme');
            const next = cur === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem(THEME_KEY, next);
            updateThemeIcon(next);
        };
    }
}

function updateThemeIcon(theme) {
    const icon = document.getElementById('themeIcon');
    if (!icon) return;
    if (theme === 'dark') {
        icon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>';
    } else {
        icon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }
}

// ── Form submission ───────────────────────────────────────────────────────────

async function handleFormSubmit(e) {
    e.preventDefault();
    const submitBtn = e.target.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const pageType        = document.body.dataset.page;
    const municipality    = document.getElementById('municipality').value;
    const village         = document.getElementById('village').value;
    const eventDate       = document.getElementById('eventDate').value;
    const exactLocationEl = document.getElementById('exactLocation');
    const exactLocation   = exactLocationEl ? exactLocationEl.value : '';
    const locationLat     = parseFloat(document.getElementById('locationLat')?.value) || null;
    const locationLng     = parseFloat(document.getElementById('locationLng')?.value) || null;
    const streetName      = document.getElementById('locationStreet')?.value || '';
    const content         = document.getElementById('content').value;

    if (pageType === 'request' && !exactLocation) {
        alert('Ju lutem zgjidhni vendndodhjen me butonin «Zgjidhni Vendndodhjen…».');
        if (submitBtn) submitBtn.disabled = false;
        return;
    }

    const newReport = {
        type: pageType,
        municipality,
        village: village || 'Nuk ka',
        eventDate,
        exactLocation,
        streetName,
        locationLat: isNaN(locationLat) ? null : locationLat,
        locationLng: isNaN(locationLng) ? null : locationLng,
        content,
        date: new Date().toLocaleDateString('sq-AL'),
        time: new Date().toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' }),
    };

    try {
        const result = await apiSaveReport(newReport);
        newReport.id = result.id;
        currentReports.unshift(newReport);
        updateList();
        e.target.reset();
        clearPickedLocationPreview();
        alert('Raporti u ruajt me sukses!');
    } catch (err) {
        alert('Gabim gjatë ruajtjes. Provoni përsëri.');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

// ── Archive list ─────────────────────────────────────────────────────────────

function updateList() {
    const reportsList = document.getElementById('reportsList');
    if (!reportsList) return;

    const pageType = document.body.dataset.page;
    const filtered = currentReports.filter(r => r.type === pageType);

    if (!filtered.length) {
        reportsList.innerHTML = '<div class="card" style="text-align:center;color:#94a3b8;font-style:italic;">Nuk keni asnjë raport të ruajtur.</div>';
        return;
    }

    reportsList.innerHTML = '';
    filtered.forEach(report => {
        const item = document.createElement('div');
        item.className = 'report-item';
        item.innerHTML = `
            <div class="report-header">
                <span class="type-tag tag-${report.type}">${report.type === 'request' ? 'Kërkesë' : 'Ankesë'}</span>
                <span style="font-size:0.7rem;color:#94a3b8;font-weight:700;">${report.date}</span>
            </div>
            <h4 style="font-weight:800;margin-bottom:0.5rem;">Komuna e ${report.municipality} ${report.village !== 'Nuk ka' ? '(' + report.village + ')' : ''}</h4>
            <p style="font-size:0.8rem;color:#64748b;margin-bottom:0.5rem;"><b>Lokacioni:</b> ${report.exactLocation || '—'}</p>
            <p style="font-size:0.85rem;color:#64748b;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:1rem;">${report.content}</p>
            <div style="display:flex;gap:0.5rem;justify-content:flex-end;">
                <button class="btn btn-ghost btn-view-full" data-id="${report.id}" style="font-size:0.75rem;padding:0.4rem 0.8rem;">Shiko Plotë</button>
                <button class="btn btn-primary btn-download-item-pdf" data-id="${report.id}" style="font-size:0.75rem;padding:0.4rem 0.8rem;">Shkarko si PDF</button>
                <button class="btn btn-danger btn-delete-item" data-id="${report.id}" style="font-size:0.75rem;padding:0.4rem 0.8rem;">Fshije</button>
            </div>
        `;
        reportsList.appendChild(item);
    });

    document.querySelectorAll('.btn-view-full').forEach(btn => {
        btn.onclick = () => openReportDetail(btn.dataset.id);
    });

    document.querySelectorAll('.btn-download-item-pdf').forEach(btn => {
        btn.onclick = () => {
            const report = currentReports.find(r => r.id === btn.dataset.id);
            if (report) downloadReportPdf(report);
        };
    });

    document.querySelectorAll('.btn-delete-item').forEach(btn => {
        btn.onclick = async () => {
            const id = btn.dataset.id;
            if (!confirm('A jeni të sigurt që dëshironi ta fshini këtë raport?')) return;
            btn.disabled = true;
            try {
                await apiDeleteReport(id);
                currentReports = currentReports.filter(r => r.id !== id);
                updateList();
            } catch (err) {
                alert('Fshirja dështoi. Provoni përsëri.');
                btn.disabled = false;
            }
        };
    });
}

function openReportDetail(id) {
    const report = currentReports.find(r => r.id === id);
    if (!report) return;
    if (!detailModal) detailModal = document.getElementById('detailModal');

    activeItem = report;

    const badge = document.getElementById('modalTypeBadge');
    badge.className = `type-tag tag-${report.type}`;
    badge.textContent = report.type === 'request' ? 'Kërkesë' : 'Ankesë';

    document.getElementById('modalTitle').textContent = `Raporti: Komuna e ${report.municipality}`;
    document.getElementById('modalDate').textContent  = `Raportuar më: ${report.date} në ora ${report.time}`;

    document.getElementById('modalBody').innerHTML = `
        <div class="detail-grid">
            <div class="detail-box"><label>Komuna</label><span>${report.municipality}</span></div>
            <div class="detail-box"><label>Fshati / Lagjja</label><span>${report.village}</span></div>
            <div class="detail-box"><label>Data e Incidentit</label><span>${report.eventDate}</span></div>
            <div class="detail-box"><label>Lokacioni Ekzakt</label><span>${report.exactLocation || '—'}</span></div>
        </div>
        <div class="detail-box" style="margin-bottom:2rem;">
            <label>Përshkrimi i Plotë</label>
            <div style="font-style:italic;color:var(--text-main);white-space:pre-wrap;font-size:0.95rem;margin-top:8px;">${report.content}</div>
        </div>
    `;
    detailModal?.classList.add('active');
}

// ── Village / Lagjja selector ─────────────────────────────────────────────────

function initVillageLagjjaSelector() {
    const villageHidden = document.getElementById('village');
    const villageSelect = document.getElementById('villageSelect');
    const lagjjaInput   = document.getElementById('lagjjaInput');
    const modeFshatBtn  = document.getElementById('modeFshatBtn');
    const modeLagjjaBtn = document.getElementById('modeLagjjaBtn');
    if (!villageHidden || !villageSelect || !lagjjaInput || !modeFshatBtn || !modeLagjjaBtn) return;

    const sorted = [...GJILAN_VILLAGES].sort((a, b) => a.localeCompare(b, 'sq'));
    villageSelect.innerHTML = '<option value="">Zgjidhni fshatin e Gjilanit...</option>' +
        sorted.map(n => `<option value="${n}">${n}</option>`).join('');

    const activateFshat = () => {
        villageSelect.style.display = 'block';
        lagjjaInput.style.display = 'none';
        modeFshatBtn.classList.add('btn-primary'); modeFshatBtn.classList.remove('btn-ghost');
        modeLagjjaBtn.classList.add('btn-ghost');  modeLagjjaBtn.classList.remove('btn-primary');
        villageHidden.value = villageSelect.value || '';
    };
    const activateLagjja = () => {
        villageSelect.style.display = 'none';
        lagjjaInput.style.display = 'block';
        modeLagjjaBtn.classList.add('btn-primary'); modeLagjjaBtn.classList.remove('btn-ghost');
        modeFshatBtn.classList.add('btn-ghost');    modeFshatBtn.classList.remove('btn-primary');
        villageHidden.value = lagjjaInput.value.trim();
    };

    modeFshatBtn.onclick = activateFshat;
    modeLagjjaBtn.onclick = activateLagjja;
    villageSelect.onchange = () => { villageHidden.value = villageSelect.value || ''; };
    lagjjaInput.oninput   = () => { villageHidden.value = lagjjaInput.value.trim(); };
    activateFshat();
}

// ── Location picker (cross-page via localStorage) ─────────────────────────────

function initLocationPicker() {
    const btn = document.getElementById('openLocationPickerBtn');
    if (!btn) return;
    btn.onclick = () => window.open('mapa-gjilan.php', '_blank');
    applyPickedLocationFromStorage();
    window.addEventListener('focus', applyPickedLocationFromStorage);
}

function applyPickedLocationFromStorage() {
    const payload = localStorage.getItem(LOCATION_PICK_KEY);
    if (!payload) return;
    try {
        const picked = JSON.parse(payload);
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
        set('exactLocation', picked.address || '');
        set('locationLat',   String(picked.lat  || ''));
        set('locationLng',   String(picked.lng  || ''));
        set('locationStreet', picked.streetName || '');
        const label = document.getElementById('selectedLocationLabel');
        if (label) {
            label.textContent = picked.address
                ? `Lokacioni i zgjedhur: ${picked.address}`
                : 'Asnjë vendndodhje e zgjedhur.';
            label.style.color = picked.address ? '#16a34a' : '#64748b';
        }
    } catch (err) {
        console.error('Nuk u lexua lokacioni i zgjedhur:', err);
    }
    localStorage.removeItem(LOCATION_PICK_KEY);
}

function clearPickedLocationPreview() {
    ['exactLocation','locationLat','locationLng','locationStreet'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
    });
    const label = document.getElementById('selectedLocationLabel');
    if (label) { label.textContent = 'Asnjë vendndodhje e zgjedhur.'; label.style.color = '#64748b'; }
}

// ── Risk map on homepage ──────────────────────────────────────────────────────

async function initRiskMapHome() {
    const mapContainer = document.getElementById('riskMapHome');
    if (!mapContainer || typeof L === 'undefined') return;

    const map = L.map(mapContainer, { maxZoom: 18, minZoom: 10 }).setView([42.4637, 21.4694], 12);
    const bounds = L.latLngBounds([42.33, 21.32], [42.58, 21.62]);
    map.setMaxBounds(bounds);
    map.options.maxBoundsViscosity = 1.0;
    map.on('moveend', () => { if (!bounds.contains(map.getCenter())) map.panInsideBounds(bounds, { animate: true }); });

    const streetLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 18, attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
    }).addTo(map);
    const satBase   = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Tiles &copy; Esri' });
    const satRoads  = L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Roads &copy; Esri' });
    const satLabels = L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Labels &copy; Esri' });
    L.control.layers({ 'Rruge': streetLayer, 'Satelit': L.layerGroup([satBase, satRoads, satLabels]) }, {}, { position: 'topright' }).addTo(map);

    const note = document.getElementById('riskMapNote');
    const icon = L.divIcon({ className: 'danger-dog-icon', html: '<div style="font-size:24px;line-height:1;">⚠️🐕</div>', iconSize: [28, 28], iconAnchor: [14, 24] });

    // Fetch all reports fresh from API for the map
    let allReports = currentReports;
    if (!allReports.length) {
        try {
            const res = await fetch('api/reports.php');
            allReports = await res.json();
        } catch (_) {}
    }

    const gjilanReports = allReports.filter(r =>
        r.locationLat && r.locationLng && String(r.municipality || '').toLowerCase().includes('gjilan')
    );

    if (!gjilanReports.length) {
        if (note) note.textContent = 'Ende nuk ka pika të raportuara me lokacion në Gjilan.';
        return;
    }

    gjilanReports.forEach(r => {
        const m = L.marker([r.locationLat, r.locationLng], { icon }).addTo(map);
        const street = r.streetName || (r.exactLocation ? String(r.exactLocation).split(',')[0].trim() : 'Rruga e panjohur');
        m.bindPopup(`<b>${r.type === 'request' ? 'Kërkesë' : 'Ankesë'} - ${r.municipality}</b><br>Rruga: ${street}<br>${r.date}`);
    });

    const group = L.featureGroup(gjilanReports.map(r => L.marker([r.locationLat, r.locationLng])));
    map.fitBounds(group.getBounds().pad(0.15));
    if (note) note.textContent = `Po shfaqen ${gjilanReports.length} pika rreziku në Gjilan.`;
}

// ── Map picker page (mapa-gjilan.php) ─────────────────────────────────────────

function escapeChatHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
}

function readCachedGjilanStreetNames() {
    try {
        const raw = localStorage.getItem(GJILAN_STREETS_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed.t !== 'number' || !Array.isArray(parsed.names)) return null;
        if (Date.now() - parsed.t > GJILAN_STREETS_CACHE_MAX_AGE_MS) return null;
        return parsed.names.filter(n => typeof n === 'string' && n.trim());
    } catch { return null; }
}

function writeCachedGjilanStreetNames(names) {
    try {
        if (!names || !names.length) return;
        localStorage.setItem(GJILAN_STREETS_CACHE_KEY, JSON.stringify({ t: Date.now(), names }));
    } catch { /* localStorage full — ignore */ }
}

function collectStreetNamesFromOverpassElements(elements) {
    const out = new Set();
    for (const el of elements || []) {
        const t = el && el.tags;
        if (!t || !t.highway) continue;
        const primary = t.name || t['name:sq'] || t['name:sr'] || t.loc_name;
        if (primary) out.add(String(primary).trim());
        const alt = t.alt_name || t.old_name;
        if (alt) String(alt).split(/[;|]/).map(s => s.trim()).filter(Boolean).forEach(p => out.add(p));
    }
    return [...out].sort((a, b) => a.localeCompare(b, 'sq'));
}

function buildGjilanStreetAlphabetRowsHtml(names) {
    if (!names || !names.length) {
        return '<p class="street-pick-empty">Nuk u gjetën emra rrugësh. Provoni përsëri më vonë ose zgjidhni një pikë në hartë.</p>';
    }
    const sorted = [...names].sort((a, b) => String(a).localeCompare(String(b), 'sq'));
    const groups = new Map();
    sorted.forEach(name => {
        const L = String(name || '').trim().charAt(0).toLocaleUpperCase('sq') || '?';
        if (!groups.has(L)) groups.set(L, []);
        groups.get(L).push(name);
    });
    const rows = [];
    [...groups.keys()].sort((a, b) => a.localeCompare(b, 'sq')).forEach(letter => {
        groups.get(letter).forEach((name, idx) => {
            const letterCell = idx === 0
                ? `<span class="street-pick-letter" aria-hidden="true">${escapeChatHtml(letter)}</span>`
                : '<span class="street-pick-letter street-pick-letter--spacer" aria-hidden="true"></span>';
            rows.push(
                `<div class="street-pick-row" role="option">` +
                `<div class="street-pick-letter-cell">${letterCell}</div>` +
                `<button type="button" class="street-pick-name-btn" data-street="${encodeURIComponent(name)}">${escapeChatHtml(name)}</button>` +
                `</div>`
            );
        });
    });
    return rows.join('');
}

function initMapPickerPage() {
    const mapContainer = document.getElementById('mapPickerCanvas');
    if (!mapContainer || typeof L === 'undefined') return;

    const gjilanCenter = [42.4637, 21.4694];
    const map = L.map(mapContainer, { maxZoom: 18, minZoom: 11 }).setView(gjilanCenter, 13);
    map._allStreetNames = readCachedGjilanStreetNames() || [];

    const streetLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 18, attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
    }).addTo(map);
    const satBase   = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Tiles &copy; Esri' });
    const satRoads  = L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Roads &copy; Esri' });
    const satLabels = L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Labels &copy; Esri' });
    L.control.layers({ 'Rruge': streetLayer, 'Satelit': L.layerGroup([satBase, satRoads, satLabels]) }, {}, { position: 'topright' }).addTo(map);

    const gjilanBounds = L.latLngBounds([42.33, 21.32], [42.58, 21.62]);
    map.setMaxBounds(gjilanBounds);
    map.options.maxBoundsViscosity = 1.0;
    map.on('moveend', () => { if (!gjilanBounds.contains(map.getCenter())) map.panInsideBounds(gjilanBounds, { animate: true }); });

    let marker = null;
    let selected = null;
    const dangerDogIcon = L.divIcon({ className: 'danger-dog-icon', html: '<div style="font-size:24px;line-height:1;">⚠️🐕</div>', iconSize: [28, 28], iconAnchor: [14, 24] });

    const selectedLabel     = document.getElementById('mapSelectedLabel');
    const continueBtn       = document.getElementById('mapContinueBtn');
    const streetLoadInfo    = document.getElementById('streetLoadInfo');
    const streetAlphabetList = document.getElementById('gjilanStreetAlphabetList');
    const openStreetPickBtn = document.getElementById('openStreetPickBtn');
    const closeStreetPickBtn = document.getElementById('closeStreetPickBtn');
    const streetPickPanel   = document.getElementById('streetPickPanel');

    const setStreetPanelOpen = (open) => {
        if (!streetPickPanel) return;
        streetPickPanel.hidden = !open;
        if (openStreetPickBtn) openStreetPickBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };

    const renderAlphabetStreetList = () => {
        if (!streetAlphabetList) return;
        streetAlphabetList.innerHTML = buildGjilanStreetAlphabetRowsHtml(Array.isArray(map._allStreetNames) ? map._allStreetNames : []);
    };

    if (streetAlphabetList) {
        streetAlphabetList.addEventListener('click', (e) => {
            const btn = e.target && e.target.closest && e.target.closest('.street-pick-name-btn');
            if (!btn) return;
            const name = decodeURIComponent(btn.getAttribute('data-street') || '');
            if (!name) return;
            geocodeWithFallback(name).then(found => {
                if (!found) { if (selectedLabel) selectedLabel.textContent = 'Nuk u gjet vendndodhja. Provoni nga harta.'; return; }
                setSelection(found.lat, found.lng, found.address, found.streetName || '');
                setStreetPanelOpen(false);
            }).catch(() => { if (selectedLabel) selectedLabel.textContent = 'Gabim gjatë kërkimit. Provoni përsëri.'; });
        });
    }

    if (openStreetPickBtn) {
        openStreetPickBtn.addEventListener('click', () => {
            setStreetPanelOpen(true);
            renderAlphabetStreetList();
            if (!(Array.isArray(map._allStreetNames) && map._allStreetNames.length)) {
                if (streetLoadInfo) streetLoadInfo.textContent = 'Po ringarkohen emrat e rrugëve…';
                loadGjilanStreetNames().catch(() => {
                    if (streetLoadInfo) streetLoadInfo.textContent = 'Lista nuk u ngarkua. Kontrolloni lidhjen.';
                    renderAlphabetStreetList();
                });
            }
        });
    }
    if (closeStreetPickBtn) closeStreetPickBtn.addEventListener('click', () => setStreetPanelOpen(false));

    const setSelection = (lat, lng, address, streetName = '') => {
        if (marker) map.removeLayer(marker);
        marker = L.marker([lat, lng], { icon: dangerDogIcon }).addTo(map);
        map.setView([lat, lng], 16);
        selected = { lat, lng, address, streetName };
        if (selectedLabel) selectedLabel.textContent = `Vendndodhja e zgjedhur: ${address}`;
    };

    const geocodeWithFallback = async (term) => {
        const enc = encodeURIComponent(`${term}, Gjilan, Kosovo`);
        for (const url of [
            `https://geocode.maps.co/search?q=${enc}`,
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${enc}`,
        ]) {
            try {
                const res = await fetch(url);
                if (!res.ok) continue;
                const results = await res.json();
                if (!results || !results.length) continue;
                const f = results[0];
                return {
                    lat: parseFloat(f.lat), lng: parseFloat(f.lon),
                    address: f.display_name || `${parseFloat(f.lat).toFixed(5)}, ${parseFloat(f.lon).toFixed(5)}`,
                    streetName: f.address?.road || f.address?.pedestrian || f.address?.neighbourhood || '',
                };
            } catch (_) {}
        }
        return null;
    };

    const reverseGeocodeWithFallback = async (lat, lng) => {
        for (const url of [
            `https://geocode.maps.co/reverse?lat=${lat}&lon=${lng}`,
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
        ]) {
            try {
                const res = await fetch(url);
                if (!res.ok) continue;
                const data = await res.json();
                if (!data) continue;
                return {
                    address: data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                    streetName: data.address?.road || data.address?.pedestrian || data.address?.neighbourhood || '',
                };
            } catch (_) {}
        }
        return { address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, streetName: '' };
    };

    const loadGjilanStreetNames = async () => {
        const sw = gjilanBounds.getSouthWest(), ne = gjilanBounds.getNorthEast();
        const bbox = `${sw.lat},${sw.lng},${ne.lat},${ne.lng}`;
        const query = `[out:json][timeout:90];\n(\nway["highway"]["name"](${bbox});\nway["highway"]["name:sq"](${bbox});\nway["highway"]["name:sr"](${bbox});\n);\nout tags;`;
        const body = `data=${encodeURIComponent(query)}`;
        let data = null;
        for (const url of ['https://overpass-api.de/api/interpreter','https://lz4.overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']) {
            try {
                const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body, mode: 'cors' });
                if (!res.ok) continue;
                data = await res.json();
                break;
            } catch (_) {}
        }
        if (!data) throw new Error('Overpass unavailable');
        const names = collectStreetNamesFromOverpassElements(data.elements);
        if (!names.length) throw new Error('No names');
        map._allStreetNames = names;
        writeCachedGjilanStreetNames(names);
        if (streetLoadInfo) streetLoadInfo.textContent = `U ngarkuan ${names.length} emra rrugësh.`;
        if (streetPickPanel && !streetPickPanel.hidden) renderAlphabetStreetList();
    };

    map.on('click', async (e) => {
        const { lat, lng } = e.latlng;
        const resolved = await reverseGeocodeWithFallback(lat, lng);
        setSelection(lat, lng, resolved.address, resolved.streetName || '');
    });

    if (continueBtn) {
        continueBtn.onclick = () => {
            if (!selected) { alert('Ju lutem zgjidhni një vendndodhje.'); return; }
            localStorage.setItem(LOCATION_PICK_KEY, JSON.stringify(selected));
            if (window.opener && !window.opener.closed) {
                window.opener.focus();
                window.close();
            } else {
                window.location.href = 'kerkesat.php';
            }
        };
    }

    loadGjilanStreetNames().catch(() => {
        const fallback = readCachedGjilanStreetNames();
        if (fallback && fallback.length) {
            map._allStreetNames = fallback;
            if (streetLoadInfo) streetLoadInfo.textContent = `Po përdoren ${fallback.length} emra të ruajtur lokalisht.`;
            if (streetPickPanel && !streetPickPanel.hidden) renderAlphabetStreetList();
        } else if (streetLoadInfo) {
            streetLoadInfo.textContent = 'Lista nuk u ngarkua. Zgjidhni një pikë në hartë.';
        }
    });
}

// ── PDF generation ────────────────────────────────────────────────────────────

function downloadReportPdf(report) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(22); doc.setTextColor(37, 99, 235);
    doc.text('MBROJTJA.KS', 20, 30);

    doc.setFontSize(10); doc.setTextColor(100, 116, 139);
    doc.text('Platforma Kombëtare e Sigurisë për Incidentet me Qentë Endacak', 20, 37);

    doc.setDrawColor(226, 232, 240);
    doc.line(20, 45, 190, 45);

    doc.setFontSize(16); doc.setTextColor(15, 23, 42);
    doc.text(report.type === 'request' ? 'KERKESE PER NDERHYRJE' : 'ANKESE PER NEGLIZHENCE', 20, 60);

    doc.setFontSize(11); doc.setTextColor(15, 23, 42);
    doc.text(`Komuna: ${report.municipality}`, 20, 75);
    doc.text(`Fshati: ${report.village}`, 20, 82);
    doc.text(`Data e Incidentit: ${report.eventDate}`, 20, 89);
    doc.text(`Lokacioni: ${report.exactLocation || '—'}`, 20, 96);
    doc.text(`Koha e Raportimit: ${report.date} ${report.time}`, 20, 103);

    doc.setFontSize(10); doc.setTextColor(100, 116, 139);
    doc.text('Pershkrimi i detajuar:', 20, 115);
    doc.setTextColor(51, 65, 85);
    doc.text(doc.splitTextToSize(report.content, 170), 20, 125);

    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text('Ky raport eshte gjeneruar ne menyre automatike nga platforma Mbrojtja.ks', 20, 280);

    doc.save(`raporti_mbrojtja_${report.municipality}_${report.id}.pdf`);
}
