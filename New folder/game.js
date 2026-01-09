/**
 * Bird Hunter - Mobile Shooting Game
 * Built with HTML, CSS, and jQuery
 */

$(document).ready(function () {
  // ========================================
  // GAME CONFIGURATION
  // ========================================
  const CONFIG = {
    gameDuration: 30, // seconds
    birdSpawnInterval: 1200, // ms between spawns
    birdMinLifetime: 1500, // min time bird stays on screen
    birdMaxLifetime: 3000, // max time bird stays on screen
    maxBirdsOnScreen: 4, // maximum concurrent birds
    baseScore: 10, // base points per hit
    comboMultiplier: 1.5, // score multiplier per combo level
    comboTimeout: 2000, // ms before combo resets
  };

  // Bird types with different emojis and point values
  const BIRD_TYPES = [
    { emoji: "🐦", points: 10, speed: 1 },
    { emoji: "🦅", points: 15, speed: 0.8 },
    { emoji: "🦆", points: 12, speed: 1.2 },
    { emoji: "🦉", points: 20, speed: 0.6 },
    { emoji: "🐥", points: 8, speed: 1.5 },
  ];

  // ========================================
  // GAME STATE
  // ========================================
  let gameState = {
    isRunning: false,
    isPaused: false,
    score: 0,
    hits: 0,
    misses: 0,
    combo: 1,
    bestCombo: 1,
    timeRemaining: CONFIG.gameDuration,
    birds: [],
    spawnInterval: null,
    timerInterval: null,
    comboTimer: null,
  };

  // ========================================
  // DOM ELEMENTS
  // ========================================
  const $startScreen = $("#start-screen");
  const $gameScreen = $("#game-screen");
  const $pauseScreen = $("#pause-screen");
  const $gameoverScreen = $("#gameover-screen");
  const $gameArea = $("#game-area");
  const $crosshair = $("#crosshair");
  const $hitEffect = $("#hit-effect");

  // ========================================
  // SOUND EFFECTS (Web Audio API)
  // ========================================
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let audioContext = null;

  function initAudio() {
    if (!audioContext) {
      audioContext = new AudioContext();
    }
  }

  function playSound(type) {
    if (!audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    switch (type) {
      case "shoot":
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(
          200,
          audioContext.currentTime + 0.1
        );
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          audioContext.currentTime + 0.1
        );
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.1);
        break;
      case "hit":
        oscillator.frequency.setValueAtTime(600, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(
          1200,
          audioContext.currentTime + 0.15
        );
        gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          audioContext.currentTime + 0.15
        );
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.15);
        break;
      case "miss":
        oscillator.frequency.setValueAtTime(200, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(
          100,
          audioContext.currentTime + 0.2
        );
        gainNode.gain.setValueAtTime(0.15, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          audioContext.currentTime + 0.2
        );
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.2);
        break;
      case "combo":
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(523, audioContext.currentTime);
        oscillator.frequency.setValueAtTime(
          659,
          audioContext.currentTime + 0.1
        );
        oscillator.frequency.setValueAtTime(
          784,
          audioContext.currentTime + 0.2
        );
        gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          audioContext.currentTime + 0.3
        );
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.3);
        break;
      case "gameover":
        oscillator.type = "sawtooth";
        oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(
          100,
          audioContext.currentTime + 0.5
        );
        gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          audioContext.currentTime + 0.5
        );
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
        break;
    }
  }

  // ========================================
  // GAME FUNCTIONS
  // ========================================

  function startGame() {
    initAudio();
    resetGameState();

    $startScreen.removeClass("active");
    $gameScreen.addClass("active");
    $crosshair.addClass("active");

    gameState.isRunning = true;

    // Start spawning birds
    spawnBird();
    gameState.spawnInterval = setInterval(spawnBird, CONFIG.birdSpawnInterval);

    // Start timer
    gameState.timerInterval = setInterval(updateTimer, 1000);

    updateUI();
  }

  function resetGameState() {
    gameState = {
      isRunning: false,
      isPaused: false,
      score: 0,
      hits: 0,
      misses: 0,
      combo: 1,
      bestCombo: 1,
      timeRemaining: CONFIG.gameDuration,
      birds: [],
      spawnInterval: null,
      timerInterval: null,
      comboTimer: null,
    };

    // Clear any existing birds
    $gameArea.find(".bird").remove();

    // Reset timer visual
    $("#timer-progress").css("stroke-dashoffset", 0).removeClass("warning");
  }

  function pauseGame() {
    if (!gameState.isRunning) return;

    gameState.isPaused = true;
    clearInterval(gameState.spawnInterval);
    clearInterval(gameState.timerInterval);

    $pauseScreen.addClass("active");
  }

  function resumeGame() {
    gameState.isPaused = false;
    $pauseScreen.removeClass("active");

    gameState.spawnInterval = setInterval(spawnBird, CONFIG.birdSpawnInterval);
    gameState.timerInterval = setInterval(updateTimer, 1000);
  }

  function endGame() {
    gameState.isRunning = false;

    clearInterval(gameState.spawnInterval);
    clearInterval(gameState.timerInterval);
    clearTimeout(gameState.comboTimer);

    playSound("gameover");

    // Remove remaining birds
    $gameArea.find(".bird").addClass("escaped");
    setTimeout(() => {
      $gameArea.find(".bird").remove();
    }, 300);

    // Calculate stats
    const totalShots = gameState.hits + gameState.misses;
    const accuracy =
      totalShots > 0 ? Math.round((gameState.hits / totalShots) * 100) : 0;

    // Update game over screen
    $("#final-score").text(gameState.score);
    $("#final-hits").text(gameState.hits);
    $("#accuracy").text(accuracy + "%");
    $("#best-combo").text("x" + gameState.bestCombo);

    // Calculate stars
    const stars = calculateStars(gameState.score, accuracy);
    showStars(stars);

    $crosshair.removeClass("active");
    $gameoverScreen.addClass("active");
  }

  function calculateStars(score, accuracy) {
    let stars = 0;
    if (score >= 50) stars++;
    if (score >= 150) stars++;
    if (accuracy >= 50) stars++;
    return Math.min(stars, 3);
  }

  function showStars(count) {
    const $stars = $("#star-rating .star");
    $stars.removeClass("earned");

    $stars.each(function (index) {
      if (index < count) {
        setTimeout(() => {
          $(this).addClass("earned");
        }, index * 300);
      }
    });
  }

  function quitGame() {
    gameState.isRunning = false;

    clearInterval(gameState.spawnInterval);
    clearInterval(gameState.timerInterval);
    clearTimeout(gameState.comboTimer);

    $gameArea.find(".bird").remove();

    $gameScreen.removeClass("active");
    $pauseScreen.removeClass("active");
    $gameoverScreen.removeClass("active");
    $startScreen.addClass("active");
    $crosshair.removeClass("active");
  }

  // ========================================
  // BIRD SPAWNING
  // ========================================

  function spawnBird() {
    if (gameState.isPaused || !gameState.isRunning) return;
    if (gameState.birds.length >= CONFIG.maxBirdsOnScreen) return;

    const birdType = BIRD_TYPES[Math.floor(Math.random() * BIRD_TYPES.length)];
    const birdId =
      "bird-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9);

    // Calculate safe spawn position (avoid HUD areas)
    const areaWidth = $gameArea.width();
    const areaHeight = $gameArea.height();
    const birdSize = 50;
    const padding = 20;
    const topPadding = 80; // Avoid top HUD
    const bottomPadding = 80; // Avoid bottom HUD

    const x = padding + Math.random() * (areaWidth - birdSize - padding * 2);
    const y =
      topPadding +
      Math.random() * (areaHeight - birdSize - topPadding - bottomPadding);

    // Randomize direction (left or right facing)
    const direction = Math.random() > 0.5 ? 1 : -1;

    const $bird = $("<div>", {
      id: birdId,
      class: "bird",
      html: birdType.emoji,
      css: {
        left: x + "px",
        top: y + "px",
        transform: `scaleX(${direction})`,
      },
      data: {
        points: birdType.points,
      },
    });

    $gameArea.append($bird);

    // Add bird movement
    animateBird($bird, direction, birdType.speed);

    // Store bird reference
    const bird = {
      id: birdId,
      $element: $bird,
      points: birdType.points,
    };
    gameState.birds.push(bird);

    // Set bird lifetime
    const lifetime =
      CONFIG.birdMinLifetime +
      Math.random() * (CONFIG.birdMaxLifetime - CONFIG.birdMinLifetime);
    setTimeout(() => {
      if ($bird.length && !$bird.hasClass("hit")) {
        birdEscaped(birdId);
      }
    }, lifetime);
  }

  function animateBird($bird, direction, speedMultiplier) {
    const areaWidth = $gameArea.width();
    const birdSize = 50;

    function move() {
      if (!$bird.length || $bird.hasClass("hit") || gameState.isPaused) return;

      let currentLeft = parseFloat($bird.css("left"));
      currentLeft += direction * 2 * speedMultiplier;

      // Bounce off edges
      if (currentLeft <= 0 || currentLeft >= areaWidth - birdSize) {
        direction *= -1;
        $bird.css("transform", `scaleX(${direction})`);
      }

      $bird.css("left", currentLeft + "px");

      // Add slight vertical bobbing
      const currentTop = parseFloat($bird.css("top"));
      const bob = Math.sin(Date.now() / 200) * 2;
      $bird.css("top", currentTop + bob * 0.1 + "px");

      if (gameState.isRunning) {
        requestAnimationFrame(move);
      }
    }

    requestAnimationFrame(move);
  }

  function birdHit(birdId, x, y) {
    const birdIndex = gameState.birds.findIndex((b) => b.id === birdId);
    if (birdIndex === -1) return;

    const bird = gameState.birds[birdIndex];
    const $bird = bird.$element;

    // Calculate score with combo
    const points = Math.round(bird.points * gameState.combo);
    gameState.score += points;
    gameState.hits++;

    // Update combo
    updateCombo(true);

    // Play sound
    playSound("hit");
    if (gameState.combo > 1) {
      setTimeout(() => playSound("combo"), 100);
    }

    // Show visual effects
    $bird.addClass("hit");
    showScorePopup(x, y, points, gameState.combo > 1);

    // Remove bird from array
    gameState.birds.splice(birdIndex, 1);

    // Remove bird element after animation
    setTimeout(() => {
      $bird.remove();
    }, 500);

    updateUI();
  }

  function birdEscaped(birdId) {
    const birdIndex = gameState.birds.findIndex((b) => b.id === birdId);
    if (birdIndex === -1) return;

    const bird = gameState.birds[birdIndex];
    const $bird = bird.$element;

    $bird.addClass("escaped");

    // Remove bird from array
    gameState.birds.splice(birdIndex, 1);

    // Remove bird element after animation
    setTimeout(() => {
      $bird.remove();
    }, 300);
  }

  function handleMiss(x, y) {
    gameState.misses++;
    updateCombo(false);

    playSound("miss");
    showMissPopup(x, y);

    // Screen shake effect
    $gameArea.addClass("shake");
    setTimeout(() => {
      $gameArea.removeClass("shake");
    }, 300);

    updateUI();
  }

  // ========================================
  // COMBO SYSTEM
  // ========================================

  function updateCombo(hit) {
    clearTimeout(gameState.comboTimer);

    if (hit) {
      gameState.combo++;
      if (gameState.combo > gameState.bestCombo) {
        gameState.bestCombo = gameState.combo;
      }

      // Reset combo after timeout
      gameState.comboTimer = setTimeout(() => {
        gameState.combo = 1;
        updateUI();
      }, CONFIG.comboTimeout);
    } else {
      gameState.combo = 1;
    }

    updateUI();
  }

  // ========================================
  // UI UPDATES
  // ========================================

  function updateUI() {
    $("#score").text(gameState.score);
    $("#hits").text(gameState.hits);
    $("#misses").text(gameState.misses);
    $("#combo").text("x" + gameState.combo);
    $("#timer").text(gameState.timeRemaining);
  }

  function updateTimer() {
    gameState.timeRemaining--;

    // Update timer circle
    const progress = (1 - gameState.timeRemaining / CONFIG.gameDuration) * 100;
    $("#timer-progress").css("stroke-dashoffset", progress);

    // Warning state when low time
    if (gameState.timeRemaining <= 10) {
      $("#timer-progress").addClass("warning");
    }

    updateUI();

    if (gameState.timeRemaining <= 0) {
      endGame();
    }
  }

  function showScorePopup(x, y, score, isCombo) {
    const text = isCombo ? `+${score} COMBO!` : `+${score}`;
    const $popup = $("<div>", {
      class: "score-popup",
      text: text,
      css: {
        left: x + "px",
        top: y + "px",
      },
    });

    $("body").append($popup);

    setTimeout(() => {
      $popup.remove();
    }, 800);
  }

  function showMissPopup(x, y) {
    const $popup = $("<div>", {
      class: "miss-popup",
      text: "MISS",
      css: {
        left: x + "px",
        top: y + "px",
      },
    });

    $("body").append($popup);

    setTimeout(() => {
      $popup.remove();
    }, 500);
  }

  // ========================================
  // EVENT HANDLERS
  // ========================================

  // Start button
  $("#start-btn").on("click touchend", function (e) {
    e.preventDefault();
    startGame();
  });

  // Pause button
  $("#pause-btn").on("click touchend", function (e) {
    e.preventDefault();
    pauseGame();
  });

  // Resume button
  $("#resume-btn").on("click touchend", function (e) {
    e.preventDefault();
    resumeGame();
  });

  // Quit button
  $("#quit-btn, #home-btn").on("click touchend", function (e) {
    e.preventDefault();
    quitGame();
  });

  // Restart button
  $("#restart-btn").on("click touchend", function (e) {
    e.preventDefault();
    $gameoverScreen.removeClass("active");
    startGame();
  });

  // Game area click/touch - Shooting
  $gameArea.on("click touchstart", function (e) {
    if (!gameState.isRunning || gameState.isPaused) return;

    e.preventDefault();

    // Get touch/click position
    let x, y;
    if (e.type === "touchstart") {
      const touch = e.originalEvent.touches[0];
      x = touch.clientX;
      y = touch.clientY;
    } else {
      x = e.clientX;
      y = e.clientY;
    }

    playSound("shoot");

    // Move crosshair
    const areaOffset = $gameArea.offset();
    $crosshair.css({
      left: x - areaOffset.left + "px",
      top: y - areaOffset.top + "px",
    });

    // Check if hit any bird
    let hitBird = false;

    $gameArea.find(".bird:not(.hit)").each(function () {
      const $bird = $(this);
      const birdOffset = $bird.offset();
      const birdWidth = $bird.width();
      const birdHeight = $bird.height();

      // Check if click is within bird bounds
      if (
        x >= birdOffset.left &&
        x <= birdOffset.left + birdWidth &&
        y >= birdOffset.top &&
        y <= birdOffset.top + birdHeight
      ) {
        birdHit($bird.attr("id"), x, y);
        hitBird = true;
        return false; // Break the loop
      }
    });

    if (!hitBird) {
      handleMiss(x, y);
    }
  });

  // Prevent context menu on long press
  $gameArea.on("contextmenu", function (e) {
    e.preventDefault();
    return false;
  });

  // Handle visibility change (pause when tab is hidden)
  $(document).on("visibilitychange", function () {
    if (document.hidden && gameState.isRunning && !gameState.isPaused) {
      pauseGame();
    }
  });

  // Prevent scrolling/zooming on mobile
  $(document).on(
    "touchmove",
    function (e) {
      if (gameState.isRunning) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // Track crosshair movement
  $gameArea.on("mousemove touchmove", function (e) {
    if (!gameState.isRunning || gameState.isPaused) return;

    let x, y;
    if (e.type === "touchmove") {
      const touch = e.originalEvent.touches[0];
      x = touch.clientX;
      y = touch.clientY;
    } else {
      x = e.clientX;
      y = e.clientY;
    }

    const areaOffset = $gameArea.offset();
    $crosshair.css({
      left: x - areaOffset.left + "px",
      top: y - areaOffset.top + "px",
    });
  });

  // Initialize
  console.log("🎮 Bird Hunter Game Loaded!");
});
