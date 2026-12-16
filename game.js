const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const gameOverEl = document.getElementById('gameOver');
const finalScoreEl = document.getElementById('finalScore');
const restartBtn = document.getElementById('restartBtn');
const flashEl = document.getElementById('flash');

let W, H;
let score = 10;
let active = true;
let frame = 0;
let audioCtx = null;
let flashTimer = 0;

const particles = [];
const snowflakes = [];
const stars = [];

const moon = { x: 0, y: 0, r: 42 };

const farTrees = [];
const midTrees = [];

// ---------- Resize ----------
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
  moon.x = W * 0.85;
  moon.y = H * 0.18;
}
window.addEventListener('resize', resize);
resize();

// ---------- Audio (Web Audio API, без внешних файлов) ----------
function getAudio() {
  if (!audioCtx && window.AudioContext) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (!audioCtx) return null;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playCrystal() {
  try {
    const ac = getAudio();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1500, t);
    osc.frequency.exponentialRampToValueAtTime(3500, t + 0.1);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  } catch (e) {
    console.warn('Crystal sound error:', e);
  }
}

function playThud() {
  try {
    const ac = getAudio();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const filt = ac.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 160;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.25);
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  } catch (e) {
    console.warn('Thud sound error:', e);
  }
}

// ---------- Stars ----------
for (let i = 0; i < 160; i++) {
  stars.push({
    x: Math.random() * W,
    y: Math.random() * H * 0.82,
    r: Math.random() * 1.5 + 0.4,
    a: Math.random(),
    da: (Math.random() - 0.5) * 0.025
  });
}

// ---------- Trees (рисуются на Canvas, без картинок) ----------
function drawTree(x, y, s, dark, light) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // ствол
  ctx.fillStyle = '#24322a';
  ctx.fillRect(-7, 80, 14, 24);
  // ветви
  ctx.fillStyle = dark;
  for (let i = 0; i < 6; i++) {
    const hh = 32 + i * 16;
    const ww = 22 + i * 18;
    const yy = i * 13;
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(-ww, yy);
    ctx.lineTo(ww, yy);
    ctx.fill();
  }
  // снежные шапки на ветках
  ctx.fillStyle = light;
  for (let i = 0; i < 6; i++) {
    const yy = i * 13 - 5;
    const ww = 22 + i * 18;
    ctx.fillRect(-ww + 6, yy, 7, 4);
    ctx.fillRect(ww - 13, yy, 7, 4);
  }
  ctx.restore();
}

for (let i = 0; i < 14; i++) {
  farTrees.push({
    x: Math.random() * W,
    y: H * 0.7 + Math.random() * 50,
    s: 0.5 + Math.random() * 0.7,
    dark: 'rgba(16, 38, 50, 0.5)',
    light: 'rgba(200, 220, 240, 0.3)'
  });
}

for (let i = 0; i < 10; i++) {
  midTrees.push({
    x: Math.random() * W,
    y: H * 0.76 + Math.random() * 35,
    s: 0.9 + Math.random() * 0.9,
    dark: 'rgba(10, 24, 34, 0.85)',
    light: 'rgba(230, 245, 255, 0.5)'
  });
}
// ---------- Ground ----------
function groundYAt(x) {
  return H * 0.84 + Math.sin(x * 0.012) * 30 + Math.cos(x * 0.008) * 16;
}

function drawGround() {
  ctx.save();
  const grad = ctx.createLinearGradient(0, H * 0.76, 0, H);
  grad.addColorStop(0, 'rgba(16, 30, 46, 0.92)');
  grad.addColorStop(1, 'rgba(6, 12, 20, 1)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 22) {
    ctx.lineTo(x, groundYAt(x));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'rgba(0, 160, 255, 0.12)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = 'rgba(22, 42, 64, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.87);
  for (let x = 0; x <= W; x += 22) {
    ctx.lineTo(x, groundYAt(x) - 2);
  }
  ctx.lineTo(W, H * 0.87);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

// ---------- Snowflakes ----------
function spawnSnowflake() {
  const r = 9 + Math.random() * 15;
  snowflakes.push({
    x: r + Math.random() * Math.max(1, W - r * 2),
    y: -r - Math.random() * 120,
    r,
    vx: (Math.random() - 0.5) * 0.7,
    vy: 1.1 + Math.random() * 1.6,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: 0.015 + Math.random() * 0.035,
    swayAmp: 0.8 + Math.random() * 2.2,
    hit: false
  });
}

function drawSnowflake(fl) {
  const { x, y, r } = fl;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(frame * 0.015);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(240, 252, 255, 0.92)';
  ctx.shadowColor = 'rgba(180, 220, 255, 0.6)';
  ctx.shadowBlur = 10;

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const ax = Math.cos(angle) * r;
    const ay = Math.sin(angle) * r;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax, ay);
    ctx.stroke();

    const mx = Math.cos(angle) * r * 0.58;
    const my = Math.sin(angle) * r * 0.58;
    const px = -Math.sin(angle);
    const py = Math.cos(angle);
    const blen = r * 0.32;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + px * blen, my + py * blen);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx - px * blen, my - py * blen);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- Particles (вспышка ледяных искр) ----------
