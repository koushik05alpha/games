// Game State
const gameState = {
  isPlaying: false,
  isPaused: false,
  score: 0,
  wave: 1,
  health: 100,
  highScore: parseInt(localStorage.getItem("spaceBlasterHighScore")) || 0,
  enemiesDestroyed: 0,
};

// Canvas Setup
let canvas, ctx;
let canvasWidth, canvasHeight;

// Game Objects
let player = null;
let bullets = [];
let enemies = [];
let particles = [];
let powerups = [];
let stars = [];

// Controls
let joystickActive = false;
let joystickPos = { x: 0, y: 0 };
let isFiring = false;
let lastFireTime = 0;
const fireRate = 150;

// Power-up states
let activePowerups = {
  rapidFire: false,
  shield: false,
  multiShot: false,
};

// DOM Elements
const startScreen = document.getElementById("startScreen");
const gameArea = document.getElementById("gameArea");
const pauseScreen = document.getElementById("pauseScreen");
const gameoverScreen = document.getElementById("gameoverScreen");
const gameCanvas = document.getElementById("gameCanvas");
const highScoreDisplay = document.getElementById("highScoreDisplay");
const scoreValue = document.getElementById("scoreValue");
const waveValue = document.getElementById("waveValue");
const healthFill = document.getElementById("healthFill");
const finalScore = document.getElementById("finalScore");
const enemiesDestroyedEl = document.getElementById("enemiesDestroyed");
const waveReached = document.getElementById("waveReached");
const newHighScore = document.getElementById("newHighScore");

// Initialize
function init() {
  canvas = gameCanvas;
  ctx = canvas.getContext("2d");
  resizeCanvas();
  highScoreDisplay.textContent = gameState.highScore;
  setupEventListeners();
  createStars();
}

function resizeCanvas() {
  const screen = document.getElementById("gameScreen");
  canvasWidth = screen.offsetWidth;
  canvasHeight = screen.offsetHeight;
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
}

function createStars() {
  stars = [];
  for (let i = 0; i < 100; i++) {
    stars.push({
      x: Math.random() * canvasWidth,
      y: Math.random() * canvasHeight,
      size: Math.random() * 2 + 0.5,
      speed: Math.random() * 2 + 0.5,
      brightness: Math.random(),
    });
  }
}

// Player Class
class Player {
  constructor() {
    this.width = 50;
    this.height = 60;
    this.x = canvasWidth / 2 - this.width / 2;
    this.y = canvasHeight - 180;
    this.speed = 5;
    this.color = "#00f2fe";
  }

