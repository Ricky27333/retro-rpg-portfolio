/**
 * Konduri Sumiyonu — Retro 2D Pixel RPG Portfolio Engine
 * Connects to Python FastAPI + SQLite backend (/api/portfolio, /api/messages, /api/progress, /api/quiz).
 */
(function () {
  const TILE = 32;
  const MAP_COLS = 38;
  const MAP_ROWS = 24;
  const WORLD_W = MAP_COLS * TILE;
  const WORLD_H = MAP_ROWS * TILE;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI elements (preserving all existing IDs)
  const xpFillEl = document.getElementById("xpFill");
  const xpTextEl = document.getElementById("xpText");
  const zoneBannerText = document.getElementById("zoneBannerText");
  const nextObjectiveHint = document.getElementById("nextObjectiveHint");
  const dialogueBox = document.getElementById("dialogueBox");
  const dialogueSpeaker = document.getElementById("dialogueSpeaker");
  const dialogueText = document.getElementById("dialogueText");
  const dialogueInspectBtn = document.getElementById("dialogueInspectBtn");
  const dialogueHintBtn = document.getElementById("dialogueHintBtn");
  const dialogueMiniAppBtn = document.getElementById("dialogueMiniAppBtn");
  const dialogueCloseBtn = document.getElementById("dialogueCloseBtn");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const backendStatusEl = document.getElementById("backendStatus");

  const welcomeOverlay = document.getElementById("welcomeOverlay");
  const welcomeStartBtn = document.getElementById("welcomeStartBtn");
  const welcomeResumeBtn = document.getElementById("welcomeResumeBtn");
  const btnWelcome = document.getElementById("btnWelcome");

  // Session ID for persistent RPG landmark discovery & quiz XP in SQLite
  let sessionId = localStorage.getItem("sumiyonu_rpg_session");
  if (!sessionId) {
    sessionId = "hero_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("sumiyonu_rpg_session", sessionId);
  }

  let portfolio = null;
  let progress = {
    session_id: sessionId,
    discovered_zones: [],
    quiz_solved_ids: [],
    xp: 0,
    total_zones: 9,
    total_xp_possible: 1650,
  };
  let messagesCache = [];
  let activeModal = null;
  let dismissedDialogueId = null;
  let activeHintZoneId = null;

  // Player state (starts in QIS Town Square)
  const player = {
    x: 18 * TILE,
    y: 12 * TILE,
    w: 28,
    h: 28,
    speed: 175,
    dir: "down",
    walkTimer: 0,
    frame: 0,
    targetX: null,
    targetY: null,
  };

  const keys = {};
  const touchDirs = { up: false, down: false, left: false, right: false };

  // Build tile map: 0=grass, 1=cobble path, 2=water, 3=tree(solid), 4=bridge, 5=plaza stone
  const tiles = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(0));

  function fillRectTile(c1, r1, c2, r2, val) {
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (r >= 0 && r < MAP_ROWS && c >= 0 && c < MAP_COLS) {
          tiles[r][c] = val;
        }
      }
    }
  }

  function buildTileMap() {
    for (let c = 0; c < MAP_COLS; c++) {
      tiles[0][c] = 3;
      tiles[MAP_ROWS - 1][c] = 3;
    }
    for (let r = 0; r < MAP_ROWS; r++) {
      tiles[r][0] = 3;
      tiles[r][MAP_COLS - 1] = 3;
    }

    // Scenic decorative tree clusters
    [[2, 2], [3, 2], [2, 11], [12, 2], [25, 2], [35, 2], [35, 11], [2, 21], [35, 21], [14, 21], [23, 21]].forEach(
      ([c, r]) => {
        tiles[r][c] = 3;
      }
    );

    // Central Town Square stone plaza
    fillRectTile(16, 10, 21, 14, 5);

    // Main horizontal & vertical roads
    fillRectTile(5, 12, 32, 12, 1);
    fillRectTile(5, 11, 32, 11, 1);
    fillRectTile(18, 4, 19, 20, 1);

    // Branch paths to NW (AgriNeX), NE (Air Lab & Radar), SW (Cafe), SE (Pioneer Guild)
    fillRectTile(7, 5, 7, 11, 1);
    fillRectTile(7, 5, 18, 5, 1);
    fillRectTile(30, 5, 30, 18, 1);
    fillRectTile(19, 5, 30, 5, 1);
    fillRectTile(7, 12, 7, 18, 1);

    // Pond on the West side with bridge
    fillRectTile(11, 15, 15, 18, 2);
    fillRectTile(12, 16, 14, 16, 4);
  }

  buildTileMap();

  // Buildings & Colliders (solid structures)
  const buildings = [
    {
      id: "b_agrinex",
      x: 4 * TILE,
      y: 2 * TILE,
      w: 5 * TILE,
      h: 3 * TILE,
      label: "AGRINEX TOWER",
      roof: "#15803d",
      wall: "#1e3a2f",
      accent: "#4ade80",
      type: "agrinex",
    },
    {
      id: "b_champions",
      x: 16 * TILE,
      y: 2 * TILE,
      w: 6 * TILE,
      h: 2.5 * TILE,
      label: "HALL OF CHAMPIONS",
      roof: "#b45309",
      wall: "#3b2714",
      accent: "#f4c542",
      type: "champions",
    },
    {
      id: "b_airlab",
      x: 27 * TILE,
      y: 2 * TILE,
      w: 5 * TILE,
      h: 3 * TILE,
      label: "AIR QUALITY LAB",
      roof: "#0369a1",
      wall: "#1e293b",
      accent: "#38bdf8",
      type: "airlab",
    },
    {
      id: "b_radar",
      x: 31 * TILE,
      y: 13 * TILE,
      w: 4 * TILE,
      h: 3 * TILE,
      label: "ARDUINO RADAR",
      roof: "#047857",
      wall: "#172536",
      accent: "#34d399",
      type: "radar",
    },
    {
      id: "b_cafe",
      x: 4 * TILE,
      y: 17 * TILE,
      w: 5 * TILE,
      h: 3 * TILE,
      label: "FREELANCE CAFE",
      roof: "#be123c",
      wall: "#3f2329",
      accent: "#fda4af",
      type: "cafe",
    },
    {
      id: "b_guild",
      x: 27 * TILE,
      y: 17 * TILE,
      w: 5 * TILE,
      h: 3 * TILE,
      label: "PIONEER & ECE GUILD",
      roof: "#6d28d9",
      wall: "#241d42",
      accent: "#c084fc",
      type: "guild",
    },
  ];

  // Directional Road Signposts in QIS Town Square
  const signposts = [
    { x: 15.2 * TILE, y: 10.1 * TILE, label: "← AgriNeX", color: "#4ade80" },
    { x: 18.0 * TILE, y: 8.8 * TILE, label: "↑ Trophies", color: "#f4c542" },
    { x: 21.8 * TILE, y: 10.1 * TILE, label: "→ Air Lab & Radar", color: "#38bdf8" },
    { x: 18.0 * TILE, y: 14.3 * TILE, label: "↓ Contact", color: "#fda4af" },
  ];

  // Interactive Landmarks / NPCs
  const landmarks = [
    {
      id: "town_square",
      name: "QIS Town Square",
      compass: "CENTER",
      category: "Profile Hub",
      speaker: "Guide Sumiyonu",
      prompt: "Welcome! I'm Konduri Sumiyonu — ECE undergrad (2028) building AIoT, Embedded & Python Full-Stack systems.",
      hint: "Tip: Use the wooden signposts around the plaza or press [M] for the interactive World Map!",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 17.5 * TILE,
      y: 10.5 * TILE,
      npc: "mentor",
      action: () => openModal("resume"),
      miniAppAction: () => openModal("map"),
      spawnX: 18 * TILE,
      spawnY: 12 * TILE,
    },
    {
      id: "bytexl_statue",
      name: "byteXL Leaderboard Statue",
      compass: "PLAZA EAST",
      category: "Quiz +300 XP",
      speaker: "byteXL Obelisk",
      prompt: "Verified Rank #7 in QIS with Score 6440! Inspect verified skills or take the +300 XP Coding Challenge.",
      hint: "Tip: Solve the 3 Python, Embedded C & DBMS challenges here to earn +300 Bonus XP!",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 20.5 * TILE,
      y: 10.5 * TILE,
      npc: null,
      prop: "statue",
      action: () => openModal("inventory", { focusQuiz: false }),
      miniAppAction: () => openModal("inventory", { focusQuiz: true }),
      spawnX: 20 * TILE,
      spawnY: 12 * TILE,
    },
    {
      id: "agrinex_tower",
      name: "AgriNeX Vertical Farm",
      compass: "NW",
      category: "AIoT Project",
      speaker: "AgriNeX AIoT Pole",
      prompt: "AIoT Vertical Farming (Feb–Sep 2026): Multi-soil pole + ML & Image Processing! Live on Vercel.",
      hint: "Tip: Open the Mini-App to toggle all 3 soil pole tiers, Auto-Irrigation & AI Crop Scan!",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 6.5 * TILE,
      y: 5.5 * TILE,
      npc: "farmer",
      action: () => openProjectModal("aiot-vertical-farming", false),
      miniAppAction: () => openProjectModal("aiot-vertical-farming", true),
      spawnX: 7 * TILE,
      spawnY: 6.5 * TILE,
    },
    {
      id: "hall_of_champions",
      name: "Hall of Champions",
      compass: "NORTH",
      category: "4 Awards",
      speaker: "Trophy Keeper",
      prompt: "3× 1st Prizes (UDGHOSH, VESHANA, RISE FUSION 2026) & 3rd Prize at QIS Expo! View trophies.",
      hint: "Tip: Check out all 4 competitive trophies plus Konduri's GitHub, LinkedIn & byteXL links.",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 18.5 * TILE,
      y: 5.0 * TILE,
      npc: "mentor",
      action: () => openModal("trophies"),
      miniAppAction: () => openModal("projects"),
      spawnX: 18.5 * TILE,
      spawnY: 6.2 * TILE,
    },
    {
      id: "iot_lab",
      name: "Indoor Air Quality Lab",
      compass: "NE",
      category: "IoT Project",
      speaker: "Sensor Scientist",
      prompt: "Indoor Air Quality Monitoring: Hardware-interfaced IoT sensors tracking indoor air metrics.",
      hint: "Tip: Launch the Mini-App to test CO₂, Temp & PM2.5 sliders and watch Safe/Moderate/Alert LEDs!",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 29.0 * TILE,
      y: 5.5 * TILE,
      npc: "scientist",
      action: () => openProjectModal("indoor-air-quality-monitoring", false),
      miniAppAction: () => openProjectModal("indoor-air-quality-monitoring", true),
      spawnX: 29.0 * TILE,
      spawnY: 6.8 * TILE,
    },
    {
      id: "radar_station",
      name: "Arduino Radar Station",
      compass: "EAST",
      category: "Embedded Project",
      speaker: "Automation Engineer",
      prompt: "Arduino-Based Radar Detection: Embedded C servo sweep & real-time target detection!",
      hint: "Tip: Open the Mini-App sonar scope — move your mouse or click to track live Angle & Distance!",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 30.0 * TILE,
      y: 14.5 * TILE,
      npc: "scientist",
      action: () => openProjectModal("arduino-radar-detection", false),
      miniAppAction: () => openProjectModal("arduino-radar-detection", true),
      spawnX: 29.0 * TILE,
      spawnY: 14.5 * TILE,
    },
    {
      id: "freelance_cafe",
      name: "Freelance Cafe",
      compass: "SW",
      category: "Web Project",
      speaker: "Cafe Client & Barista",
      prompt: "Freelance Cafe Website: Custom responsive web development project crafted for a cafe client.",
      hint: "Tip: Open the Mini-App to preview Desktop vs Mobile layouts and test the interactive Cafe Menu!",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 6.5 * TILE,
      y: 20.5 * TILE,
      npc: "barista",
      action: () => openProjectModal("freelance-cafe-website", false),
      miniAppAction: () => openProjectModal("freelance-cafe-website", true),
      spawnX: 7.5 * TILE,
      spawnY: 19.5 * TILE,
    },
    {
      id: "pioneer_guild",
      name: "Pioneer Online & ECE Guild",
      compass: "SE",
      category: "Quests & Certs",
      speaker: "Guild Master",
      prompt: "Inspect Quests: Pioneer Online Splicer/Technician, B.Tech @ QIS, Diploma & AICTE/byteXL certs!",
      hint: "Tip: Follow the glowing cyan fiber-optic conduit here! Check Internships, Education & Certifications.",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 29.0 * TILE,
      y: 20.5 * TILE,
      npc: "mentor",
      action: () => openModal("quests"),
      miniAppAction: () => openModal("inventory", { focusQuiz: true }),
      spawnX: 29.0 * TILE,
      spawnY: 19.2 * TILE,
    },
    {
      id: "courier_post",
      name: "Courier Post (Hire / Contact)",
      compass: "SOUTH",
      category: "Contact Guild",
      speaker: "Royal Courier",
      prompt: "Want to hire Konduri or leave a guildbook note? Send a quest straight to the Python + SQLite backend!",
      hint: "Tip: Direct Email: 25495a0420@qiscet.edu.in • Phone: 8008370274 • Messages persist in SQLite!",
      inspectLabel: "Inspect Details [E]",
      miniAppLabel: "Open Mini-App",
      x: 18.5 * TILE,
      y: 19.0 * TILE,
      npc: "courier",
      action: () => openModal("contact"),
      miniAppAction: () => openModal("resume"),
      spawnX: 18.5 * TILE,
      spawnY: 17.5 * TILE,
    },
  ];

  const TOUR_ORDER = [
    { id: "agrinex_tower", hint: "Next: Visit AgriNeX Tower (NW)" },
    { id: "hall_of_champions", hint: "Next: Hall of Champions (North)" },
    { id: "iot_lab", hint: "Next: Air Quality Lab (NE)" },
    { id: "radar_station", hint: "Next: Arduino Radar (East)" },
    { id: "freelance_cafe", hint: "Next: Freelance Cafe (SW)" },
    { id: "pioneer_guild", hint: "Next: Pioneer & ECE Guild (SE)" },
    { id: "bytexl_statue", hint: "Next: byteXL Statue & Quiz (Plaza)" },
    { id: "courier_post", hint: "Next: Courier Post / Contact (South)" },
    { id: "town_square", hint: "Next: QIS Town Square (Center)" },
  ];

  let nearestLandmark = null;

  function isSolidAt(px, py, pw, ph) {
    const corners = [
      [px + 4, py + 8],
      [px + pw - 4, py + 8],
      [px + 4, py + ph - 2],
      [px + pw - 4, py + ph - 2],
    ];

    for (const [cx, cy] of corners) {
      const col = Math.floor(cx / TILE);
      const row = Math.floor(cy / TILE);
      if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return true;
      const t = tiles[row][col];
      if (t === 2 || t === 3) return true;
    }

    for (const b of buildings) {
      if (px + pw - 4 > b.x && px + 4 < b.x + b.w && py + ph - 2 > b.y && py + 8 < b.y + b.h) {
        return true;
      }
    }
    return false;
  }

  async function discoverZone(zoneId) {
    if (progress.discovered_zones.includes(zoneId)) return;
    progress.discovered_zones.push(zoneId);
    progress.xp = (progress.xp || 0) + 150;
    updateProgressUI();
    window.retroAudio.playDiscovery();

    try {
      const res = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, zone_id: zoneId }),
      });
      if (res.ok) {
        const serverProg = await res.json();
        progress = { ...progress, ...serverProg };
        updateProgressUI();
      }
    } catch (_err) {
      // Keep local state if offline
    }
  }

  function updateObjectiveHint() {
    if (!nextObjectiveHint) return;
    const discovered = progress.discovered_zones || [];
    const nextStep = TOUR_ORDER.find((step) => !discovered.includes(step.id));
    if (nextStep) {
      nextObjectiveHint.textContent = nextStep.hint;
      return;
    }
    const solvedCount = Array.isArray(progress.quiz_solved_ids) ? progress.quiz_solved_ids.length : 0;
    if (solvedCount < 3) {
      nextObjectiveHint.textContent = "All 9 Zones Found! Beat byteXL Quiz (+300 XP)";
    } else {
      nextObjectiveHint.textContent = "100% Mastered! Send a Quest [C]";
    }
  }

  function updateProgressUI() {
    const totalZones = progress.total_zones || 9;
    const maxXp = progress.total_xp_possible || 1650;
    const pct = Math.min(100, Math.round(((progress.xp || 0) / maxXp) * 100));
    xpFillEl.style.width = `${pct}%`;
    xpTextEl.textContent = `${progress.xp || 0} / ${maxXp} (${progress.discovered_zones.length}/${totalZones})`;

    document.querySelectorAll(".ft-chip").forEach((chip) => {
      const z = chip.dataset.zone;
      chip.classList.toggle("discovered", progress.discovered_zones.includes(z));
    });

    updateObjectiveHint();
  }

  function fastTravel(zoneId, autoOpen = false) {
    const lm = landmarks.find((l) => l.id === zoneId);
    if (!lm) return;
    player.x = lm.spawnX;
    player.y = lm.spawnY;
    player.targetX = null;
    player.targetY = null;
    dismissedDialogueId = null;
    activeHintZoneId = null;
    window.retroAudio.playOpen();
    discoverZone(lm.id);
    if (autoOpen) lm.action();
  }

  function update(dt) {
    if (activeModal || !welcomeOverlay.classList.contains("hidden")) return;

    let vx = 0;
    let vy = 0;
    if (keys["ArrowUp"] || keys["KeyW"] || touchDirs.up) vy -= 1;
    if (keys["ArrowDown"] || keys["KeyS"] || touchDirs.down) vy += 1;
    if (keys["ArrowLeft"] || keys["KeyA"] || touchDirs.left) vx -= 1;
    if (keys["ArrowRight"] || keys["KeyD"] || touchDirs.right) vx += 1;

    if (vx !== 0 || vy !== 0) {
      player.targetX = null;
      player.targetY = null;
    } else if (player.targetX !== null && player.targetY !== null) {
      const dx = player.targetX - player.x;
      const dy = player.targetY - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) {
        player.targetX = null;
        player.targetY = null;
      } else {
        vx = dx / dist;
        vy = dy / dist;
      }
    }

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy) || 1;
      vx /= len;
      vy /= len;

      if (Math.abs(vx) > Math.abs(vy)) {
        player.dir = vx < 0 ? "left" : "right";
      } else {
        player.dir = vy < 0 ? "up" : "down";
      }

      const nextX = player.x + vx * player.speed * dt;
      if (!isSolidAt(nextX, player.y, player.w, player.h)) {
        player.x = nextX;
      }
      const nextY = player.y + vy * player.speed * dt;
      if (!isSolidAt(player.x, nextY, player.w, player.h)) {
        player.y = nextY;
      }

      player.walkTimer += dt;
      if (player.walkTimer > 0.14) {
        player.frame = (player.frame + 1) % 4;
        player.walkTimer = 0;
        window.retroAudio.playStep();
      }
    } else {
      player.frame = 0;
    }

    // Find nearest interactable landmark
    let found = null;
    let bestDist = 80;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;

    for (const lm of landmarks) {
      const d = Math.hypot(px - (lm.x + 16), py - (lm.y + 16));
      if (d < bestDist) {
        bestDist = d;
        found = lm;
      }
    }

    if (found && (!nearestLandmark || nearestLandmark.id !== found.id)) {
      dismissedDialogueId = null;
      activeHintZoneId = null;
      discoverZone(found.id);
    }
    nearestLandmark = found;

    if (nearestLandmark) {
      zoneBannerText.textContent = nearestLandmark.name;
      if (dismissedDialogueId !== nearestLandmark.id) {
        dialogueSpeaker.textContent = `${nearestLandmark.name} — ${nearestLandmark.speaker}`;
        dialogueText.textContent =
          activeHintZoneId === nearestLandmark.id ? nearestLandmark.hint : nearestLandmark.prompt;
        dialogueInspectBtn.textContent = nearestLandmark.inspectLabel || "Inspect Details [E]";
        dialogueMiniAppBtn.textContent = nearestLandmark.miniAppLabel || "Open Mini-App";
        dialogueBox.classList.remove("hidden");
      }
    } else {
      zoneBannerText.textContent = "Overworld Plains";
      dialogueBox.classList.add("hidden");
    }
  }

  function render(nowSec) {
    const camX = Math.max(0, Math.min(WORLD_W - canvas.width, player.x + 16 - canvas.width / 2));
    const camY = Math.max(0, Math.min(WORLD_H - canvas.height, player.y + 16 - canvas.height / 2));

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(-Math.floor(camX), -Math.floor(camY));

    // Draw Tiles
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const x = c * TILE;
        const y = r * TILE;
        const t = tiles[r][c];

        if (t === 0 || t === 3) {
          ctx.fillStyle = (c + r) % 2 === 0 ? "#245435" : "#285c3a";
          ctx.fillRect(x, y, TILE, TILE);
          if ((c * 7 + r * 13) % 11 === 0) {
            ctx.fillStyle = "#4ade80";
            ctx.fillRect(x + 10, y + 12, 3, 3);
            ctx.fillStyle = "#fde047";
            ctx.fillRect(x + 20, y + 20, 3, 3);
          }
          if (t === 3) {
            ctx.fillStyle = "#5c3a1b";
            ctx.fillRect(x + 12, y + 20, 8, 10);
            ctx.fillStyle = "#14532d";
            ctx.fillRect(x + 4, y + 6, 24, 16);
            ctx.fillStyle = "#166534";
            ctx.fillRect(x + 7, y + 2, 18, 12);
            ctx.fillStyle = "#22c55e";
            ctx.fillRect(x + 10, y + 4, 10, 5);
          }
        } else if (t === 1) {
          ctx.fillStyle = "#474f63";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = "#5b647d";
          ctx.fillRect(x + 3, y + 4, 11, 9);
          ctx.fillRect(x + 17, y + 16, 11, 10);
        } else if (t === 2) {
          ctx.fillStyle = "#0e4d7a";
          ctx.fillRect(x, y, TILE, TILE);
          const wave = Math.sin(nowSec * 3 + c + r) > 0 ? 4 : 0;
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(x + 6 + wave, y + 10, 10, 2);
          ctx.fillRect(x + 12 - wave, y + 22, 8, 2);
        } else if (t === 4) {
          ctx.fillStyle = "#0e4d7a";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = "#8b5a2b";
          ctx.fillRect(x, y + 4, TILE, TILE - 8);
          ctx.fillStyle = "#5c3a1b";
          ctx.fillRect(x, y + 4, TILE, 3);
          ctx.fillRect(x, y + TILE - 7, TILE, 3);
        } else if (t === 5) {
          ctx.fillStyle = "#343e59";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = "#48567a";
          ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
        }
      }
    }

    // Glowing fiber-optic conduit leading to Pioneer Guild with animated data pulses
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.48 + 0.32 * Math.sin(nowSec * 4)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(19 * TILE, 18 * TILE);
    ctx.lineTo(29 * TILE, 18 * TILE);
    ctx.lineTo(29 * TILE, 20 * TILE);
    ctx.stroke();

    // Animated fiber light packets
    const pulseT = (nowSec * 0.65) % 1;
    const packetX = 19 * TILE + pulseT * (10 * TILE);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(packetX - 3, 18 * TILE - 3, 6, 6);

    // Draw Buildings + Iconic Props
    for (const b of buildings) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(b.x + 6, b.y + 8, b.w, b.h);

      // Wall
      ctx.fillStyle = b.wall;
      ctx.fillRect(b.x, b.y + 24, b.w, b.h - 24);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y + 24, b.w, b.h - 24);

      // Roof
      ctx.fillStyle = b.roof;
      ctx.fillRect(b.x - 4, b.y, b.w + 8, 28);
      ctx.fillStyle = b.accent;
      ctx.fillRect(b.x - 4, b.y + 24, b.w + 8, 4);

      // Door & Windows
      ctx.fillStyle = "#78350f";
      ctx.fillRect(b.x + b.w / 2 - 12, b.y + b.h - 28, 24, 28);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(b.x + 16, b.y + 40, 18, 16);
      ctx.fillRect(b.x + b.w - 34, b.y + 40, 18, 16);

      // Iconic building-specific pixel props
      if (b.type === "agrinex") {
        // Glowing vertical farm pole with crop tiers & mist dots
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(b.x + b.w + 14, b.y + 4, 8, b.h - 4);
        for (let i = 0; i < 4; i++) {
          const glow = Math.sin(nowSec * 3.5 + i) > 0;
          ctx.fillStyle = glow ? "#4ade80" : "#16a34a";
          ctx.fillRect(b.x + b.w + 4, b.y + 12 + i * 18, 28, 9);
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(b.x + b.w + 2, b.y + 15 + i * 18, 3, 3);
        }
      } else if (b.type === "radar") {
        // Sweeping radar dish & scan cone
        const cx = b.x + b.w / 2;
        const cy = b.y - 16;
        ctx.fillStyle = "rgba(52, 211, 153, 0.16)";
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.stroke();
        const angle = nowSec * 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle) * 19, cy + Math.sin(angle) * 19);
        ctx.stroke();
        ctx.fillStyle = "#fb7185";
        ctx.fillRect(cx + 8, cy - 9, 4, 4);
      } else if (b.type === "champions") {
        // Crown + twin golden trophy pedestals flanking entrance
        ctx.fillStyle = "#fde047";
        ctx.fillRect(b.x + b.w / 2 - 14, b.y + 6, 28, 10);
        window.pixelSprites.drawTrophyPedestal(ctx, b.x - 32, b.y + b.h - 26, nowSec);
        window.pixelSprites.drawTrophyPedestal(ctx, b.x + b.w + 4, b.y + b.h - 26, nowSec + 1);
      } else if (b.type === "cafe") {
        // Striped cafe awning + pixel coffee mug sign with rising steam
        for (let sx = 0; sx < b.w + 8; sx += 16) {
          ctx.fillStyle = (sx / 16) % 2 === 0 ? "#fb7185" : "#fff1f2";
          ctx.fillRect(b.x - 4 + sx, b.y + 24, 16, 7);
        }
        window.pixelSprites.drawCoffeeSign(ctx, b.x + b.w + 6, b.y + 28, nowSec);
      } else if (b.type === "airlab") {
        // Blinking air quality sensor mast
        window.pixelSprites.drawAirSensor(ctx, b.x - 30, b.y + b.h - 28, nowSec);
      } else if (b.type === "guild") {
        // Fiber splice terminal beacon beside Guild
        ctx.fillStyle = "#1e1b4b";
        ctx.fillRect(b.x - 24, b.y + 34, 18, 28);
        ctx.strokeStyle = "#c084fc";
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x - 24, b.y + 34, 18, 28);
        ctx.fillStyle = Math.sin(nowSec * 6) > 0 ? "#38bdf8" : "#c084fc";
        ctx.fillRect(b.x - 18, b.y + 40, 6, 6);
      }

      // Building Sign Plate
      ctx.fillStyle = "rgba(11, 15, 28, 0.92)";
      ctx.fillRect(b.x, b.y - 18, b.w, 16);
      ctx.fillStyle = b.accent;
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.textAlign = "center";
      ctx.fillText(b.label, b.x + b.w / 2, b.y - 6);
    }

    // Draw Directional Road Signposts in QIS Town Square
    for (const sp of signposts) {
      window.pixelSprites.drawSignpost(ctx, sp.x, sp.y, sp.label, sp.color);
    }

    // Draw Courier Post Mail Postbox beside Courier NPC
    window.pixelSprites.drawPostbox(ctx, 19.6 * TILE, 19.0 * TILE, nowSec);

    // Draw Landmarks & NPCs
    for (const lm of landmarks) {
      const bob = Math.sin(nowSec * 4 + lm.x) > 0 ? -1 : 0;
      if (lm.npc) {
        window.pixelSprites.drawNpc(ctx, lm.x, lm.y, lm.npc, bob);
      } else if (lm.prop === "statue") {
        window.pixelSprites.drawByteXlStatue(ctx, lm.x, lm.y, nowSec);
      }

      const isDiscovered = progress.discovered_zones.includes(lm.id);
      const isNear = nearestLandmark && nearestLandmark.id === lm.id;
      ctx.fillStyle = isNear ? "#4ade80" : isDiscovered ? "#38bdf8" : "#f4c542";
      ctx.font = 'bold 12px "Press Start 2P", monospace';
      ctx.textAlign = "center";
      ctx.fillText(isNear ? "[E]" : isDiscovered ? "★" : "!", lm.x + 16, lm.y - 6 + bob);
    }

    // Draw Hero (Player)
    window.pixelSprites.drawHero(ctx, player.x, player.y, player.dir, player.frame);

    // Click target indicator
    if (player.targetX !== null && player.targetY !== null) {
      ctx.strokeStyle = "#f4c542";
      ctx.lineWidth = 2;
      ctx.strokeRect(player.targetX + 6, player.targetY + 6, 20, 20);
    }

    ctx.restore();

    // Draw Minimap (top-right inside canvas)
    const mmW = 148;
    const mmH = 94;
    const mmX = canvas.width - mmW - 10;
    const mmY = 10;
    ctx.fillStyle = "rgba(11, 15, 28, 0.88)";
    ctx.fillRect(mmX, mmY, mmW, mmH);
    ctx.strokeStyle = "#f4c542";
    ctx.lineWidth = 2;
    ctx.strokeRect(mmX, mmY, mmW, mmH);

    const sx = mmW / WORLD_W;
    const sy = mmH / WORLD_H;

    for (const b of buildings) {
      ctx.fillStyle = b.accent;
      ctx.fillRect(mmX + b.x * sx, mmY + b.y * sy, Math.max(4, b.w * sx), Math.max(4, b.h * sy));
    }
    for (const lm of landmarks) {
      ctx.fillStyle = progress.discovered_zones.includes(lm.id) ? "#4ade80" : "#f4c542";
      ctx.fillRect(mmX + lm.x * sx - 2, mmY + lm.y * sy - 2, 5, 5);
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(mmX + player.x * sx - 2, mmY + player.y * sy - 2, 5, 5);
  }

  // Modal Rendering
  function openModal(type, extra = null) {
    if (!portfolio && type !== "map") return;
    if (window.rpgMinigames) window.rpgMinigames.cleanup();
    activeModal = type;
    window.retroAudio.playOpen();
    modalBackdrop.classList.remove("hidden");

    if (type === "inventory") renderInventoryModal("All", Boolean(extra?.focusQuiz));
    else if (type === "quests") renderQuestsModal("All");
    else if (type === "projects") renderProjectsModal();
    else if (type === "project_detail") renderSingleProjectModal(extra.proj || extra, Boolean(extra?.focusSim));
    else if (type === "trophies") renderTrophiesModal();
    else if (type === "contact") renderContactModal();
    else if (type === "resume") renderResumeModal();
    else if (type === "map") renderWorldMapModal();
  }

  function closeModal() {
    if (window.rpgMinigames) window.rpgMinigames.cleanup();
    activeModal = null;
    modalBackdrop.classList.add("hidden");
  }

  function openProjectModal(slug, focusSim = false) {
    if (!portfolio) return;
    const proj = portfolio.projects.find((p) => p.slug === slug);
    if (proj) openModal("project_detail", { proj, focusSim });
  }

  // Interactive World Map Modal
  function renderWorldMapModal() {
    modalTitle.textContent = "INTERACTIVE WORLD MAP — ONE-CLICK TELEPORT";
    const totalZones = progress.total_zones || 9;
    const maxXp = progress.total_xp_possible || 1650;
    const discovered = progress.discovered_zones || [];

    // Spatial order matching the 3x3 compass layout:
    // NW, N, NE / PLAZA (Town Square), byteXL Statue, Radar (E) / SW, S, SE
    const orderedIds = [
      "agrinex_tower",
      "hall_of_champions",
      "iot_lab",
      "town_square",
      "bytexl_statue",
      "radar_station",
      "freelance_cafe",
      "courier_post",
      "pioneer_guild",
    ];

    const orderedLandmarks = orderedIds
      .map((id) => landmarks.find((l) => l.id === id))
      .filter(Boolean);

    modalBody.innerHTML = `
      <div class="world-map-summary">
        <div>
          <div class="card-title">DISCOVERY PROGRESS: ${discovered.length} / ${totalZones} LANDMARKS</div>
          <div class="card-sub">XP: ${progress.xp || 0} / ${maxXp} • Click any zone card or button to teleport immediately!</div>
        </div>
        <div class="tag-row">
          <span class="tag verified">★ Discovered</span>
          <span class="tag Legendary">? Undiscovered (+150 XP)</span>
        </div>
      </div>

      <div class="map-spatial-grid">
        ${orderedLandmarks
          .map((lm) => {
            const isFound = discovered.includes(lm.id);
            const isCurrent = nearestLandmark && nearestLandmark.id === lm.id;
            return `
              <div class="map-node ${isFound ? "discovered" : ""} ${isCurrent ? "current" : ""}">
                <div>
                  <div class="map-node-head">
                    <span class="map-dir">${lm.compass}</span>
                    <span class="map-badge ${isFound ? "found" : "unfound"}">
                      ${isFound ? "★ DISCOVERED" : "? +150 XP"}
                    </span>
                  </div>
                  <div class="map-node-title" style="margin-top:6px;">${lm.name}</div>
                  <div class="map-node-desc">${lm.category}${isCurrent ? " • YOU ARE HERE" : ""}</div>
                </div>
                <div class="map-node-actions">
                  <button class="pixel-btn small accent" data-map-tp="${lm.id}">Teleport</button>
                  <button class="pixel-btn small cyan" data-map-open="${lm.id}">Go &amp; Open</button>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;

    modalBody.querySelectorAll("[data-map-tp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const zId = btn.dataset.mapTp;
        closeModal();
        fastTravel(zId, false);
      });
    });

    modalBody.querySelectorAll("[data-map-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const zId = btn.dataset.mapOpen;
        closeModal();
        fastTravel(zId, true);
      });
    });
  }

  function renderInventoryModal(filterCategory, focusQuiz = false) {
    modalTitle.textContent = "SKILL INVENTORY & byteXL CODING CHALLENGE";
    const categories = ["All", ...new Set(portfolio.skills.map((s) => s.category))];
    const filtered =
      filterCategory === "All"
        ? portfolio.skills
        : portfolio.skills.filter((s) => s.category === filterCategory);

    modalBody.innerHTML = `
      <div class="rpg-card gold">
        <div class="card-top">
          <div>
            <div class="card-title">byteXL Verified Rank: ${portfolio.profile.bytexl_rank}</div>
            <div class="card-sub">Score: ${portfolio.profile.bytexl_score} • Verified in Python, Aptitude, DBMS, C, C++</div>
          </div>
          <a class="link-btn secondary" href="${portfolio.profile.bytexl_url}" target="_blank" rel="noopener">byteXL Profile ↗</a>
        </div>
      </div>

      <div id="byteXlQuizMount"></div>

      <div class="tab-row">
        ${categories
          .map(
            (cat) =>
              `<button class="tab-btn ${cat === filterCategory ? "active" : ""}" data-skill-cat="${cat}">${cat}</button>`
          )
          .join("")}
      </div>
      <div class="grid-2">
        ${filtered
          .map(
            (s) => `
          <div class="rpg-card">
            <div class="card-top">
              <div class="card-title">${s.name}</div>
              <span class="tag ${s.rarity}">${s.rarity}</span>
            </div>
            <div class="tag-row">
              <span class="tag">${s.category}</span>
              ${s.verified_on ? `<span class="tag verified">✓ ${s.verified_on}</span>` : ""}
            </div>
            <p>${s.description}</p>
            <div class="level-bar"><div class="level-fill" style="width:${s.level}%"></div></div>
          </div>
        `
          )
          .join("")}
      </div>
    `;

    const quizMount = document.getElementById("byteXlQuizMount");
    if (window.rpgMinigames && quizMount) {
      window.rpgMinigames.mountByteXlQuiz(quizMount, {
        sessionId,
        progress,
        onProgressSync(syncData) {
          if (typeof syncData.xp === "number") progress.xp = syncData.xp;
          if (Array.isArray(syncData.quiz_solved_ids)) progress.quiz_solved_ids = syncData.quiz_solved_ids;
          updateProgressUI();
        },
      });
      if (focusQuiz) {
        quizMount.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    modalBody.querySelectorAll("[data-skill-cat]").forEach((btn) => {
      btn.addEventListener("click", () => renderInventoryModal(btn.dataset.skillCat, false));
    });
  }

  function renderQuestsModal(filterType) {
    modalTitle.textContent = "QUEST LOG — EXPERIENCE, EDUCATION & CERTIFICATIONS";
    const types = ["All", "Experience", "Education", "Certification"];
    const filtered =
      filterType === "All"
        ? portfolio.quests
        : portfolio.quests.filter((q) => q.quest_type === filterType);

    modalBody.innerHTML = `
      <div class="tab-row">
        ${types
          .map(
            (t) =>
              `<button class="tab-btn ${t === filterType ? "active" : ""}" data-quest-type="${t}">${t}</button>`
          )
          .join("")}
      </div>
      ${filtered
        .map(
          (q) => `
        <div class="rpg-card ${q.quest_type === "Experience" ? "gold" : ""}">
          <div class="card-top">
            <div>
              <div class="card-title">${q.title}</div>
              <div class="card-sub">${q.organization} • ${q.period} • ${q.location}</div>
            </div>
            <span class="tag ${q.quest_type === "Experience" ? "Legendary" : "Rare"}">${q.quest_type}</span>
          </div>
          <p>${q.description}</p>
          <div class="tag-row">
            ${q.rewards.map((r) => `<span class="tag verified">${r}</span>`).join("")}
          </div>
        </div>
      `
        )
        .join("")}
    `;

    modalBody.querySelectorAll("[data-quest-type]").forEach((btn) => {
      btn.addEventListener("click", () => renderQuestsModal(btn.dataset.questType));
    });
  }

  function renderProjectsModal() {
    if (window.rpgMinigames) window.rpgMinigames.cleanup();
    modalTitle.textContent = "WORLD PROJECTS & INTERACTIVE SIMULATORS";
    modalBody.innerHTML = `
      <div class="grid-2">
        ${portfolio.projects
          .map(
            (p) => `
          <div class="rpg-card gold">
            <div class="card-top">
              <div class="card-title">${p.title}</div>
              <span class="tag Rare">${p.category}</span>
            </div>
            <div class="card-sub">${p.period}</div>
            <p>${p.summary}</p>
            <div class="tag-row">
              ${p.tech_stack.map((t) => `<span class="tag">${t}</span>`).join("")}
            </div>
            <div class="tag-row">
              <button class="pixel-btn small" data-teleport="${p.zone_id}">Walk Here</button>
              <button class="pixel-btn small accent" data-open-proj="${p.slug}">Inspect &amp; Simulate</button>
              ${
                p.live_url
                  ? `<a class="link-btn" href="${p.live_url}" target="_blank" rel="noopener">Live App ↗</a>`
                  : ""
              }
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;

    modalBody.querySelectorAll("[data-teleport]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModal();
        fastTravel(btn.dataset.teleport, false);
      });
    });

    modalBody.querySelectorAll("[data-open-proj]").forEach((btn) => {
      btn.addEventListener("click", () => openProjectModal(btn.dataset.openProj, false));
    });
  }

  function renderSingleProjectModal(proj, focusSim = false) {
    modalTitle.textContent = `PROJECT INSPECTOR — ${proj.title.toUpperCase()}`;
    modalBody.innerHTML = `
      <div class="rpg-card gold">
        <div class="card-top">
          <div>
            <div class="card-title">${proj.title}</div>
            <div class="card-sub">${proj.category} • ${proj.period}</div>
          </div>
          ${
            proj.live_url
              ? `<a class="link-btn" href="${proj.live_url}" target="_blank" rel="noopener">Open Live Deployment ↗</a>`
              : ""
          }
        </div>
        <p>${proj.summary}</p>
        <div class="tag-row">
          ${proj.tech_stack.map((t) => `<span class="tag Epic">${t}</span>`).join("")}
        </div>
        <ul class="bullet-list">
          ${proj.highlights.map((h) => `<li>${h}</li>`).join("")}
        </ul>
      </div>

      <div id="projectSimulatorMount"></div>

      <div class="tag-row">
        <button class="pixel-btn small" id="backToAllProjects">← All Projects</button>
      </div>
    `;

    const simMount = document.getElementById("projectSimulatorMount");
    if (window.rpgMinigames && simMount) {
      window.rpgMinigames.mountProjectSimulator(proj.slug, simMount);
      if (focusSim) {
        simMount.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    document.getElementById("backToAllProjects").addEventListener("click", renderProjectsModal);
  }

  function renderTrophiesModal() {
    modalTitle.textContent = "HALL OF CHAMPIONS — AWARDS & PROFILES";
    modalBody.innerHTML = `
      <div class="grid-2">
        ${portfolio.achievements
          .map(
            (a) => `
          <div class="rpg-card gold">
            <div class="card-top">
              <div class="card-title">🏆 ${a.title}</div>
              <span class="tag ${a.rank_label.includes("1ST") ? "Legendary" : "Rare"}">${a.rank_label}</span>
            </div>
            <p>${a.event_name}</p>
          </div>
        `
          )
          .join("")}
      </div>
      <div class="rpg-card">
        <div class="card-title">GUILD LINKS & COMPETITIVE PROFILES</div>
        <div class="tag-row">
          <a class="link-btn" href="${portfolio.profile.github_url}" target="_blank" rel="noopener">GitHub (Ricky27333) ↗</a>
          <a class="link-btn secondary" href="${portfolio.profile.linkedin_url}" target="_blank" rel="noopener">LinkedIn ↗</a>
          <a class="link-btn secondary" href="${portfolio.profile.bytexl_url}" target="_blank" rel="noopener">byteXL (${portfolio.profile.bytexl_score} pts) ↗</a>
        </div>
      </div>
    `;
  }

  async function renderContactModal() {
    modalTitle.textContent = "COURIER GUILD — SEND A QUEST / HIRE KONDURI";
    modalBody.innerHTML = `
      <div class="rpg-card gold">
        <div class="card-title">DIRECT CONTACT CHANNELS</div>
        <p>Email: <strong>${portfolio.profile.email}</strong> • Phone: <strong>${portfolio.profile.phone}</strong></p>
        <div class="tag-row">
          <a class="link-btn" href="mailto:${portfolio.profile.email}">Email Konduri ↗</a>
          <a class="link-btn secondary" href="${portfolio.profile.linkedin_url}" target="_blank" rel="noopener">LinkedIn ↗</a>
          <a class="link-btn secondary" href="${portfolio.profile.github_url}" target="_blank" rel="noopener">GitHub ↗</a>
        </div>
      </div>

      <form class="rpg-card quest-form" id="questContactForm">
        <div class="card-title">DISPATCH A MESSAGE (SAVED TO PYTHON + SQLITE BACKEND)</div>
        <div class="form-row">
          <div class="field">
            <label for="senderName">YOUR NAME</label>
            <input id="senderName" name="sender_name" required minlength="2" placeholder="Recruiter / Teammate" />
          </div>
          <div class="field">
            <label for="senderEmail">YOUR EMAIL</label>
            <input id="senderEmail" name="sender_email" type="email" required placeholder="you@company.com" />
          </div>
        </div>
        <div class="form-row">
          <div class="field">
            <label for="questType">QUEST TYPE</label>
            <select id="questType" name="quest_type">
              <option value="Internship / Hiring">Internship / Hiring</option>
              <option value="Freelance Project">Freelance Project</option>
              <option value="AIoT / Hackathon Collab">AIoT / Hackathon Collab</option>
              <option value="Guildbook Greeting">Guildbook Greeting</option>
            </select>
          </div>
          <div class="field">
            <label for="questSubject">SUBJECT</label>
            <input id="questSubject" name="subject" required minlength="2" placeholder="Python Full-Stack / AIoT Role" />
          </div>
        </div>
        <div class="field">
          <label for="questBody">MESSAGE</label>
          <textarea id="questBody" name="body" rows="3" required minlength="5" placeholder="Write your message or quest details..."></textarea>
        </div>
        <div class="tag-row" style="align-items:center; justify-content:space-between;">
          <button class="pixel-btn accent" type="submit">Send Quest ✉</button>
          <span class="form-status" id="contactStatus"></span>
        </div>
      </form>

      <div class="rpg-card">
        <div class="card-title">RECENT GUILDBOOK MESSAGES</div>
        <div id="guildMessagesList">Loading guildbook...</div>
      </div>
    `;

    const form = document.getElementById("questContactForm");
    const statusEl = document.getElementById("contactStatus");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      statusEl.className = "form-status";
      statusEl.textContent = "Sending to SQLite...";

      const payload = {
        sender_name: document.getElementById("senderName").value,
        sender_email: document.getElementById("senderEmail").value,
        quest_type: document.getElementById("questType").value,
        subject: document.getElementById("questSubject").value,
        body: document.getElementById("questBody").value,
      };

      try {
        const res = await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.detail?.[0]?.msg || err.detail || "Failed to send message.");
        }
        window.retroAudio.playSuccess();
        statusEl.className = "form-status ok";
        statusEl.textContent = "Quest dispatched and saved!";
        form.reset();
        await loadAndRenderMessages();
      } catch (err) {
        statusEl.className = "form-status err";
        statusEl.textContent = err.message;
      }
    });

    await loadAndRenderMessages();
  }

  async function loadAndRenderMessages() {
    const container = document.getElementById("guildMessagesList");
    if (!container) return;
    try {
      const res = await fetch("/api/messages");
      if (res.ok) messagesCache = await res.json();
    } catch (_err) {}

    if (!messagesCache.length) {
      container.innerHTML = "<p>No guildbook messages yet. Be the first to send a quest!</p>";
      return;
    }

    container.innerHTML = messagesCache
      .map(
        (m) => `
      <div class="rpg-card" style="margin-bottom:8px;">
        <div class="card-top">
          <div class="card-title">${escapeHtml(m.subject)}</div>
          <span class="tag Rare">${escapeHtml(m.quest_type)}</span>
        </div>
        <div class="card-sub">From ${escapeHtml(m.sender_name)} • ${escapeHtml(m.created_at)}</div>
        <p>${escapeHtml(m.body)}</p>
      </div>
    `
      )
      .join("");
  }

  function renderResumeModal() {
    modalTitle.textContent = "HERO DOSSIER — QUICK RESUME VIEW";
    const p = portfolio.profile;
    modalBody.innerHTML = `
      <div class="rpg-card gold">
        <div class="card-top">
          <div>
            <div class="card-title">${p.name}</div>
            <div class="card-sub">${p.email} • ${p.phone} • byteXL Score: ${p.bytexl_score} (${p.bytexl_rank})</div>
          </div>
          <div class="tag-row">
            <a class="link-btn secondary" href="${p.github_url}" target="_blank" rel="noopener">GitHub</a>
            <a class="link-btn secondary" href="${p.linkedin_url}" target="_blank" rel="noopener">LinkedIn</a>
          </div>
        </div>
        <p>${p.summary}</p>
      </div>

      <div class="rpg-card">
        <div class="card-title">PROJECTS</div>
        ${portfolio.projects
          .map(
            (proj) => `
          <div style="margin-top:6px;">
            <strong>${proj.title}</strong> (${proj.period})
            ${proj.live_url ? `— <a style="color:#4ade80" href="${proj.live_url}" target="_blank" rel="noopener">${proj.live_url}</a>` : ""}
            <p>${proj.summary}</p>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="rpg-card">
        <div class="card-title">EXPERIENCE, EDUCATION & CERTIFICATIONS</div>
        <ul class="bullet-list">
          ${portfolio.quests
            .map(
              (q) =>
                `<li><strong>${q.title}</strong> — ${q.organization} (${q.period}, ${q.location})</li>`
            )
            .join("")}
        </ul>
      </div>

      <div class="rpg-card">
        <div class="card-title">ACHIEVEMENTS</div>
        <ul class="bullet-list">
          ${portfolio.achievements.map((a) => `<li>${a.title} — ${a.event_name}</li>`).join("")}
        </ul>
      </div>
    `;
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  function dismissWelcome(openResumeAfter = false) {
    welcomeOverlay.classList.add("hidden");
    localStorage.setItem("sumiyonu_welcome_seen", "1");
    window.retroAudio.playOpen();
    if (openResumeAfter) {
      openModal("resume");
    }
  }

  function showWelcome() {
    welcomeOverlay.classList.remove("hidden");
  }

  // Event Listeners
  window.addEventListener("keydown", (e) => {
    const activeTag = document.activeElement?.tagName;
    const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT";

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      if (!activeModal && !isTyping) {
        e.preventDefault();
      }
    }

    if (e.code === "Escape") {
      if (activeModal) {
        closeModal();
        return;
      }
      if (!welcomeOverlay.classList.contains("hidden")) {
        dismissWelcome(false);
        return;
      }
    }

    if (!welcomeOverlay.classList.contains("hidden")) {
      if (e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        dismissWelcome(false);
      }
      return;
    }

    if (activeModal || isTyping) return;

    keys[e.code] = true;

    if (e.code === "KeyE" || e.code === "Space" || e.code === "Enter") {
      if (nearestLandmark) nearestLandmark.action();
    } else if (e.code === "KeyM") openModal("map");
    else if (e.code === "KeyI") openModal("inventory");
    else if (e.code === "KeyQ") openModal("quests");
    else if (e.code === "KeyP") openModal("projects");
    else if (e.code === "KeyT") openModal("trophies");
    else if (e.code === "KeyC") openModal("contact");
    else if (e.code === "KeyR") openModal("resume");
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  canvas.addEventListener("click", (e) => {
    if (activeModal || !welcomeOverlay.classList.contains("hidden")) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    const camX = Math.max(0, Math.min(WORLD_W - canvas.width, player.x + 16 - canvas.width / 2));
    const camY = Math.max(0, Math.min(WORLD_H - canvas.height, player.y + 16 - canvas.height / 2));
    const wx = cx + camX;
    const wy = cy + camY;

    for (const lm of landmarks) {
      if (Math.hypot(wx - (lm.x + 16), wy - (lm.y + 16)) < 36) {
        if (nearestLandmark && nearestLandmark.id === lm.id) {
          lm.action();
        } else {
          player.targetX = lm.spawnX;
          player.targetY = lm.spawnY;
        }
        return;
      }
    }

    player.targetX = Math.max(TILE, Math.min(WORLD_W - TILE * 2, wx - 14));
    player.targetY = Math.max(TILE, Math.min(WORLD_H - TILE * 2, wy - 14));
  });

  // HUD & Modal button hooks
  document.querySelectorAll("[data-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!welcomeOverlay.classList.contains("hidden")) {
        welcomeOverlay.classList.add("hidden");
        localStorage.setItem("sumiyonu_welcome_seen", "1");
      }
      openModal(btn.dataset.modal);
    });
  });

  document.querySelectorAll(".ft-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (!welcomeOverlay.classList.contains("hidden")) {
        dismissWelcome(false);
      }
      fastTravel(chip.dataset.zone, false);
    });
  });

  dialogueInspectBtn.addEventListener("click", () => {
    if (nearestLandmark) nearestLandmark.action();
  });

  dialogueHintBtn.addEventListener("click", () => {
    if (!nearestLandmark) return;
    activeHintZoneId =
      activeHintZoneId === nearestLandmark.id ? null : nearestLandmark.id;
    dialogueText.textContent =
      activeHintZoneId === nearestLandmark.id ? nearestLandmark.hint : nearestLandmark.prompt;
    window.retroAudio.playOpen();
  });

  dialogueMiniAppBtn.addEventListener("click", () => {
    if (nearestLandmark && nearestLandmark.miniAppAction) {
      nearestLandmark.miniAppAction();
    }
  });

  dialogueCloseBtn.addEventListener("click", () => {
    if (nearestLandmark) dismissedDialogueId = nearestLandmark.id;
    dialogueBox.classList.add("hidden");
  });

  welcomeStartBtn.addEventListener("click", () => dismissWelcome(false));
  welcomeResumeBtn.addEventListener("click", () => dismissWelcome(true));
  btnWelcome.addEventListener("click", showWelcome);

  modalCloseBtn.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  const btnAudio = document.getElementById("btnAudio");
  btnAudio.addEventListener("click", () => {
    const on = window.retroAudio.toggle();
    btnAudio.textContent = on ? "SFX: ON" : "SFX: OFF";
  });

  const btnCrt = document.getElementById("btnCrt");
  btnCrt.addEventListener("click", () => {
    document.body.classList.toggle("crt-on");
    document.body.classList.toggle("crt-off");
  });

  // Touch D-Pad
  document.querySelectorAll(".dpad-btn").forEach((btn) => {
    const dir = btn.dataset.dir;
    const setDir = (val) => {
      touchDirs[dir] = val;
    };
    btn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      setDir(true);
    });
    btn.addEventListener("touchend", () => setDir(false));
    btn.addEventListener("mousedown", () => setDir(true));
    btn.addEventListener("mouseup", () => setDir(false));
    btn.addEventListener("mouseleave", () => setDir(false));
  });

  document.getElementById("touchInteractBtn").addEventListener("click", () => {
    if (nearestLandmark) nearestLandmark.action();
  });

  // Boot sequence
  async function init() {
    window.pixelSprites.renderHeroAvatar(document.getElementById("heroAvatar"));

    if (!localStorage.getItem("sumiyonu_welcome_seen")) {
      showWelcome();
    }

    try {
      const [portRes, progRes] = await Promise.all([
        fetch("/api/portfolio"),
        fetch(`/api/progress/${encodeURIComponent(sessionId)}`),
      ]);
      if (portRes.ok) {
        portfolio = await portRes.json();
        document.getElementById("hudHeroName").textContent = portfolio.profile.name.toUpperCase();
        document.getElementById("hudHeroTitle").textContent = portfolio.profile.title;
        document.getElementById("hudByteXl").textContent =
          `byteXL ${portfolio.profile.bytexl_rank} • ${portfolio.profile.bytexl_score}`;
        backendStatusEl.textContent = "Python FastAPI + SQLite: Online";
      }
      if (progRes.ok) {
        const serverProg = await progRes.json();
        progress = { ...progress, ...serverProg };
      }
      discoverZone("town_square");
      updateProgressUI();
    } catch (_err) {
      backendStatusEl.textContent = "Backend Offline";
    }

    let lastTime = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      update(dt);
      render(now / 1000);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  init();
})();