function burst(x, y) {
  for (let i = 0; i < 16; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.5) * 7,
      life: 1,
      size: 2 + Math.random() * 3,
      hue: 170 + Math.random() * 80
    });
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.12;
    p.life -= 0.035;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle = `hsla(${p.hue}, 100%, 72%, ${p.life})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- Red flash ----------
function flashRed() {
  flashTimer = 12;
}

function drawFlash() {
  if (flashTimer > 0) {
    const a = 0.14 * (flashTimer / 12);
    flashEl.style.background = `rgba(255, 50, 50, ${a})`;
    flashTimer--;
  } else {
    flashEl.style.background = 'rgba(255, 50, 50, 0)';
  }
}

// ---------- Input (pointerdown для мыши и тач) ----------
function onPointerDown(e) {
  if (!active) return;
  getAudio(); // разблокировка аудиоконтекста при первом взаимодействии

  const rect = canvas.getBoundingClientRect();
  const sx = W / rect.width;
  const sy = H / rect.height;
  const x = (e.clientX - rect.left) * sx;
  const y = (e.clientY - rect.top) * sy;

  for (let i = snowflakes.length - 1; i >= 0; i--) {
    const fl = snowflakes[i];
    const dx = fl.x - x;
    const dy = fl.y - y;
    const hitR = fl.r + 20; // запас по радиусу для удобства попадания
    if (dx * dx + dy * dy <= hitR * hitR && !fl.hit) {
      fl.hit = true;
      score += 1;
      updateScore();
      burst(fl.x, fl.y);
      playCrystal();
      snowflakes.splice(i, 1);
      return; // одна снежинка за клик
    }
  }
}

canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ---------- Game flow ----------
function updateScore() {
  scoreEl.textContent = 'Счёт: ' + score;
}

function gameOver() {
  active = false;
  finalScoreEl.textContent = 'Ваш счёт: ' + score;
  gameOverEl.classList.add('visible');
}

function loop() {
  if (!active) return;

  ctx.clearRect(0, 0, W, H);

  // Ночное небо с градиентом
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.88);
  sky.addColorStop(0, '#030512');
  sky.addColorStop(0.5, '#16164a');
  sky.addColorStop(1, '#3e2c6e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.88);

  // Мерцающие звёзды
  ctx.fillStyle = '#ffffff';
  for (const s of stars) {
    s.a += s.da;
    if (s.a > 1) s.a = 1;
    if (s.a < 0.12) s.a = 0.12;
    ctx.globalAlpha = s.a;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Светящаяся луна
  const mg = ctx.createRadialGradient(moon.x, moon.y, 0, moon.x, moon.y, moon.r * 2.4);
  mg.addColorStop(0, 'rgba(240, 246, 255, 0.55)');
  mg.addColorStop(0.35, 'rgba(170, 185, 225, 0.22)');
  mg.addColorStop(1, 'rgba(170, 185, 225, 0)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, moon.r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0f6ff';
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
  ctx.fill();

  // Задний план: дальние ели
  for (const t of farTrees) drawTree(t.x, t.y, t.s, t.dark, t.light);

  // Заснеженная земля
  drawGround();

  // Средний план: ближние ели
  for (const t of midTrees) drawTree(t.x, t.y, t.s, t.dark, t.light);

  // Снежинки
  frame++;
  const interval = Math.max(30, 75 - Math.floor(score / 2) * 4);
  if (frame % interval === 0) spawnSnowflake();

  for (let i = snowflakes.length - 1; i >= 0; i--) {
    const fl = snowflakes[i];
    fl.sway += fl.swaySpeed;
    fl.x += fl.vx + Math.sin(fl.sway) * fl.swayAmp;
    fl.y += fl.vy;

    if (fl.y > H + 120) {
      snowflakes.splice(i, 1);
      continue;
    }

    const gY = groundYAt(fl.x);
    if (fl.y + fl.r >= gY) {
      score -= 10;
      updateScore();
      playThud();
      flashRed();
      snowflakes.splice(i, 1);
      continue;
    }

    drawSnowflake(fl);
  }

  updateParticles();
  drawParticles();
  drawFlash();

  if (score <= 0) {
    score = 0;
    updateScore();
    gameOver();
    return;
  }

  requestAnimationFrame(loop);
}

restartBtn.addEventListener('click', () => {
  score = 10;
  updateScore();
  snowflakes.length = 0;
  particles.length = 0;
  frame = 0;
  flashTimer = 0;
  flashEl.style.background = 'rgba(255, 50, 50, 0)';
  active = true;
  gameOverEl.classList.remove('visible');
  loop();
});

updateScore();
loop();