  draw() {
    ctx.save();

    // Engine glow
    const gradient = ctx.createRadialGradient(
      this.x + this.width / 2,
      this.y + this.height + 10,
      0,
      this.x + this.width / 2,
      this.y + this.height + 10,
      30
    );
    gradient.addColorStop(0, "rgba(255, 107, 53, 0.8)");
    gradient.addColorStop(0.5, "rgba(255, 165, 0, 0.4)");
    gradient.addColorStop(1, "transparent");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(
      this.x + this.width / 2,
      this.y + this.height + 10,
      20,
      30 + Math.random() * 10,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Ship body
    ctx.beginPath();
    ctx.moveTo(this.x + this.width / 2, this.y);
    ctx.lineTo(this.x + this.width, this.y + this.height * 0.7);
    ctx.lineTo(this.x + this.width * 0.8, this.y + this.height);
    ctx.lineTo(this.x + this.width * 0.2, this.y + this.height);
    ctx.lineTo(this.x, this.y + this.height * 0.7);
    ctx.closePath();

    const shipGradient = ctx.createLinearGradient(
      this.x,
      this.y,
      this.x,
      this.y + this.height
    );
    shipGradient.addColorStop(0, "#00f2fe");
    shipGradient.addColorStop(1, "#4facfe");
    ctx.fillStyle = shipGradient;
    ctx.fill();

    // Ship glow
    ctx.shadowColor = "#00f2fe";
    ctx.shadowBlur = 20;
    ctx.strokeStyle = "#00f2fe";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Shield effect
    if (activePowerups.shield) {
      ctx.beginPath();
      ctx.arc(
        this.x + this.width / 2,
        this.y + this.height / 2,
        45,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle = "rgba(0, 255, 136, 0.6)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.restore();
  }

  update() {
    if (joystickActive) {
      this.x += joystickPos.x * this.speed;
      this.y += joystickPos.y * this.speed;
    }

    // Boundaries
    this.x = Math.max(0, Math.min(canvasWidth - this.width, this.x));
    this.y = Math.max(canvasHeight / 2, Math.min(canvasHeight - 160, this.y));
  }
}

// Bullet Class
class Bullet {
  constructor(x, y, angle = -Math.PI / 2) {
    this.x = x;
    this.y = y;
    this.width = 4;
    this.height = 20;
    this.speed = 12;
    this.angle = angle;
    this.vx = Math.cos(angle) * this.speed;
    this.vy = Math.sin(angle) * this.speed;
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle + Math.PI / 2);

    const gradient = ctx.createLinearGradient(
      0,
      -this.height / 2,
      0,
      this.height / 2
    );
    gradient.addColorStop(0, "#f5576c");
    gradient.addColorStop(1, "#f093fb");

    ctx.fillStyle = gradient;
    ctx.shadowColor = "#f5576c";
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.roundRect(
      -this.width / 2,
      -this.height / 2,
      this.width,
      this.height,
      2
    );
    ctx.fill();

    ctx.restore();
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
  }

  isOffScreen() {
    return (
      this.y < -20 ||
      this.y > canvasHeight + 20 ||
      this.x < -20 ||
      this.x > canvasWidth + 20
    );
  }
}

// Enemy Class
class Enemy {
  constructor(type = "basic") {
    this.type = type;
    this.width = type === "boss" ? 80 : 40;
    this.height = type === "boss" ? 80 : 40;
    this.x = Math.random() * (canvasWidth - this.width);
    this.y = -this.height;
    this.health = type === "boss" ? 20 : type === "tank" ? 3 : 1;
    this.maxHealth = this.health;
    this.speed = type === "fast" ? 4 : type === "boss" ? 1 : 2;
    this.points =
      type === "boss" ? 500 : type === "tank" ? 30 : type === "fast" ? 20 : 10;
    this.color =
      type === "boss"
        ? "#ff0066"
        : type === "tank"
        ? "#9933ff"
        : type === "fast"
        ? "#ff6600"
        : "#ff3366";
    this.wobble = 0;
  }

  draw() {
    ctx.save();
    this.wobble += 0.1;
    const wobbleX = Math.sin(this.wobble) * (this.type === "fast" ? 3 : 1);

    // Enemy body
    ctx.beginPath();
    if (this.type === "boss") {
      ctx.moveTo(this.x + this.width / 2 + wobbleX, this.y + this.height);
      ctx.lineTo(this.x + this.width + wobbleX, this.y + this.height * 0.3);
      ctx.lineTo(this.x + this.width * 0.7 + wobbleX, this.y);
      ctx.lineTo(this.x + this.width * 0.3 + wobbleX, this.y);
      ctx.lineTo(this.x + wobbleX, this.y + this.height * 0.3);
    } else {
      ctx.arc(
        this.x + this.width / 2 + wobbleX,
        this.y + this.height / 2,
        this.width / 2,
        0,
        Math.PI * 2
      );
    }
    ctx.closePath();

    const gradient = ctx.createRadialGradient(
      this.x + this.width / 2 + wobbleX,
      this.y + this.height / 2,
      0,
      this.x + this.width / 2 + wobbleX,
      this.y + this.height / 2,
      this.width / 2
    );
    gradient.addColorStop(0, this.color);
    gradient.addColorStop(1, "#330033");
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.shadowColor = this.color;
    ctx.shadowBlur = 15;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Health bar for tanks and bosses
    if (this.type === "tank" || this.type === "boss") {
      const barWidth = this.width;
      const barHeight = 4;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(this.x + wobbleX, this.y - 10, barWidth, barHeight);
      ctx.fillStyle = "#00ff88";
      ctx.fillRect(
        this.x + wobbleX,
        this.y - 10,
        barWidth * (this.health / this.maxHealth),
        barHeight
      );
    }

    ctx.restore();
  }

  update() {
    this.y += this.speed;
  }

  isOffScreen() {
    return this.y > canvasHeight + 50;
  }
}

// Particle Class
class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.size = Math.random() * 5 + 2;
    this.speedX = (Math.random() - 0.5) * 8;
    this.speedY = (Math.random() - 0.5) * 8;
    this.color = color;
    this.life = 1;
    this.decay = Math.random() * 0.03 + 0.02;
  }

  draw() {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.life -= this.decay;
    this.size *= 0.98;
  }

  isDead() {
    return this.life <= 0;
  }
}

