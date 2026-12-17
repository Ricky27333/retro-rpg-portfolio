/**
 * Interactive Project Mini-Simulators & byteXL Coding Challenge Quiz.
 * Zero external dependencies — pure Vanilla JS + HTML5 Canvas.
 */
(function () {
  const cleanups = [];

  function registerCleanup(fn) {
    cleanups.push(fn);
  }

  function cleanup() {
    while (cleanups.length) {
      const fn = cleanups.pop();
      try {
        fn();
      } catch (_err) {}
    }
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text ?? "");
    return div.innerHTML;
  }

  // 1. AgriNeX Vertical Farming Interactive Simulator
  function mountAgriNeXSim(container) {
    if (!container) return;

    const tiers = [
      { id: 1, name: "Tier 1 (Top) — Leafy Greens", soil: "Hydro-Loam", active: true, moisture: 68, health: 94 },
      { id: 2, name: "Tier 2 (Mid) — Basil & Herbs", soil: "Coco-Peat", active: true, moisture: 54, health: 86 },
      { id: 3, name: "Tier 3 (Base) — Root Crops", soil: "Bio-Compost", active: true, moisture: 72, health: 96 },
    ];
    let autoIrrigation = false;
    let aiScanActive = false;
    let scanProgress = 0;

    container.innerHTML = `
      <div class="sim-box">
        <div class="sim-header">
          <span class="sim-title">LIVE SIMULATOR — AGRINEX MULTI-SOIL POLE &amp; AIOT TELEMETRY</span>
          <div class="tag-row">
            <button class="pixel-btn small" id="agriIrrigBtn">Auto-Irrigation: OFF</button>
            <button class="pixel-btn small cyan" id="agriScanBtn">AI Crop Scan</button>
          </div>
        </div>
        <div class="sim-layout">
          <div class="pole-stack" id="agriPoleStack"></div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <div class="sim-telemetry-grid">
              <div class="tele-box">
                <div class="tele-label">AVG MOISTURE</div>
                <div class="tele-val" id="agriAvgMoist">--%</div>
              </div>
              <div class="tele-box">
                <div class="tele-label">PLANT HEALTH</div>
                <div class="tele-val" id="agriAvgHealth">--%</div>
              </div>
              <div class="tele-box">
                <div class="tele-label">ACTIVE TIERS</div>
                <div class="tele-val" id="agriActiveCount">3 / 3</div>
              </div>
              <div class="tele-box">
                <div class="tele-label">FLOW VALVE</div>
                <div class="tele-val" id="agriFlowRate">0.0 L/m</div>
              </div>
            </div>
            <div class="quiz-feedback" id="agriAiStatus">
              Click any soil tier on the pole to toggle it, or enable Auto-Irrigation &amp; AI Crop Scan.
            </div>
          </div>
        </div>
      </div>
    `;

    const poleStack = container.querySelector("#agriPoleStack");
    const irrigBtn = container.querySelector("#agriIrrigBtn");
    const scanBtn = container.querySelector("#agriScanBtn");
    const avgMoistEl = container.querySelector("#agriAvgMoist");
    const avgHealthEl = container.querySelector("#agriAvgHealth");
    const activeCountEl = container.querySelector("#agriActiveCount");
    const flowRateEl = container.querySelector("#agriFlowRate");
    const aiStatusEl = container.querySelector("#agriAiStatus");

    function renderPole() {
      poleStack.innerHTML = tiers
        .map(
          (t) => `
        <div class="pole-tier ${t.active ? "active" : ""}" data-tier-id="${t.id}" title="Click to toggle tier">
          <div>
            <div style="font-family:var(--pixel-font); font-size:8px; color:${t.active ? "#4ade80" : "#94a3b8"};">
              ${t.name}
            </div>
            <div style="font-size:17px; color:var(--text-muted);">
              ${t.soil} • ${t.active ? "VALVE OPEN" : "STANDBY"} • Moisture ${Math.round(t.moisture)}% • Health ${Math.round(t.health)}%
            </div>
          </div>
          <div class="pole-tier-bar">
            <div class="pole-tier-fill" style="width:${Math.round(t.moisture)}%"></div>
          </div>
        </div>
      `
        )
        .join("");

      poleStack.querySelectorAll("[data-tier-id]").forEach((el) => {
        el.addEventListener("click", () => {
          const id = Number(el.dataset.tierId);
          const tier = tiers.find((x) => x.id === id);
          if (tier) {
            tier.active = !tier.active;
            if (window.retroAudio) window.retroAudio.playOpen();
            renderPole();
            updateTelemetry();
          }
        });
      });
    }

    function updateTelemetry() {
      const active = tiers.filter((t) => t.active);
      activeCountEl.textContent = `${active.length} / ${tiers.length}`;
      if (!active.length) {
        avgMoistEl.textContent = "OFF";
        avgHealthEl.textContent = "OFF";
        flowRateEl.textContent = "0.0 L/m";
        return;
      }
      const avgM = active.reduce((s, t) => s + t.moisture, 0) / active.length;
      const avgH = active.reduce((s, t) => s + t.health, 0) / active.length;
      avgMoistEl.textContent = `${Math.round(avgM)}%`;
      avgHealthEl.textContent = `${Math.round(avgH)}%`;
      flowRateEl.textContent = autoIrrigation ? `${(active.length * 0.6).toFixed(1)} L/m` : "0.0 L/m";
    }

    irrigBtn.addEventListener("click", () => {
      autoIrrigation = !autoIrrigation;
      irrigBtn.textContent = `Auto-Irrigation: ${autoIrrigation ? "ON" : "OFF"}`;
      irrigBtn.classList.toggle("accent", autoIrrigation);
      if (window.retroAudio) window.retroAudio.playSuccess();
      aiStatusEl.textContent = autoIrrigation
        ? "Auto-Irrigation Pump ENGAGED — balancing moisture across active soil tiers."
        : "Auto-Irrigation Pump PAUSED — monitoring passive soil moisture retention.";
      updateTelemetry();
    });

    scanBtn.addEventListener("click", () => {
      aiScanActive = true;
      scanProgress = 0;
      scanBtn.disabled = true;
      scanBtn.textContent = "Scanning Leaf RGB...";
      if (window.retroAudio) window.retroAudio.playOpen();
      aiStatusEl.textContent = "ML + Image Processing pipeline capturing multi-tier canopy frames...";
    });

    const intervalId = window.setInterval(() => {
      let changed = false;
      for (const t of tiers) {
        if (!t.active) continue;
        if (autoIrrigation) {
          if (t.moisture < 76) {
            t.moisture = Math.min(78, t.moisture + 1.8);
            changed = true;
          }
          if (t.health < 98) {
            t.health = Math.min(99, t.health + 0.6);
            changed = true;
          }
        } else {
          if (t.moisture > 34) {
            t.moisture = Math.max(34, t.moisture - 0.5);
            changed = true;
          }
          if (t.moisture < 45 && t.health > 68) {
            t.health = Math.max(68, t.health - 0.4);
            changed = true;
          }
        }
      }

      if (aiScanActive) {
        scanProgress += 25;
        if (scanProgress >= 100) {
          aiScanActive = false;
          scanBtn.disabled = false;
          scanBtn.textContent = "AI Crop Scan";
          const active = tiers.filter((t) => t.active);
          if (!active.length) {
            aiStatusEl.textContent = "AI Scan: No active tiers selected on vertical pole.";
          } else {
            const dryTier = active.find((t) => t.moisture < 50);
            if (dryTier) {
              aiStatusEl.textContent = `AI Vision Result: ${dryTier.name} moisture low (${Math.round(dryTier.moisture)}%) — recommend Auto-Irrigation ON.`;
            } else {
              const avgH = Math.round(active.reduce((s, t) => s + t.health, 0) / active.length);
              aiStatusEl.textContent = `AI Vision Result: Healthy Chlorophyll Index (${avgH}% confidence) • Zero blight detected.`;
            }
          }
          if (window.retroAudio) window.retroAudio.playSuccess();
        }
      }

      if (changed) {
        renderPole();
        updateTelemetry();
      }
    }, 350);

    registerCleanup(() => window.clearInterval(intervalId));
    renderPole();
    updateTelemetry();
  }

  // 2. Arduino Radar Detection Interactive Simulator
  function mountRadarSim(container) {
    if (!container) return;

    container.innerHTML = `
      <div class="sim-box">
        <div class="sim-header">
          <span class="sim-title">LIVE SIMULATOR — ARDUINO SERVO &amp; ULTRASONIC RADAR</span>
          <div class="tag-row">
            <button class="pixel-btn small cyan" id="radarRandBtn">Random Target</button>
            <button class="pixel-btn small" id="radarClearBtn">Clear</button>
          </div>
        </div>
        <div class="sim-layout">
          <div>
            <canvas class="radar-canvas" id="miniRadarCanvas" width="360" height="210"></canvas>
            <div style="font-size:17px; color:var(--text-muted); margin-top:4px;">
              Move mouse or click inside the green sonar arc to place/move a target!
            </div>
          </div>
          <div class="sim-telemetry-grid">
            <div class="tele-box">
              <div class="tele-label">TARGET ANGLE</div>
              <div class="tele-val" id="radarTargetAngle">62°</div>
            </div>
            <div class="tele-box">
              <div class="tele-label">DISTANCE</div>
              <div class="tele-val" id="radarTargetDist">112 cm</div>
            </div>
            <div class="tele-box">
              <div class="tele-label">SERVO SWEEP</div>
              <div class="tele-val" id="radarSweepDeg">0°</div>
            </div>
            <div class="tele-box">
              <div class="tele-label">DETECTOR</div>
              <div class="tele-val" id="radarStatusVal">LOCKED</div>
            </div>
          </div>
        </div>
      </div>
    `;

    const rCanvas = container.querySelector("#miniRadarCanvas");
    const rCtx = rCanvas.getContext("2d");
    const angleEl = container.querySelector("#radarTargetAngle");
    const distEl = container.querySelector("#radarTargetDist");
    const sweepEl = container.querySelector("#radarSweepDeg");
    const statusEl = container.querySelector("#radarStatusVal");

    const cx = rCanvas.width / 2;
    const cy = rCanvas.height - 18;
    const maxR = 165;

    let sweepDeg = 20;
    let sweepDir = 1;
    let target = { angleDeg: 62, distCm: 112, pulse: 0 };

    function setTargetFromPointer(e) {
      const rect = rCanvas.getBoundingClientRect();
      const sx = rCanvas.width / rect.width;
      const sy = rCanvas.height / rect.height;
      const px = (e.clientX - rect.left) * sx;
      const py = (e.clientY - rect.top) * sy;

      const dx = px - cx;
      const dy = cy - py;
      if (dy < 2) return;
      const rad = Math.atan2(dy, dx);
      const deg = Math.max(0, Math.min(180, Math.round((rad * 180) / Math.PI)));
      const rPx = Math.min(maxR, Math.hypot(dx, dy));
      const distCm = Math.max(5, Math.min(200, Math.round((rPx / maxR) * 200)));
      target = { angleDeg: deg, distCm, pulse: 1 };
      updateReadout();
    }

    function updateReadout() {
      if (!target) {
        angleEl.textContent = "--°";
        distEl.textContent = "-- cm";
        statusEl.textContent = "CLEAR";
        statusEl.style.color = "#4ade80";
      } else {
        angleEl.textContent = `${target.angleDeg}°`;
        distEl.textContent = `${target.distCm} cm`;
        statusEl.textContent = "TARGET LOCKED";
        statusEl.style.color = "#fb7185";
      }
    }

    rCanvas.addEventListener("mousemove", (e) => {
      if (e.buttons === 1 || !target) {
        setTargetFromPointer(e);
      } else {
        // Live tracking on hover too for instant interactivity
        setTargetFromPointer(e);
      }
    });
    rCanvas.addEventListener("click", (e) => {
      setTargetFromPointer(e);
      if (window.retroAudio) window.retroAudio.playOpen();
    });

    container.querySelector("#radarRandBtn").addEventListener("click", () => {
      target = {
        angleDeg: Math.floor(15 + Math.random() * 150),
        distCm: Math.floor(25 + Math.random() * 165),
        pulse: 1,
      };
      if (window.retroAudio) window.retroAudio.playOpen();
      updateReadout();
    });

    container.querySelector("#radarClearBtn").addEventListener("click", () => {
      target = null;
      updateReadout();
    });

    let rafId = null;
    let lastTs = performance.now();

    function drawRadar(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      sweepDeg += sweepDir * 95 * dt;
      if (sweepDeg >= 180) {
        sweepDeg = 180;
        sweepDir = -1;
      } else if (sweepDeg <= 0) {
        sweepDeg = 0;
        sweepDir = 1;
      }
      sweepEl.textContent = `${Math.round(sweepDeg)}°`;

      rCtx.fillStyle = "#04120e";
      rCtx.fillRect(0, 0, rCanvas.width, rCanvas.height);

      // Distance rings (50, 100, 150, 200cm)
      rCtx.strokeStyle = "rgba(16, 185, 129, 0.35)";
      rCtx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        rCtx.beginPath();
        rCtx.arc(cx, cy, (maxR / 4) * i, Math.PI, 0, false);
        rCtx.stroke();
      }

      // Angle spokes
      for (const deg of [0, 30, 60, 90, 120, 150, 180]) {
        const rad = (deg * Math.PI) / 180;
        rCtx.beginPath();
        rCtx.moveTo(cx, cy);
        rCtx.lineTo(cx + Math.cos(rad) * maxR, cy - Math.sin(rad) * maxR);
        rCtx.stroke();
      }

      // Sweep trail & beam
      const sweepRad = (sweepDeg * Math.PI) / 180;
      rCtx.fillStyle = "rgba(52, 211, 153, 0.16)";
      rCtx.beginPath();
      rCtx.moveTo(cx, cy);
      const trailA = -sweepRad - sweepDir * 0.22;
      const trailB = -sweepRad;
      rCtx.arc(cx, cy, maxR, Math.min(trailA, trailB), Math.max(trailA, trailB), false);
      rCtx.closePath();
      rCtx.fill();

      rCtx.strokeStyle = "#4ade80";
      rCtx.lineWidth = 2.5;
      rCtx.beginPath();
      rCtx.moveTo(cx, cy);
      rCtx.lineTo(cx + Math.cos(sweepRad) * maxR, cy - Math.sin(sweepRad) * maxR);
      rCtx.stroke();

      // Target blip
      if (target) {
        const tRad = (target.angleDeg * Math.PI) / 180;
        const tr = (target.distCm / 200) * maxR;
        const tx = cx + Math.cos(tRad) * tr;
        const ty = cy - Math.sin(tRad) * tr;

        if (Math.abs(sweepDeg - target.angleDeg) < 4) {
          target.pulse = 1;
        } else {
          target.pulse = Math.max(0.25, target.pulse - dt * 0.9);
        }

        rCtx.fillStyle = `rgba(251, 113, 133, ${target.pulse})`;
        rCtx.beginPath();
        rCtx.arc(tx, ty, 6, 0, Math.PI * 2);
        rCtx.fill();

        rCtx.strokeStyle = `rgba(251, 191, 36, ${target.pulse})`;
        rCtx.lineWidth = 1.5;
        rCtx.beginPath();
        rCtx.arc(tx, ty, 10 + (1 - target.pulse) * 8, 0, Math.PI * 2);
        rCtx.stroke();
      }

      // Labels
      rCtx.fillStyle = "#6ee7b7";
      rCtx.font = '10px "VT323", monospace';
      rCtx.fillText("0°", cx + maxR - 14, cy + 12);
      rCtx.fillText("90°", cx - 8, cy - maxR - 4);
      rCtx.fillText("180°", cx - maxR - 4, cy + 12);

      rafId = window.requestAnimationFrame(drawRadar);
    }

    updateReadout();
    rafId = window.requestAnimationFrame(drawRadar);
    registerCleanup(() => {
      if (rafId) window.cancelAnimationFrame(rafId);
    });
  }

  // 3. Indoor Air Quality Monitoring Interactive Simulator
  function mountAirQualitySim(container) {
    if (!container) return;

    let co2 = 520;
    let temp = 24;
    let pm25 = 18;

    container.innerHTML = `
      <div class="sim-box">
        <div class="sim-header">
          <span class="sim-title">LIVE SIMULATOR — INDOOR AIR QUALITY SENSOR NODE</span>
          <div class="tag-row">
            <button class="pixel-btn small accent" data-aqi-preset="fresh">Fresh Room</button>
            <button class="pixel-btn small gold-btn" data-aqi-preset="class">Crowded Lab</button>
            <button class="pixel-btn small danger" data-aqi-preset="fumes">Solder Fumes</button>
          </div>
        </div>
        <div class="aqi-led-row">
          <div class="led-pill" id="ledSafe"><span class="dot"></span> SAFE LED</div>
          <div class="led-pill" id="ledMod"><span class="dot"></span> MODERATE LED</div>
          <div class="led-pill" id="ledAlert"><span class="dot"></span> ALERT LED</div>
          <span class="tag" id="aqiRelayTag">VENTILATION: IDLE</span>
        </div>
        <div class="sim-layout">
          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="slider-row">
              <label><span>CO₂ Concentration</span><strong id="co2Val">520 ppm</strong></label>
              <input type="range" id="co2Slider" min="350" max="2400" step="10" value="520" />
            </div>
            <div class="slider-row">
              <label><span>Temperature</span><strong id="tempVal">24 °C</strong></label>
              <input type="range" id="tempSlider" min="16" max="42" step="1" value="24" />
            </div>
            <div class="slider-row">
              <label><span>PM2.5 Particulates</span><strong id="pmVal">18 µg/m³</strong></label>
              <input type="range" id="pmSlider" min="5" max="180" step="1" value="18" />
            </div>
          </div>
          <div class="sim-telemetry-grid">
            <div class="tele-box">
              <div class="tele-label">COMPUTED AQI</div>
              <div class="tele-val" id="aqiScoreVal">34</div>
            </div>
            <div class="tele-box">
              <div class="tele-label">AIR STATUS</div>
              <div class="tele-val" id="aqiStatusWord">SAFE</div>
            </div>
            <div class="tele-box" style="grid-column:span 2;">
              <div class="tele-label">THRESHOLD REPORT</div>
              <div style="font-size:18px; color:var(--text-main); margin-top:4px;" id="aqiReportText">
                Optimal indoor air quality. Sensor polling nominal.
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const co2Slider = container.querySelector("#co2Slider");
    const tempSlider = container.querySelector("#tempSlider");
    const pmSlider = container.querySelector("#pmSlider");

    function updateAqi() {
      co2 = Number(co2Slider.value);
      temp = Number(tempSlider.value);
      pm25 = Number(pmSlider.value);

      container.querySelector("#co2Val").textContent = `${co2} ppm`;
      container.querySelector("#tempVal").textContent = `${temp} °C`;
      container.querySelector("#pmVal").textContent = `${pm25} µg/m³`;

      const aqi = Math.min(350, Math.round((co2 - 350) * 0.08 + pm25 * 1.15 + Math.max(0, temp - 26) * 2.5));
      container.querySelector("#aqiScoreVal").textContent = String(aqi);

      const ledSafe = container.querySelector("#ledSafe");
      const ledMod = container.querySelector("#ledMod");
      const ledAlert = container.querySelector("#ledAlert");
      const statusWord = container.querySelector("#aqiStatusWord");
      const relayTag = container.querySelector("#aqiRelayTag");
      const reportEl = container.querySelector("#aqiReportText");

      ledSafe.className = "led-pill";
      ledMod.className = "led-pill";
      ledAlert.className = "led-pill";

      if (co2 >= 1400 || pm25 > 75 || temp >= 36) {
        ledAlert.classList.add("on-alert");
        statusWord.textContent = "ALERT";
        statusWord.style.color = "#fb7185";
        relayTag.textContent = "VENTILATION: MAX EXHAUST";
        relayTag.className = "tag alert";
        reportEl.textContent = "Threshold exceeded! Triggering exhaust relay and warning buzzer.";
      } else if (co2 >= 850 || pm25 > 35 || temp >= 30) {
        ledMod.classList.add("on-mod");
        statusWord.textContent = "MODERATE";
        statusWord.style.color = "#fbbf24";
        relayTag.textContent = "VENTILATION: LOW FAN";
        relayTag.className = "tag Legendary";
        reportEl.textContent = "Elevated CO₂/particulates detected — fresh air circulation recommended.";
      } else {
        ledSafe.classList.add("on-safe");
        statusWord.textContent = "SAFE";
        statusWord.style.color = "#4ade80";
        relayTag.textContent = "VENTILATION: IDLE";
        relayTag.className = "tag verified";
        reportEl.textContent = "Clean indoor air metrics within safe threshold.";
      }
    }

    [co2Slider, tempSlider, pmSlider].forEach((s) => s.addEventListener("input", updateAqi));

    container.querySelectorAll("[data-aqi-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = btn.dataset.aqiPreset;
        if (p === "fresh") {
          co2Slider.value = 460;
          tempSlider.value = 23;
          pmSlider.value = 14;
        } else if (p === "class") {
          co2Slider.value = 1120;
          tempSlider.value = 29;
          pmSlider.value = 44;
        } else {
          co2Slider.value = 1880;
          tempSlider.value = 35;
          pmSlider.value = 118;
        }
        if (window.retroAudio) window.retroAudio.playOpen();
        updateAqi();
      });
    });

    updateAqi();
  }

  // 4. Freelance Cafe Website Interactive Preview
  function mountCafeSim(container) {
    if (!container) return;

    const dishes = [
      { id: 1, name: "South Filter Kaapi", cat: "Coffee", price: 45, tag: "Bestseller" },
      { id: 2, name: "Pixel Espresso Shot", cat: "Coffee", price: 90, tag: "Rich Roast" },
      { id: 3, name: "Iced Caramel Brew", cat: "Coffee", price: 130, tag: "Chilled" },
      { id: 4, name: "Butter Croissant", cat: "Bakery", price: 85, tag: "Fresh Baked" },
      { id: 5, name: "Dark Fudge Brownie", cat: "Bakery", price: 95, tag: "Warm" },
      { id: 6, name: "Masala Cheese Toast", cat: "Bakery", price: 75, tag: "Crispy" },
    ];

    let activeCat = "All";
    let mobileMode = false;
    const cart = new Map();

    container.innerHTML = `
      <div class="sim-box" style="border-color:#fb7185;">
        <div class="sim-header">
          <span class="sim-title" style="color:#fda4af;">INTERACTIVE PREVIEW — FREELANCE CAFE RESPONSIVE SITE</span>
          <div class="tag-row">
            <button class="pixel-btn small active" id="cafeViewDesktop">Desktop View</button>
            <button class="pixel-btn small" id="cafeViewMobile">Mobile View</button>
          </div>
        </div>
        <div class="cafe-browser" id="cafeBrowser">
          <div class="cafe-nav">
            <span class="cafe-brand">☕ BREW &amp; BYTE CAFE</span>
            <div class="tag-row">
              <button class="tab-btn active" data-cafe-cat="All">All</button>
              <button class="tab-btn" data-cafe-cat="Coffee">Coffee</button>
              <button class="tab-btn" data-cafe-cat="Bakery">Bakery</button>
            </div>
          </div>
          <div class="cafe-menu-grid" id="cafeMenuGrid"></div>
          <div class="cafe-order-bar">
            <div id="cafeCartSummary">Order Preview: 0 items • ₹0</div>
            <div class="tag-row">
              <button class="pixel-btn small" id="cafeClearBtn">Clear</button>
              <button class="pixel-btn small accent" id="cafeOrderBtn">Place Demo Order</button>
            </div>
          </div>
          <div id="cafeOrderMsg" style="font-size:18px; color:#4ade80; margin-top:6px;"></div>
        </div>
      </div>
    `;

    const browser = container.querySelector("#cafeBrowser");
    const grid = container.querySelector("#cafeMenuGrid");
    const summaryEl = container.querySelector("#cafeCartSummary");
    const msgEl = container.querySelector("#cafeOrderMsg");

    function renderMenu() {
      const list = activeCat === "All" ? dishes : dishes.filter((d) => d.cat === activeCat);
      grid.innerHTML = list
        .map((d) => {
          const qty = cart.get(d.id) || 0;
          return `
            <div class="cafe-item">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong style="color:#fef3c7;">${d.name}</strong>
                <span class="tag">${d.tag}</span>
              </div>
              <div style="color:#fda4af;">₹${d.price} • ${d.cat}</div>
              <div style="display:flex; gap:6px; align-items:center; margin-top:4px;">
                <button class="pixel-btn small accent" data-add-dish="${d.id}">+ Add${qty ? ` (${qty})` : ""}</button>
                ${qty ? `<button class="pixel-btn small danger" data-rem-dish="${d.id}">-</button>` : ""}
              </div>
            </div>
          `;
        })
        .join("");

      grid.querySelectorAll("[data-add-dish]").forEach((b) => {
        b.addEventListener("click", () => {
          const id = Number(b.dataset.addDish);
          cart.set(id, (cart.get(id) || 0) + 1);
          msgEl.textContent = "";
          if (window.retroAudio) window.retroAudio.playOpen();
          renderMenu();
          renderCart();
        });
      });

      grid.querySelectorAll("[data-rem-dish]").forEach((b) => {
        b.addEventListener("click", () => {
          const id = Number(b.dataset.remDish);
          const next = (cart.get(id) || 0) - 1;
          if (next <= 0) cart.delete(id);
          else cart.set(id, next);
          renderMenu();
          renderCart();
        });
      });
    }

    function renderCart() {
      let count = 0;
      let total = 0;
      const names = [];
      for (const [id, qty] of cart.entries()) {
        const d = dishes.find((x) => x.id === id);
        if (!d) continue;
        count += qty;
        total += d.price * qty;
        names.push(`${qty}× ${d.name}`);
      }
      summaryEl.textContent = count
        ? `Order Preview (${count}): ${names.join(", ")} — Total: ₹${total}`
        : "Order Preview: 0 items • ₹0 (Add dishes above!)";
    }

    container.querySelectorAll("[data-cafe-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCat = btn.dataset.cafeCat;
        container.querySelectorAll("[data-cafe-cat]").forEach((x) => x.classList.remove("active"));
        btn.classList.add("active");
        renderMenu();
      });
    });

    container.querySelector("#cafeViewDesktop").addEventListener("click", () => {
      mobileMode = false;
      browser.classList.remove("mobile-view");
    });
    container.querySelector("#cafeViewMobile").addEventListener("click", () => {
      mobileMode = true;
      browser.classList.add("mobile-view");
    });

    container.querySelector("#cafeClearBtn").addEventListener("click", () => {
      cart.clear();
      msgEl.textContent = "";
      renderMenu();
      renderCart();
    });

    container.querySelector("#cafeOrderBtn").addEventListener("click", () => {
      if (!cart.size) {
        msgEl.style.color = "#fbbf24";
        msgEl.textContent = "Add at least one cafe item to preview an order!";
        return;
      }
      if (window.retroAudio) window.retroAudio.playSuccess();
      msgEl.style.color = "#4ade80";
      msgEl.textContent = "✓ Demo order ticket sent to Brew & Byte Cafe counter!";
      cart.clear();
      renderMenu();
      renderCart();
    });

    renderMenu();
    renderCart();
  }

  // 5. byteXL Coding Challenge Quiz (Backed by GET /api/quiz & POST /api/quiz/answer)
  async function mountByteXlQuiz(container, { sessionId, progress, onProgressSync }) {
    if (!container) return;

    const solvedSet = new Set(Array.isArray(progress?.quiz_solved_ids) ? progress.quiz_solved_ids : []);

    container.innerHTML = `
      <div class="quiz-panel">
        <div class="card-top">
          <div>
            <div class="card-title">⚡ byteXL CODING CHALLENGE (EARN +300 BONUS XP!)</div>
            <div class="card-sub" id="quizProgressSub">Loading challenge questions...</div>
          </div>
          <span class="tag Legendary" id="quizSolvedBadge">${solvedSet.size} Solved</span>
        </div>
        <div id="quizQuestionsWrap">Fetching questions from FastAPI...</div>
      </div>
    `;

    const wrap = container.querySelector("#quizQuestionsWrap");
    const subEl = container.querySelector("#quizProgressSub");
    const badgeEl = container.querySelector("#quizSolvedBadge");

    let questions = [];
    try {
      const res = await fetch("/api/quiz");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      questions = await res.json();
    } catch (_err) {
      subEl.textContent = "Challenge endpoint unavailable offline.";
      wrap.innerHTML = `<div class="quiz-feedback">Could not load /api/quiz right now. Verify the FastAPI server is running!</div>`;
      return;
    }

    function updateHeader() {
      const total = questions.length || 3;
      const done = questions.filter((q) => solvedSet.has(q.id)).length;
      subEl.textContent = `Solved ${done} / ${total} challenges • Python, Embedded C & DBMS`;
      badgeEl.textContent = `${done} / ${total} Solved`;
    }

    updateHeader();

    wrap.innerHTML = questions
      .map((q, qIdx) => {
        const isSolved = solvedSet.has(q.id);
        return `
          <div class="quiz-q-card ${isSolved ? "solved" : ""}" data-qid="${q.id}">
            <div class="card-top">
              <div style="font-family:var(--pixel-font); font-size:9px; color:var(--accent-cyan);">
                Q${qIdx + 1} • ${escapeHtml(q.topic)}
              </div>
              <span class="tag ${isSolved ? "verified" : "Legendary"}" data-qstatus="${q.id}">
                ${isSolved ? "✓ SOLVED" : "+100 XP"}
              </span>
            </div>
            <div style="font-size:21px; color:var(--text-main);">${escapeHtml(q.question)}</div>
            <div class="quiz-options">
              ${q.options
                .map(
                  (opt, idx) => `
                <button class="quiz-opt-btn" data-qopt="${q.id}" data-idx="${idx}" ${isSolved ? "disabled" : ""}>
                  ${String.fromCharCode(65 + idx)}. ${escapeHtml(opt)}
                </button>
              `
                )
                .join("")}
            </div>
            <div class="quiz-feedback ${isSolved ? "" : "hidden"}" data-qfb="${q.id}">
              ${isSolved ? "✓ Challenge already completed for this session!" : ""}
            </div>
          </div>
        `;
      })
      .join("");

    wrap.querySelectorAll("[data-qopt]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const qid = Number(btn.dataset.qopt);
        const selectedIndex = Number(btn.dataset.idx);
        const card = wrap.querySelector(`[data-qid="${qid}"]`);
        const fbEl = wrap.querySelector(`[data-qfb="${qid}"]`);
        const statusTag = wrap.querySelector(`[data-qstatus="${qid}"]`);

        btn.disabled = true;
        try {
          const res = await fetch("/api/quiz/answer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              session_id: sessionId,
              question_id: qid,
              selected_index: selectedIndex,
            }),
          });
          if (!res.ok) throw new Error("Quiz submission failed");
          const result = await res.json();

          fbEl.classList.remove("hidden");
          if (result.correct) {
            btn.classList.add("correct");
            card.classList.add("solved");
            solvedSet.add(qid);
            card.querySelectorAll("[data-qopt]").forEach((b) => (b.disabled = true));
            statusTag.className = "tag verified";
            statusTag.textContent = result.xp_awarded > 0 ? `+${result.xp_awarded} XP!` : "✓ SOLVED";
            fbEl.textContent = `✓ Correct! ${result.explanation}`;
            if (window.retroAudio) {
              if (result.xp_awarded > 0) window.retroAudio.playDiscovery();
              else window.retroAudio.playSuccess();
            }
          } else {
            btn.classList.add("wrong");
            fbEl.textContent = `✕ Not quite! ${result.explanation || "Try another option."}`;
          }

          if (Array.isArray(result.quiz_solved_ids)) {
            result.quiz_solved_ids.forEach((id) => solvedSet.add(id));
          }
          updateHeader();
          if (typeof onProgressSync === "function") {
            onProgressSync({
              xp: result.total_xp,
              quiz_solved_ids: result.quiz_solved_ids,
            });
          }
        } catch (err) {
          btn.disabled = false;
          fbEl.classList.remove("hidden");
          fbEl.textContent = `Error checking answer: ${err.message}`;
        }
      });
    });
  }

  function mountProjectSimulator(slug, container) {
    if (slug === "aiot-vertical-farming") mountAgriNeXSim(container);
    else if (slug === "arduino-radar-detection") mountRadarSim(container);
    else if (slug === "indoor-air-quality-monitoring") mountAirQualitySim(container);
    else if (slug === "freelance-cafe-website") mountCafeSim(container);
  }

  window.rpgMinigames = {
    cleanup,
    mountProjectSimulator,
    mountByteXlQuiz,
  };
})();
