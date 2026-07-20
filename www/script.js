 const $ = (id) => document.getElementById(id);

 // UTC clock
 function updateClock() {
     $("utcTime").textContent = new Date().toISOString().substr(11, 8);
 }
 setInterval(updateClock, 1000);
 updateClock();

 // Haversine distance in meters
 function haversine(lat1, lon1, lat2, lon2) {
     const R = 6371000;
     const toRad = (d) => (d * Math.PI) / 180;
     const phi1 = toRad(lat1),
         phi2 = toRad(lat2);
     const dphi = toRad(lat2 - lat1);
     const dlam = toRad(lon2 - lon1);
     const a = Math.sin(dphi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dlam / 2) ** 2;
     return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
 }

 // Initial bearing from point 1 to point 2 (degrees, 0-360, 0=N)
 function bearing(lat1, lon1, lat2, lon2) {
     const toRad = (d) => (d * Math.PI) / 180;
     const toDeg = (r) => (r * 180) / Math.PI;
     const phi1 = toRad(lat1),
         phi2 = toRad(lat2);
     const dlam = toRad(lon2 - lon1);
     const y = Math.sin(dlam) * Math.cos(phi2);
     const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dlam);
     return (toDeg(Math.atan2(y, x)) + 360) % 360;
 }

 function toast(msg) {
     const t = $("toast");
     t.textContent = "⚠  " + msg;
     t.classList.add("show");
     setTimeout(() => t.classList.remove("show"), 3500);
 }

 function validate(lat, lon) {
     if (isNaN(lat) || isNaN(lon)) return false;
     if (lat < -90 || lat > 90) return false;
     if (lon < -180 || lon > 180) return false;
     return true;
 }

 function fmt(n, dec = 4) {
     if (!isFinite(n)) return "—";
     return n.toFixed(dec);
 }

 function signed(n, dec = 3) {
     if (!isFinite(n)) return "—";
     return (n >= 0 ? "+" : "") + n.toFixed(dec);
 }

 function compass(brg) {
     const dirs = [
         "N",
         "NNE",
         "NE",
         "ENE",
         "E",
         "ESE",
         "SE",
         "SSE",
         "S",
         "SSW",
         "SW",
         "WSW",
         "W",
         "WNW",
         "NW",
         "NNW",
     ];
     return dirs[Math.round(brg / 22.5) % 16];
 }

 function rating(error, targetSize) {
     const r = error / targetSize;
     if (r <= 0.1) return '<span class="glow-green" style="color: var(--green);">EXCELLENT</span>';
     if (r <= 0.5) return '<span style="color: var(--green);">GOOD</span>';
     if (r <= 1.0) return '<span style="color: var(--accent);">MARGINAL</span>';
     if (r <= 2.0) return '<span style="color: #f97316;">POOR</span>';
     return '<span class="glow-red" style="color: var(--red);">CRITICAL</span>';
 }

 let plotData = null;

 function calculate() {
     const refLat = parseFloat($("refLat").value);
     const refLon = parseFloat($("refLon").value);
     const eoirLat = parseFloat($("eoirLat").value);
     const eoirLon = parseFloat($("eoirLon").value);
     const visLat = parseFloat($("visLat").value);
     const visLon = parseFloat($("visLon").value);
     const targetSize = parseFloat($("targetSize").value);

     if (!validate(refLat, refLon)) return toast("Invalid reference coordinates");
     if (!validate(eoirLat, eoirLon)) return toast("Invalid EO/IR sensor coordinates");
     if (!validate(visLat, visLon)) return toast("Invalid vision processor coordinates");
     if (isNaN(targetSize) || targetSize <= 0) return toast("Target size must be greater than 0");

     // Compute errors
     const eoirDist = haversine(refLat, refLon, eoirLat, eoirLon);
     const visDist = haversine(refLat, refLon, visLat, visLon);
     const eoirBrg = bearing(refLat, refLon, eoirLat, eoirLon);
     const visBrg = bearing(refLat, refLon, visLat, visLon);

     const eoirN = eoirDist * Math.cos((eoirBrg * Math.PI) / 180);
     const eoirE = eoirDist * Math.sin((eoirBrg * Math.PI) / 180);
     const visN = visDist * Math.cos((visBrg * Math.PI) / 180);
     const visE = visDist * Math.sin((visBrg * Math.PI) / 180);

     const eoirRatio = eoirDist / targetSize;
     const visRatio = visDist / targetSize;

     // Populate table
     $("eoirLatOut").textContent = fmt(eoirLat, 6);
     $("visLatOut").textContent = fmt(visLat, 6);
     $("eoirLonOut").textContent = fmt(eoirLon, 6);
     $("visLonOut").textContent = fmt(visLon, 6);
     $("eoirDist").textContent = fmt(eoirDist, 3);
     $("visDist").textContent = fmt(visDist, 3);
     $("eoirBrg").textContent = fmt(eoirBrg, 2) + "° " + compass(eoirBrg);
     $("visBrg").textContent = fmt(visBrg, 2) + "° " + compass(visBrg);
     $("eoirNorth").textContent = signed(eoirN);
     $("visNorth").textContent = signed(visN);
     $("eoirEast").textContent = signed(eoirE);
     $("visEast").textContent = signed(visE);
     $("eoirRatio").textContent = fmt(eoirRatio, 3);
     $("visRatio").textContent = fmt(visRatio, 3);

     // Hit assessment: error within target radius
     const eoirHit = eoirDist <= targetSize / 2;
     const visHit = visDist <= targetSize / 2;
     $("eoirHit").innerHTML = eoirHit
         ? '<span class="glow-green" style="color: var(--green);">● ON TARGET</span>'
         : '<span class="glow-red" style="color: var(--red);">● OFF TARGET</span>';
     $("visHit").innerHTML = visHit
         ? '<span class="glow-green" style="color: var(--green);">● ON TARGET</span>'
         : '<span class="glow-red" style="color: var(--red);">● OFF TARGET</span>';

     $("eoirRating").innerHTML = rating(eoirDist, targetSize);
     $("visRating").innerHTML = rating(visDist, targetSize);

     // Summary stats
     $("eoirErrorStat").textContent = fmt(eoirDist, 2);
     $("visErrorStat").textContent = fmt(visDist, 2);
     const delta = Math.abs(eoirDist - visDist);
     $("deltaStat").textContent = fmt(delta, 2);

     if (eoirDist < visDist) {
         $("deltaLabel").textContent = "EO/IR superior";
         $("deltaStat").style.color = "var(--cyan)";
     } else if (visDist < eoirDist) {
         $("deltaLabel").textContent = "Vision superior";
         $("deltaStat").style.color = "var(--green)";
     } else {
         $("deltaLabel").textContent = "systems tied";
         $("deltaStat").style.color = "var(--accent)";
     }

     $("summarySection").classList.remove("hidden");
     $("statusBadge").textContent = "ANALYSIS COMPLETE";
     $("statusBadge").className =
         "mono text-xs px-3 py-1 border border-[var(--green)] text-[var(--green)] blink";

     // Store for animation
     plotData = {
         eoirN,
         eoirE,
         visN,
         visE,
         eoirDist,
         visDist,
         targetSize,
         eoirBrg,
         visBrg,
     };
 }

 // ============ PLOT RENDERING ============
 const canvas = $("plot");
 const ctx = canvas.getContext("2d");

 function renderPlot() {
     const W = canvas.width,
         H = canvas.height;
     ctx.clearRect(0, 0, W, H);

     // Background grid
     ctx.strokeStyle = "rgba(255, 182, 39, 0.04)";
     ctx.lineWidth = 1;
     for (let x = 0; x < W; x += 40) {
         ctx.beginPath();
         ctx.moveTo(x, 0);
         ctx.lineTo(x, H);
         ctx.stroke();
     }
     for (let y = 0; y < H; y += 40) {
         ctx.beginPath();
         ctx.moveTo(0, y);
         ctx.lineTo(W, y);
         ctx.stroke();
     }

     if (!plotData) {
         ctx.fillStyle = "rgba(255, 182, 39, 0.3)";
         ctx.font = '14px "Share Tech Mono"';
         ctx.textAlign = "center";
         ctx.fillText("AWAITING SENSOR DATA...", W / 2, H / 2);
         ctx.textAlign = "left";
         return;
     }

     const { eoirN, eoirE, visN, visE, eoirDist, visDist, targetSize } = plotData;

     // Scale: fit all points with padding
     const maxDist = Math.max(eoirDist, visDist, targetSize, 1) * 1.25;
     const padding = 70;
     const cx = W / 2,
         cy = H / 2;
     const scale = Math.min((W / 2 - padding) / maxDist, (H / 2 - padding) / maxDist);

     // Range rings
     const ringStep = maxDist / 4;
     ctx.strokeStyle = "rgba(255, 182, 39, 0.12)";
     ctx.setLineDash([2, 4]);
     ctx.lineWidth = 1;
     for (let r = ringStep; r <= maxDist; r += ringStep) {
         ctx.beginPath();
         ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
         ctx.stroke();
         ctx.fillStyle = "rgba(255, 182, 39, 0.35)";
         ctx.font = '11px "Share Tech Mono"';
         ctx.fillText(r.toFixed(1) + "m", cx + 4, cy - r * scale + 14);
     }
     ctx.setLineDash([]);

     // Cross hairs
     ctx.strokeStyle = "rgba(255, 182, 39, 0.18)";
     ctx.lineWidth = 1;
     ctx.beginPath();
     ctx.moveTo(0, cy);
     ctx.lineTo(W, cy);
     ctx.moveTo(cx, 0);
     ctx.lineTo(cx, H);
     ctx.stroke();

     // Compass labels
     ctx.fillStyle = "rgba(255, 182, 39, 0.55)";
     ctx.font = 'bold 12px "Share Tech Mono"';
     ctx.fillText("N", cx - 5, 16);
     ctx.fillText("S", cx - 5, H - 6);
     ctx.fillText("W", 8, cy + 4);
     ctx.fillText("E", W - 16, cy + 4);

     // Target zone circle (radius = targetSize)
     ctx.strokeStyle = "rgba(255, 182, 39, 0.55)";
     ctx.setLineDash([5, 5]);
     ctx.lineWidth = 1.2;
     ctx.beginPath();
     ctx.arc(cx, cy, Math.max(targetSize, 0.5) * scale, 0, Math.PI * 2);
     ctx.stroke();
     ctx.setLineDash([]);
     ctx.fillStyle = "rgba(255, 182, 39, 0.7)";
     ctx.font = '10px "Share Tech Mono"';
     const tZoneR = Math.max(targetSize, 0.5) * scale;
     ctx.fillText("TARGET ZONE (Ø" + targetSize + "m)", cx + tZoneR + 6, cy - 4);

     // EOIR line + point (north up = subtract N from y; east right = add E to x)
     const eoirX = cx + eoirE * scale;
     const eoirY = cy - eoirN * scale;
     drawConnector(cx, cy, eoirX, eoirY, "rgba(6, 182, 212, 0.55)");
     drawPoint(eoirX, eoirY, "#06b6d4", "EO/IR", eoirDist.toFixed(2) + "m");

     // Vision line + point
     const visX = cx + visE * scale;
     const visY = cy - visN * scale;
     drawConnector(cx, cy, visX, visY, "rgba(74, 222, 128, 0.55)");
     drawPoint(visX, visY, "#4ade80", "VISION", visDist.toFixed(2) + "m");

     // Reference (drawn last so it stays on top)
     drawPoint(cx, cy, "#ffb627", "REF", "0.00m", true);

     // Sweep line (animated radar)
     const sweepAngle = ((Date.now() / 2500) % (Math.PI * 2)) - Math.PI / 2;
     const sweepLen = Math.min(W, H) / 2 - 10;
     const grad = ctx.createLinearGradient(
         cx,
         cy,
         cx + Math.cos(sweepAngle) * sweepLen,
         cy + Math.sin(sweepAngle) * sweepLen,
     );
     grad.addColorStop(0, "rgba(255, 182, 39, 0.25)");
     grad.addColorStop(1, "rgba(255, 182, 39, 0)");
     ctx.strokeStyle = grad;
     ctx.lineWidth = 2;
     ctx.beginPath();
     ctx.moveTo(cx, cy);
     ctx.lineTo(cx + Math.cos(sweepAngle) * sweepLen, cy + Math.sin(sweepAngle) * sweepLen);
     ctx.stroke();
 }

 function drawConnector(x1, y1, x2, y2, color) {
     ctx.strokeStyle = color;
     ctx.setLineDash([4, 4]);
     ctx.lineWidth = 1.2;
     ctx.beginPath();
     ctx.moveTo(x1, y1);
     ctx.lineTo(x2, y2);
     ctx.stroke();
     ctx.setLineDash([]);
 }

 function drawPoint(x, y, color, label, distLabel, isRef = false) {
     // Glow
     const grad = ctx.createRadialGradient(x, y, 0, x, y, 22);
     grad.addColorStop(0, color + "aa");
     grad.addColorStop(1, color + "00");
     ctx.fillStyle = grad;
     ctx.beginPath();
     ctx.arc(x, y, 22, 0, Math.PI * 2);
     ctx.fill();

     if (isRef) {
         // Crosshair for reference
         ctx.strokeStyle = color;
         ctx.lineWidth = 1.5;
         ctx.beginPath();
         ctx.moveTo(x - 14, y);
         ctx.lineTo(x - 5, y);
         ctx.moveTo(x + 5, y);
         ctx.lineTo(x + 14, y);
         ctx.moveTo(x, y - 14);
         ctx.lineTo(x, y - 5);
         ctx.moveTo(x, y + 5);
         ctx.lineTo(x, y + 14);
         ctx.stroke();
     }

     // Outer ring
     ctx.strokeStyle = color;
     ctx.lineWidth = 1.5;
     ctx.beginPath();
     ctx.arc(x, y, 8, 0, Math.PI * 2);
     ctx.stroke();

     // Inner dot
     ctx.fillStyle = color;
     ctx.beginPath();
     ctx.arc(x, y, 3.5, 0, Math.PI * 2);
     ctx.fill();

     // Label
     ctx.fillStyle = color;
     ctx.font = 'bold 11px "Share Tech Mono"';
     ctx.fillText(label, x + 12, y - 10);
     ctx.font = '10px "Share Tech Mono"';
     ctx.fillStyle = color + "cc";
     ctx.fillText(distLabel, x + 12, y + 4);
 }

 // Animation loop for radar sweep
 function animate() {
     renderPlot();
     requestAnimationFrame(animate);
 }

 // Theme toggle
 const themeToggle = $("themeToggle");
 function toggleTheme() {
     const isLight = document.documentElement.getAttribute("data-theme") === "light";
     if (isLight) {
         document.documentElement.removeAttribute("data-theme");
         themeToggle.textContent = "☀ LIGHT";
     } else {
         document.documentElement.setAttribute("data-theme", "light");
         themeToggle.textContent = "☾ DARK";
     }
 }
 themeToggle.addEventListener("click", toggleTheme);

 // Wire up events
 $("calcBtn").addEventListener("click", calculate);
 document.querySelectorAll(".input-field").forEach((el) => {
     el.addEventListener("keydown", (e) => {
         if (e.key === "Enter") calculate();
     });
 });

 // Initial render + calculation
 animate();
 calculate();
