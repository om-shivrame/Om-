import {
  CULTURAL_EVENTS,
  JALGAON_PLACES,
  MARKET_ITEMS,
  STREET_SELLERS,
} from '../data/jalgaonData';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates and downloads a standalone, printable (PDF-ready) HTML document
 * containing the full Jalgaon Live City Atlas, 50 real places, 14 street sellers,
 * market price catalog, 5 Maharashtrian cultural events, and game controls.
 */
export function downloadJalgaonGuideDocument() {
  const placesRows = JALGAON_PLACES.map(
    (p, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${esc(p.name)}</strong><br><span class="mr">${esc(p.marathi)}</span></td>
        <td><span class="badge">${esc(p.category.replace('_', ' '))}</span></td>
        <td>${esc(p.description)}${p.hasVehicleStation ? ' <em>(Vehicle Station)</em>' : ''}</td>
      </tr>`
  ).join('');

  const sellersRows = STREET_SELLERS.map(
    (s, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${esc(s.sellerName)}</strong><br>${esc(s.stallTitle)} <span class="mr">(${esc(s.marathi)})</span></td>
        <td class="mr">“${esc(s.callMarathi)}”<br><span class="en">${esc(s.callEnglish)}</span></td>
      </tr>`
  ).join('');

  const marketRows = MARKET_ITEMS.map(
    (m) => `
      <tr>
        <td><strong>${esc(m.name)}</strong> <span class="mr">(${esc(m.marathi)})</span></td>
        <td>${esc(m.category.replace('_', ' '))}</td>
        <td>${esc(m.placeName)}</td>
        <td class="price">₹${m.price}</td>
        <td>${esc(m.description)}${m.energyBoost ? ` (+${m.energyBoost} Energy)` : ''}</td>
      </tr>`
  ).join('');

  const eventsRows = CULTURAL_EVENTS.map(
    (e) => `
      <div class="card">
        <h3>${esc(e.name)} <span class="mr">· ${esc(e.marathi)}</span></h3>
        <div class="meta">${esc(e.season)} · ${esc(e.locationName)} · Reward: ₹${e.rewardRupees} (${esc(e.specialItem)})</div>
        <p>${esc(e.description)}</p>
        <p class="mr">“${esc(e.announcementMarathi)}” <span class="en">— ${esc(e.announcementEnglish)}</span></p>
      </div>`
  ).join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Jalgaon Live — Complete City Simulator Guide</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #111827;
      background: #f8fafc;
      margin: 0;
      padding: 28px;
      line-height: 1.5;
    }
    .wrap { max-width: 980px; margin: 0 auto; background: #fff; padding: 36px; border-radius: 16px; box-shadow: 0 8px 28px rgba(0,0,0,0.08); }
    .hero { border-bottom: 3px solid #ea580c; padding-bottom: 18px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
    h1 { margin: 0; font-size: 28px; color: #0f172a; }
    h2 { margin: 28px 0 12px; font-size: 19px; color: #9a3412; border-left: 4px solid #ea580c; padding-left: 10px; }
    h3 { margin: 0 0 4px; font-size: 15px; }
    .sub { color: #b45309; font-weight: 600; font-size: 13px; }
    .mr { color: #9a3412; font-weight: 500; }
    .en { color: #475569; font-size: 12px; font-style: italic; }
    .meta { color: #64748b; font-size: 12px; margin-bottom: 6px; }
    .print-btn {
      background: #ea580c; color: #fff; border: none; border-radius: 8px;
      padding: 9px 16px; font-weight: 700; font-size: 13px; cursor: pointer;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; background: #fffbeb; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 16px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #fef3c7; color: #78350f; font-weight: 700; }
    .price { font-weight: 700; color: #15803d; white-space: nowrap; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; background: #f1f5f9; color: #334155; font-size: 11px; text-transform: capitalize; }
    @media print {
      body { background: #fff; padding: 0; }
      .wrap { box-shadow: none; padding: 12px; }
      .print-btn { display: none; }
      h2 { page-break-after: avoid; }
      tr, .card { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <div>
        <div class="sub">जळगाव, महाराष्ट्र · Offline Reference Document</div>
        <h1>Jalgaon Live — 3D City Simulator Guide</h1>
        <div class="meta">50 Real Places · ${STREET_SELLERS.length} Animated Street Sellers · ${MARKET_ITEMS.length} Market Items · ${CULTURAL_EVENTS.length} Cultural Events · Online Multiplayer</div>
      </div>
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <h2>1. Controls &amp; 360° Hand View</h2>
    <div class="grid">
      <div class="card"><strong>Move / Drive</strong><br>Use WASD / Arrow Keys or the bottom-left 3D Joystick. Hold <strong>Shift</strong> / <strong>Run / Boost</strong> to sprint or turbo.</div>
      <div class="card"><strong>360° Hand View (V)</strong><br>Press <strong>V</strong> or tap <strong>3rd View / Hand 360°</strong>. Drag anywhere to look 360°, tap <strong>Left/Right</strong>, <strong>1×/1.5× Zoom</strong>, <strong>Wave</strong>, or press <strong>R</strong> to recenter.</div>
      <div class="card"><strong>Road Vehicles (F / E)</strong><br>Walk up to any moving or parked bike, auto-rickshaw, or car on the road and press <strong>F</strong>, <strong>E</strong>, or <strong>Ride</strong> to hop in!</div>
      <div class="card"><strong>Street Sellers &amp; Shops (E)</strong><br>Walk up to any waving street seller and press <strong>E</strong> / <strong>Buy</strong> to hear their Marathi call and Buy or Purchase &amp; Eat directly.</div>
      <div class="card"><strong>Map &amp; Bag</strong><br><strong>M</strong> opens the 50-place Full Map (teleport or set GPS pin). <strong>B</strong> opens your Bag. <strong>H</strong> sounds the vehicle horn.</div>
      <div class="card"><strong>Install as App</strong><br>Use the <strong>Get App / Install App</strong> button in Chrome, Edge, or Safari (Share → Add to Home Screen) to run Jalgaon Live fullscreen like a native app.</div>
    </div>

    <h2>2. ${STREET_SELLERS.length} Living Street Sellers</h2>
    <table>
      <thead><tr><th>#</th><th>Seller &amp; Stall</th><th>Marathi Voice Call</th></tr></thead>
      <tbody>${sellersRows}</tbody>
    </table>

    <h2>3. Market &amp; Street Food Catalog (${MARKET_ITEMS.length} Items)</h2>
    <table>
      <thead><tr><th>Item</th><th>Category</th><th>Location</th><th>Price</th><th>Description</th></tr></thead>
      <tbody>${marketRows}</tbody>
    </table>

    <h2>4. Maharashtrian Cultural Events (${CULTURAL_EVENTS.length})</h2>
    ${eventsRows}

    <h2>5. All ${JALGAON_PLACES.length} Real Jalgaon Landmarks</h2>
    <table>
      <thead><tr><th>#</th><th>Place Name (English &amp; Marathi)</th><th>Category</th><th>Details</th></tr></thead>
      <tbody>${placesRows}</tbody>
    </table>

    <footer style="margin-top:28px;padding-top:14px;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#64748b;">
      © 2026 <strong>Created by Om Shivrame</strong>. All rights reserved. · Jalgaon Live — 3D City Simulator
    </footer>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Jalgaon-Live-Guide.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