// Powerup Class
class Powerup {
  constructor(x, y) {
    const types = ["rapidFire", "shield", "multiShot", "health"];
    this.type = types[Math.floor(Math.random() * types.length)];
    this.x = x;
    this.y = y;
    this.size = 20;
    this.speed = 2;
    this.rotation = 0;
    this.colors = {
      rapidFire: "#ff6b35",
      shield: "#00ff88",
      multiShot: "#9933ff",
      health: "#ff3366",
    };
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    this.rotation += 0.05;
    ctx.rotate(this.rotation);

    // Outer glow
    ctx.shadowColor = this.colors[this.type];
    ctx.shadowBlur = 20;

    // Diamond shape
    ctx.beginPath();
    ctx.moveTo(0, -this.size);
    ctx.lineTo(this.size, 0);
    ctx.lineTo(0, this.size);
    ctx.lineTo(-this.size, 0);
    ctx.closePath();

    ctx.fillStyle = this.colors[this.type];
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  update() {
    this.y += this.speed;
  }

  isOffScreen() {
    return this.y > canvasHeight + 30;
  }
}

// Game Functions
function fire() {
  const now = Date.now();
  const currentFireRate = activePowerups.rapidFire ? fireRate / 3 : fireRate;

  if (now - lastFireTime >= currentFireRate) {
    const bulletX = player.x + player.width / 2;
    const bulletY = player.y;

    if (activePowerups.multiShot) {
      bullets.push(new Bullet(bulletX, bulletY, -Math.PI / 2));
      bullets.push(new Bullet(bulletX, bulletY, -Math.PI / 2 - 0.2));
      bullets.push(new Bullet(bulletX, bulletY, -Math.PI / 2 + 0.2));
    } else {
      bullets.push(new Bullet(bulletX, bulletY));
    }

    lastFireTime = now;
  }
}

function spawnEnemy() {
  const rand = Math.random();
  let type = "basic";

  if (gameState.wave >= 3 && rand > 0.85) {
    type = "tank";
  } else if (gameState.wave >= 2 && rand > 0.7) {
    type = "fast";
  }

  // Boss every 5 waves
  if (
    gameState.wave % 5 === 0 &&
    enemies.filter((e) => e.type === "boss").length === 0 &&
    Math.random() > 0.95
  ) {
    type = "boss";
  }

  enemies.push(new Enemy(type));
}

function createExplosion(x, y, color, count = 15) {
  for (let i = 0; i < count; i++) {
    particles.push(new Particle(x, y, color));
  }
}

function checkCollisions() {
  // Bullets vs Enemies
  for (let i = bullets.length - 1; i >= 0; i--) {
    for (let j = enemies.length - 1; j >= 0; j--) {
      const b = bullets[i];
      const e = enemies[j];

      if (
        b &&
        e &&
        b.x > e.x &&
        b.x < e.x + e.width &&
        b.y > e.y &&
        b.y < e.y + e.height
      ) {
        e.health--;
        bullets.splice(i, 1);

        if (e.health <= 0) {
          createExplosion(
            e.x + e.width / 2,
            e.y + e.height / 2,
            e.color,
            e.type === "boss" ? 40 : 15
          );
          gameState.score += e.points;
          gameState.enemiesDestroyed++;
          updateHUD();

          // Chance to spawn powerup
          if (Math.random() > 0.85) {
            powerups.push(new Powerup(e.x + e.width / 2, e.y + e.height / 2));
          }

          enemies.splice(j, 1);
        }
        break;
      }
    }
  }

  // Player vs Enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (
      player.x < e.x + e.width &&
      player.x + player.width > e.x &&
      player.y < e.y + e.height &&
      player.y + player.height > e.y
    ) {
      if (activePowerups.shield) {
        activePowerups.shield = false;
        createExplosion(e.x + e.width / 2, e.y + e.height / 2, "#00ff88", 20);
        enemies.splice(i, 1);
      } else {
        gameState.health -= 25;
        createExplosion(
          player.x + player.width / 2,
          player.y + player.height / 2,
          "#ff3366",
          10
        );
        enemies.splice(i, 1);
        updateHUD();

        if (gameState.health <= 0) {
          gameOver();
        }
      }
    }
  }

  // Player vs Powerups
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    if (
      player.x < p.x + p.size &&
      player.x + player.width > p.x - p.size &&
      player.y < p.y + p.size &&
      player.y + player.height > p.y - p.size
    ) {
      applyPowerup(p.type);
      powerups.splice(i, 1);
    }
  }
}

function applyPowerup(type) {
  if (type === "health") {
    gameState.health = Math.min(100, gameState.health + 25);
    updateHUD();
  } else {
    activePowerups[type] = true;
    setTimeout(() => {
      activePowerups[type] = false;
    }, 8000);
  }
  createExplosion(
    player.x + player.width / 2,
    player.y + player.height / 2,
    "#00ff88",
    10
  );
}

