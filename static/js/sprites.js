/**
 * Procedural 16-bit Pixel Art Sprite & Tile Prop Renderer.
 * Draws crisp pixel characters, NPCs, signposts, and iconic landmark props onto Canvas.
 */
(function () {
  const PALETTE = {
    ".": null,
    K: "#111625", // outline
    S: "#f3c39d", // skin
    s: "#d99d73", // skin shadow
    H: "#1f2438", // dark hair
    h: "#374263", // hair highlight
    B: "#2563eb", // hero tunic blue
    b: "#1d4ed8", // tunic shadow
    G: "#22c55e", // green accent / emerald
    g: "#15803d", // dark green
    Y: "#f4c542", // gold trim
    y: "#b45309", // gold shadow
    W: "#f8fafc", // white
    R: "#ef4444", // red
    r: "#991b1b", // dark red
    C: "#38bdf8", // cyan glow
    P: "#a855f7", // purple robe
    p: "#6b21a8", // dark purple
    T: "#8b5a2b", // wood
    t: "#5c3a1b", // dark wood
    M: "#94a3b8", // metal
    m: "#475569", // dark metal
  };

  function drawMatrix(ctx, matrix, x, y, scale = 2, flipX = false) {
    const h = matrix.length;
    const w = matrix[0].length;
    for (let row = 0; row < h; row++) {
      const line = matrix[row];
      for (let col = 0; col < w; col++) {
        const ch = line[flipX ? w - 1 - col : col];
        const color = PALETTE[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(Math.floor(x + col * scale), Math.floor(y + row * scale), scale, scale);
      }
    }
  }

  // 16x16 Hero Sprite (Konduri)
  const HERO_IDLE = [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHHHHHHHHHHK..",
    "..KHhSSSSSShHK..",
    "..KSSSSSSSSSSK..",
    "..KSSKSSSSKSSK..",
    "..KSSSSSSSSSSK..",
    "...KSSsKKsSSK...",
    "..KKBBBBBBBBKK..",
    ".KBBYBBBBBBYBBK.",
    ".KBBYBBBBBBYBBK.",
    ".KSSBBBBBBBBSSK.",
    "..KKBBBBBBBBKK..",
    "...KTTT..TTTK...",
    "...KTTK..KTTK...",
    "...KKK....KKK...",
  ];

  const HERO_STEP = [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHHHHHHHHHHK..",
    "..KHhSSSSSShHK..",
    "..KSSSSSSSSSSK..",
    "..KSSKSSSSKSSK..",
    "..KSSSSSSSSSSK..",
    "...KSSsKKsSSK...",
    "..KKBBBBBBBBKK..",
    ".KBBYBBBBBBYBBK.",
    ".KBBYBBBBBBYBBK.",
    "..KKBBBBBBBBSSK.",
    "..KSSBBBBBBBKK..",
    "...KTTK..KTTK...",
    "..KTTK....KTTK..",
    "..KKK......KKK..",
  ];

  function makeNpcMatrix(robeMain, robeDark, hatColor) {
    return [
      "....KKKKKKKK....",
      `...K${hatColor.repeat(8)}K...`,
      `..K${hatColor.repeat(10)}K..`,
      "..KHHSSSSSSHHK..",
      "..KSSSSSSSSSSK..",
      "..KSSKSSSSKSSK..",
      "..KSSSSSSSSSSK..",
      "...KSSsKKsSSK...",
      `..KK${robeMain.repeat(8)}KK..`,
      `.K${robeMain}${robeMain}Y${robeMain.repeat(4)}Y${robeMain}${robeMain}K.`,
      `.K${robeMain.repeat(12)}K.`,
      `.KSS${robeDark.repeat(8)}SSK.`,
      `..KK${robeDark.repeat(8)}KK..`,
      "...KTTT..TTTK...",
      "...KTTK..KTTK...",
      "...KKK....KKK...",
    ];
  }

  const NPC_MATRICES = {
    mentor: makeNpcMatrix("P", "p", "Y"),
    farmer: makeNpcMatrix("G", "g", "G"),
    scientist: makeNpcMatrix("W", "C", "C"),
    barista: makeNpcMatrix("R", "r", "W"),
    courier: makeNpcMatrix("Y", "y", "B"),
  };

  const TROPHY_PEDESTAL = [
    "...KKKKKKKKKK...",
    "..KYYYYYYYYYYK..",
    ".KYYWYYYYYYyYYK.",
    ".KYYKYYYYYYKYYK.",
    "..KKKYYYYYYKKK..",
    "....KYYYYYYK....",
    ".....KYYYYK.....",
    ".....KYYYYK.....",
    "....KYYYYYYK....",
    "...KMMMMMMMMK...",
    "...KMmMMMMmMK...",
    "...KMMMMMMMMK...",
    "..KKmmmmmmmmKK..",
  ];

  const COFFEE_SIGN = [
    "..KKKKKKKKKKKK..",
    ".KTTTTTTTTTTTTK.",
    ".KTWWWWWWWWWWtK.",
    ".KTWTTTTTTTTWtK.",
    ".KTWTTWWWWWTWtK.",
    ".KTWTTWTTWTWWtK.",
    ".KTWTTWWWWWTWtK.",
    ".KTWTTTWWWTWWtK.",
    ".KTWWWWWWWWWWtK.",
    ".KttttttttttttK.",
    "..KKKKKKKKKKKK..",
  ];

  const POSTBOX_SPRITE = [
    "...KKKKKKKK...",
    "..KRRRRRRRRK..",
    ".KRRRRRRRRRRK.",
    ".KRRWWWWWWWRK.",
    ".KRRWKKKKKWRK.",
    ".KRRRRRRRRRRK.",
    ".KRRYYYYYYRRK.",
    ".KRRRRRRRRRRK.",
    "..KmmmmmmmmK..",
    "...Kmm..mmK...",
    "...Kmm..mmK...",
    "...KKK..KKK...",
  ];

  const STATUE_SPRITE = [
    ".....KKKK.....",
    "....KCCCCK....",
    "...KCWYYWCK...",
    "....KCCCCK....",
    "...KYYYYYYK...",
    "...KMMMMMMK...",
    "...KMCYYCMK...",
    "...KMCYYCMK...",
    "...KMMMMMMK...",
    "..KMMMMMMMMK..",
    "..KmmmmmmmmK..",
    ".KKmmmmmmmmKK.",
  ];

  function renderHeroAvatar(containerEl) {
    if (!containerEl) return;
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext("2d");
    drawMatrix(ctx, HERO_IDLE, 0, 0, 2, false);
    containerEl.innerHTML = "";
    containerEl.appendChild(canvas);
  }

  function drawSignpost(ctx, x, y, text, color = "#f4c542") {
    // Wooden post
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x + 9, y + 25, 14, 4);
    ctx.fillStyle = "#5c3a1b";
    ctx.fillRect(x + 13, y + 10, 6, 17);
    ctx.fillStyle = "#8b5a2b";
    ctx.fillRect(x + 14, y + 10, 4, 15);
    // Plank board
    ctx.fillStyle = "#78350f";
    ctx.fillRect(x + 2, y + 2, 28, 12);
    ctx.strokeStyle = "#111625";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, 28, 12);

    // Readable pixel label pill
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    const textW = Math.max(66, ctx.measureText(text).width + 14);
    const pillX = Math.floor(x + 16 - textW / 2);
    const pillY = Math.floor(y - 16);
    ctx.fillStyle = "rgba(11, 15, 28, 0.92)";
    ctx.fillRect(pillX, pillY, textW, 15);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pillX, pillY, textW, 15);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(text, x + 16, pillY + 11);
  }

  function drawTrophyPedestal(ctx, x, y, nowSec) {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(x + 4, y + 24, 24, 5);
    drawMatrix(ctx, TROPHY_PEDESTAL, x, y, 2, false);
    if (Math.sin(nowSec * 5 + x) > 0.2) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 6, y + 2, 3, 3);
      ctx.fillRect(x + 23, y + 6, 3, 3);
    }
  }

  function drawCoffeeSign(ctx, x, y, nowSec) {
    drawMatrix(ctx, COFFEE_SIGN, x, y, 2, false);
    // Animated coffee steam wisps
    const offset = Math.floor((nowSec * 6) % 6);
    ctx.fillStyle = "rgba(248, 250, 252, 0.8)";
    ctx.fillRect(x + 11, y - 4 - offset, 2, 4);
    ctx.fillRect(x + 17, y - 2 - ((offset + 3) % 6), 2, 4);
  }

  function drawAirSensor(ctx, x, y, nowSec) {
    // Sensor mast
    ctx.fillStyle = "#334155";
    ctx.fillRect(x + 13, y + 8, 6, 22);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(x + 7, y + 2, 18, 12);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 7, y + 2, 18, 12);
    // Blinking sensor LEDs
    const blink = Math.sin(nowSec * 6) > 0;
    ctx.fillStyle = blink ? "#4ade80" : "#166534";
    ctx.fillRect(x + 10, y + 6, 4, 4);
    ctx.fillStyle = blink ? "#38bdf8" : "#0369a1";
    ctx.fillRect(x + 18, y + 6, 4, 4);
  }

  function drawPostbox(ctx, x, y, nowSec) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x + 5, y + 24, 20, 4);
    drawMatrix(ctx, POSTBOX_SPRITE, x + 2, y + 2, 2, false);
    if (Math.sin(nowSec * 4) > 0) {
      ctx.fillStyle = "#f4c542";
      ctx.fillRect(x + 24, y + 5, 4, 4);
    }
  }

  function drawByteXlStatue(ctx, x, y, nowSec) {
    ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
    ctx.fillRect(x + 2, y + 18, 28, 12);
    const floatY = Math.sin(nowSec * 3.5) * 1.5;
    drawMatrix(ctx, STATUE_SPRITE, x + 2, y + 4 + floatY, 2, false);
  }

  window.pixelSprites = {
    drawHero(ctx, x, y, dir, frame) {
      const mat = frame % 2 === 1 ? HERO_STEP : HERO_IDLE;
      const flip = dir === "left";
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(x + 5, y + 27, 22, 5);
      drawMatrix(ctx, mat, x, y, 2, flip);
    },
    drawNpc(ctx, x, y, variant = "mentor", bobOffset = 0) {
      const mat = NPC_MATRICES[variant] || NPC_MATRICES.mentor;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(x + 5, y + 27, 22, 5);
      drawMatrix(ctx, mat, x, y + bobOffset, 2, false);
    },
    drawSignpost,
    drawTrophyPedestal,
    drawCoffeeSign,
    drawAirSensor,
    drawPostbox,
    drawByteXlStatue,
    renderHeroAvatar,
  };
})();