function updateHUD() {
  scoreValue.textContent = gameState.score;
  waveValue.textContent = gameState.wave;
  healthFill.style.width = gameState.health + "%";

  if (gameState.health > 50) {
    healthFill.style.background = "linear-gradient(90deg, #00ff88, #00f2fe)";
  } else if (gameState.health > 25) {
    healthFill.style.background = "linear-gradient(90deg, #ffcc00, #ff6600)";
  } else {
    healthFill.style.background = "linear-gradient(90deg, #ff3366, #ff0000)";
  }
}

function updateStars() {
  for (let star of stars) {
    star.y += star.speed;
    if (star.y > canvasHeight) {
      star.y = 0;
      star.x = Math.random() * canvasWidth;
    }
  }
}

function drawStars() {
  for (let star of stars) {
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + star.brightness * 0.7})`;
    ctx.fill();
  }
}

// Wave System
let enemySpawnTimer = 0;
let waveEnemyCount = 0;
const baseEnemiesPerWave = 10;

function checkWaveProgress() {
  const enemiesNeeded = baseEnemiesPerWave + (gameState.wave - 1) * 5;

  if (waveEnemyCount >= enemiesNeeded && enemies.length === 0) {
    gameState.wave++;
    waveEnemyCount = 0;
    updateHUD();
  }
}

// Main Game Loop
function gameLoop() {
  if (!gameState.isPlaying || gameState.isPaused) return;

  // Clear canvas
  ctx.fillStyle = "#0a0a1a";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Draw and update stars
  updateStars();
  drawStars();

  // Update and draw player
  player.update();
  player.draw();

  // Handle firing
  if (isFiring) {
    fire();
  }

  // Update and draw bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].update();
    bullets[i].draw();
    if (bullets[i].isOffScreen()) {
      bullets.splice(i, 1);
    }
  }

  // Spawn enemies
  enemySpawnTimer++;
  const spawnRate = Math.max(30, 60 - gameState.wave * 3);
  if (enemySpawnTimer >= spawnRate) {
    const enemiesNeeded = baseEnemiesPerWave + (gameState.wave - 1) * 5;
    if (waveEnemyCount < enemiesNeeded) {
      spawnEnemy();
      waveEnemyCount++;
    }
    enemySpawnTimer = 0;
  }

  // Update and draw enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    enemies[i].update();
    enemies[i].draw();
    if (enemies[i].isOffScreen()) {
      enemies.splice(i, 1);
      if (!activePowerups.shield) {
        gameState.health -= 10;
        updateHUD();
        if (gameState.health <= 0) {
          gameOver();
        }
      }
    }
  }

  // Update and draw particles
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    particles[i].draw();
    if (particles[i].isDead()) {
      particles.splice(i, 1);
    }
  }

  // Update and draw powerups
  for (let i = powerups.length - 1; i >= 0; i--) {
    powerups[i].update();
    powerups[i].draw();
    if (powerups[i].isOffScreen()) {
      powerups.splice(i, 1);
    }
  }

  // Check collisions
  checkCollisions();

  // Check wave progress
  checkWaveProgress();

  requestAnimationFrame(gameLoop);
}

// Game State Functions
function startGame() {
  gameState.isPlaying = true;
  gameState.isPaused = false;
  gameState.score = 0;
  gameState.wave = 1;
  gameState.health = 100;
  gameState.enemiesDestroyed = 0;
  waveEnemyCount = 0;

  bullets = [];
  enemies = [];
  particles = [];
  powerups = [];
  activePowerups = { rapidFire: false, shield: false, multiShot: false };

  player = new Player();

  startScreen.classList.add("hidden");
  gameArea.classList.remove("hidden");
  pauseScreen.classList.add("hidden");
  gameoverScreen.classList.add("hidden");

  updateHUD();
  requestAnimationFrame(gameLoop);
}

function pauseGame() {
  gameState.isPaused = true;
  pauseScreen.classList.remove("hidden");
}

function resumeGame() {
  gameState.isPaused = false;
  pauseScreen.classList.add("hidden");
  requestAnimationFrame(gameLoop);
}

function gameOver() {
  gameState.isPlaying = false;

  // Check high score
  if (gameState.score > gameState.highScore) {
    gameState.highScore = gameState.score;
    localStorage.setItem("spaceBlasterHighScore", gameState.highScore);
    newHighScore.style.display = "block";
    highScoreDisplay.textContent = gameState.highScore;
  } else {
    newHighScore.style.display = "none";
  }

  finalScore.textContent = gameState.score;
  enemiesDestroyedEl.textContent = gameState.enemiesDestroyed;
  waveReached.textContent = gameState.wave;

  gameoverScreen.classList.remove("hidden");
}

function returnToMenu() {
  gameState.isPlaying = false;
  gameState.isPaused = false;

  startScreen.classList.remove("hidden");
  gameArea.classList.add("hidden");
  pauseScreen.classList.add("hidden");
  gameoverScreen.classList.add("hidden");
}

// Event Listeners
function setupEventListeners() {
  // Start button
  document.getElementById("btnStart").addEventListener("click", startGame);

  // Pause buttons
  document.getElementById("pauseButton").addEventListener("click", pauseGame);
  document.getElementById("btnResume").addEventListener("click", resumeGame);
  document.getElementById("btnRestart").addEventListener("click", () => {
    pauseScreen.classList.add("hidden");
    startGame();
  });
  document.getElementById("btnQuit").addEventListener("click", returnToMenu);

  // Game over buttons
  document.getElementById("btnRetry").addEventListener("click", startGame);
  document.getElementById("btnMenu").addEventListener("click", returnToMenu);

  // Joystick controls
  const joystickBase = document.querySelector(".joystick-base");
  const joystick = document.getElementById("joystick");

  function handleJoystickMove(clientX, clientY) {
    const rect = joystickBase.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let deltaX = clientX - centerX;
    let deltaY = clientY - centerY;

    const maxDistance = rect.width / 2 - 25;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

    if (distance > maxDistance) {
      deltaX = (deltaX / distance) * maxDistance;
      deltaY = (deltaY / distance) * maxDistance;
    }

    joystick.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
    joystickPos.x = deltaX / maxDistance;
    joystickPos.y = deltaY / maxDistance;
  }

  // Touch events for joystick
  joystickBase.addEventListener("touchstart", (e) => {
    e.preventDefault();
    joystickActive = true;
    const touch = e.touches[0];
    handleJoystickMove(touch.clientX, touch.clientY);
  });

  joystickBase.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (joystickActive) {
      const touch = e.touches[0];
      handleJoystickMove(touch.clientX, touch.clientY);
    }
  });

  joystickBase.addEventListener("touchend", () => {
    joystickActive = false;
    joystick.style.transform = "translate(0, 0)";
    joystickPos = { x: 0, y: 0 };
  });

  // Mouse events for joystick (for desktop testing)
  joystickBase.addEventListener("mousedown", (e) => {
    joystickActive = true;
    handleJoystickMove(e.clientX, e.clientY);
  });

  document.addEventListener("mousemove", (e) => {
    if (joystickActive) {
      handleJoystickMove(e.clientX, e.clientY);
    }
  });

  document.addEventListener("mouseup", () => {
    joystickActive = false;
    joystick.style.transform = "translate(0, 0)";
    joystickPos = { x: 0, y: 0 };
  });

  // Fire button
  const fireButton = document.getElementById("fireButton");

  fireButton.addEventListener("touchstart", (e) => {
    e.preventDefault();
    isFiring = true;
  });

  fireButton.addEventListener("touchend", () => {
    isFiring = false;
  });

  fireButton.addEventListener("mousedown", () => {
    isFiring = true;
  });

  fireButton.addEventListener("mouseup", () => {
    isFiring = false;
  });

  // Keyboard controls (for desktop)
  document.addEventListener("keydown", (e) => {
    if (!gameState.isPlaying || gameState.isPaused) return;

    switch (e.key) {
      case "ArrowLeft":
      case "a":
        joystickActive = true;
        joystickPos.x = -1;
        break;
      case "ArrowRight":
      case "d":
        joystickActive = true;
        joystickPos.x = 1;
        break;
      case "ArrowUp":
      case "w":
        joystickActive = true;
        joystickPos.y = -1;
        break;
      case "ArrowDown":
      case "s":
        joystickActive = true;
        joystickPos.y = 1;
        break;
      case " ":
        isFiring = true;
        break;
      case "Escape":
        if (gameState.isPaused) {
          resumeGame();
        } else {
          pauseGame();
        }
        break;
    }
  });

  document.addEventListener("keyup", (e) => {
    switch (e.key) {
      case "ArrowLeft":
      case "a":
      case "ArrowRight":
      case "d":
        joystickPos.x = 0;
        break;
      case "ArrowUp":
      case "w":
      case "ArrowDown":
      case "s":
        joystickPos.y = 0;
        break;
      case " ":
        isFiring = false;
        break;
    }

    if (joystickPos.x === 0 && joystickPos.y === 0) {
      joystickActive = false;
    }
  });

  // Window resize
  window.addEventListener("resize", () => {
    resizeCanvas();
    createStars();
  });
}

// Start the game
init();
