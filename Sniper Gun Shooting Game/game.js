/**
 * SNIPER ELITE - Mobile Shooting Game
 * jQuery Game Logic with Sound Effects
 */

$(document).ready(function () {
  // ========================================
  // GAME STATE
  // ========================================
  const gameState = {
    score: 0,
    highScore: parseInt(localStorage.getItem("sniperHighScore")) || 0,
    combo: 1,
    maxCombo: 1,
    ammo: 5,
    maxAmmo: 5,
    totalAmmo: 30,
    timeLeft: 60,
    isPlaying: false,
    isPaused: false,
    shotsFired: 0,
    targetsHit: 0,
    difficulty: "normal",
    currentLevel: 1,
    soundEnabled: true,
    musicEnabled: true,
    vibrationEnabled: true,
  };

  // Difficulty settings
  const difficultySettings = {
    easy: { targetSpeed: 3000, spawnRate: 2000, timeLimit: 90 },
    normal: { targetSpeed: 2000, spawnRate: 1500, timeLimit: 60 },
    hard: { targetSpeed: 1200, spawnRate: 1000, timeLimit: 45 },
  };

  let gameTimer = null;
  let targetSpawner = null;
  let comboTimer = null;

  // ========================================
  // SOUND SYSTEM
  // ========================================
  const sounds = {
    gunshot: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2780/2780-preview.mp3"
    ),
    reload: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2786/2786-preview.mp3"
    ),
    hit: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2001/2001-preview.mp3"
    ),
    miss: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2018/2018-preview.mp3"
    ),
    empty: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2778/2778-preview.mp3"
    ),
    click: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3"
    ),
    gameOver: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3"
    ),
    levelComplete: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3"
    ),
  };

  // Preload sounds
  Object.values(sounds).forEach((sound) => {
    sound.load();
    sound.volume = 0.5;
  });

  function playSound(soundName) {
    if (!gameState.soundEnabled) return;

    const sound = sounds[soundName];
    if (sound) {
      sound.currentTime = 0;
      sound.play().catch(() => {});
    }
  }

  function vibrate(duration = 50) {
    if (gameState.vibrationEnabled && navigator.vibrate) {
      navigator.vibrate(duration);
    }
  }

  // ========================================
  // PRELOADER
  // ========================================
  setTimeout(() => {
    $("#preloader").addClass("hidden");
    updateHighScoreDisplay();
  }, 2500);

  // ========================================
  // NAVIGATION
  // ========================================
  function showScreen(screenId) {
    playSound("click");
    $(".screen").addClass("hidden");
    $(screenId).removeClass("hidden");
  }

  // Menu buttons
  $("#play-btn").on("click touchstart", function (e) {
    e.preventDefault();
    startGame();
  });

  $("#levels-btn").on("click touchstart", function (e) {
    e.preventDefault();
    showScreen("#level-screen");
  });

  $("#settings-btn").on("click touchstart", function (e) {
    e.preventDefault();
    showScreen("#settings-screen");
  });

  $("#level-back-btn, #settings-back-btn").on("click touchstart", function (e) {
    e.preventDefault();
    showScreen("#menu-screen");
  });

  // Level selection
  $(".level-card.unlocked").on("click touchstart", function (e) {
    e.preventDefault();
    gameState.currentLevel = $(this).data("level");
    startGame();
  });

  // ========================================
  // SETTINGS
  // ========================================
  $("#sound-toggle").on("change", function () {
    gameState.soundEnabled = $(this).is(":checked");
  });

  $("#music-toggle").on("change", function () {
    gameState.musicEnabled = $(this).is(":checked");
    if (gameState.musicEnabled && gameState.isPlaying) {
      $("#bgm")[0]
        .play()
        .catch(() => {});
    } else {
      $("#bgm")[0].pause();
    }
  });

  $("#vibration-toggle").on("change", function () {
    gameState.vibrationEnabled = $(this).is(":checked");
  });

  $(".diff-btn").on("click touchstart", function (e) {
    e.preventDefault();
    $(".diff-btn").removeClass("active");
    $(this).addClass("active");
    gameState.difficulty = $(this).data("diff");
  });

  // ========================================
  // GAME CONTROLS
  // ========================================
  function startGame() {
    resetGameState();
    showScreen("#game-screen");
    gameState.isPlaying = true;

    // Start background music
    if (gameState.musicEnabled) {
      const bgm = $("#bgm")[0];
      bgm.volume = 0.3;
      bgm.play().catch(() => {});
    }

    // Start game loop
    startGameLoop();
    startTargetSpawner();
  }

  function resetGameState() {
    const settings = difficultySettings[gameState.difficulty];

    gameState.score = 0;
    gameState.combo = 1;
    gameState.maxCombo = 1;
    gameState.ammo = 5;
    gameState.totalAmmo = 30;
    gameState.timeLeft = settings.timeLimit;
    gameState.shotsFired = 0;
    gameState.targetsHit = 0;
    gameState.isPlaying = false;
    gameState.isPaused = false;

    updateUI();
    $("#targets-container").empty();
  }

  function updateUI() {
    $("#score-display").text(gameState.score);
    $("#combo-display").text("x" + gameState.combo);
    $("#timer-display").text(gameState.timeLeft);
    $("#ammo-current").text(gameState.ammo);
    $("#ammo-total").text(gameState.totalAmmo);
    $("#ammo-bar-fill").css(
      "width",
      (gameState.ammo / gameState.maxAmmo) * 100 + "%"
    );

    // Timer warning states
    const timer = $("#timer-display");
    timer.removeClass("warning critical");
    if (gameState.timeLeft <= 10) {
      timer.addClass("critical");
    } else if (gameState.timeLeft <= 20) {
      timer.addClass("warning");
    }
  }

  function updateHighScoreDisplay() {
    $("#menu-high-score").text(gameState.highScore);
  }

  function startGameLoop() {
    gameTimer = setInterval(() => {
      if (gameState.isPaused) return;

      gameState.timeLeft--;
      updateUI();

      if (gameState.timeLeft <= 0) {
        endGame();
      }
    }, 1000);
  }

  function startTargetSpawner() {
    const settings = difficultySettings[gameState.difficulty];

    // Spawn initial targets
    for (let i = 0; i < 3; i++) {
      setTimeout(() => spawnTarget(), i * 300);
    }

    targetSpawner = setInterval(() => {
      if (gameState.isPaused) return;

      const targets = $("#targets-container .target").length;
      if (targets < 5) {
        spawnTarget();
      }
    }, settings.spawnRate);
  }

  function spawnTarget() {
    const settings = difficultySettings[gameState.difficulty];
    const container = $("#targets-container");
    const containerWidth = container.width();
    const containerHeight = container.height();

    // Random position (avoid edges and HUD areas)
    const x = Math.random() * (containerWidth - 100) + 50;
    const y = Math.random() * (containerHeight - 200) + 100;

    // Random target type
    const isEnemy = Math.random() > 0.5;
    const targetClass = isEnemy ? "target enemy" : "target";
    const points = isEnemy ? 100 : 50;

    const target = $(`
            <div class="${targetClass}" data-points="${points}" style="left: ${x}px; top: ${y}px;">
                <div class="target-inner"></div>
            </div>
        `);

    container.append(target);

    // Animate target movement
    animateTarget(target, settings.targetSpeed);

    // Auto-remove after some time
    setTimeout(() => {
      if (!target.hasClass("hit")) {
        target.fadeOut(300, function () {
          $(this).remove();
        });
      }
    }, settings.targetSpeed * 2);
  }

  function animateTarget(target, speed) {
    const container = $("#targets-container");
    const moveTarget = () => {
      if (gameState.isPaused || target.hasClass("hit")) return;

      const newX = Math.random() * (container.width() - 100) + 50;
      const newY = Math.random() * (container.height() - 200) + 100;

      target.animate(
        {
          left: newX,
          top: newY,
        },
        speed,
        "swing",
        moveTarget
      );
    };

    setTimeout(moveTarget, speed / 2);
  }

  // ========================================
  // SHOOTING MECHANICS
  // ========================================
  $("#shoot-btn").on("click touchstart", function (e) {
    e.preventDefault();
    shoot();
  });

  // Tap to shoot on game screen
  $("#game-screen").on("click touchstart", function (e) {
    // Only shoot if tapping on game area (not buttons)
    if ($(e.target).closest(".action-btn, .hud-btn").length === 0) {
      shoot();
    }
  });

  function shoot() {
    if (!gameState.isPlaying || gameState.isPaused) return;

    if (gameState.ammo <= 0) {
      playSound("empty");
      vibrate(20);
      return;
    }

    // Fire!
    gameState.ammo--;
    gameState.shotsFired++;
    playSound("gunshot");
    vibrate(100);

    // Muzzle flash effect
    $("#muzzle-flash").addClass("active");
    setTimeout(() => $("#muzzle-flash").removeClass("active"), 100);

    // Check for hit
    checkHit();
    updateUI();
  }

  function checkHit() {
    const scopeCenter = getScreenCenter();
    const hitRadius = 60; // Tolerance for hit detection
    let hitTarget = null;
    let closestDistance = Infinity;

    $("#targets-container .target").each(function () {
      const target = $(this);
      const targetPos = target.offset();
      const targetCenter = {
        x: targetPos.left + target.width() / 2,
        y: targetPos.top + target.height() / 2,
      };

      const distance = Math.hypot(
        scopeCenter.x - targetCenter.x,
        scopeCenter.y - targetCenter.y
      );

      if (distance < hitRadius && distance < closestDistance) {
        closestDistance = distance;
        hitTarget = target;
      }
    });

    if (hitTarget) {
      hitTargetEffect(hitTarget);
    } else {
      missEffect();
    }
  }

  function getScreenCenter() {
    return {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    };
  }

  function hitTargetEffect(target) {
    const points = parseInt(target.data("points")) * gameState.combo;

    playSound("hit");
    vibrate(150);

    gameState.score += points;
    gameState.targetsHit++;
    gameState.combo = Math.min(gameState.combo + 1, 10);
    gameState.maxCombo = Math.max(gameState.maxCombo, gameState.combo);

    // Reset combo timer
    clearTimeout(comboTimer);
    comboTimer = setTimeout(() => {
      gameState.combo = 1;
      updateUI();
    }, 2000);

    // Visual effects
    target.addClass("hit");
    createHitEffect(target);
    createScorePopup(target, points);

    // Remove target
    setTimeout(() => target.remove(), 300);
    updateUI();
  }

  function createHitEffect(target) {
    const pos = target.offset();
    const effect = $('<div class="hit-effect"></div>').css({
      left: pos.left + target.width() / 2 - 50,
      top: pos.top + target.height() / 2 - 50,
    });

    $("#hit-effects").append(effect);
    setTimeout(() => effect.remove(), 500);
  }

  function createScorePopup(target, points) {
    const pos = target.offset();
    const popup = $(`<div class="score-popup">+${points}</div>`).css({
      left: pos.left + target.width() / 2,
      top: pos.top,
    });

    $("#hit-effects").append(popup);
    setTimeout(() => popup.remove(), 1000);
  }

  function missEffect() {
    playSound("miss");
    gameState.combo = 1;

    // Flash damage overlay briefly
    $("#damage-overlay").addClass("active");
    setTimeout(() => $("#damage-overlay").removeClass("active"), 200);

    updateUI();
  }

  // ========================================
  // RELOAD
  // ========================================
  $("#reload-btn").on("click touchstart", function (e) {
    e.preventDefault();
    reload();
  });

  function reload() {
    if (!gameState.isPlaying || gameState.isPaused) return;
    if (gameState.totalAmmo <= 0 || gameState.ammo >= gameState.maxAmmo) return;

    const btn = $("#reload-btn");
    if (btn.hasClass("reloading")) return;

    playSound("reload");
    vibrate([50, 100, 50]);

    btn.addClass("reloading");

    setTimeout(() => {
      const ammoNeeded = gameState.maxAmmo - gameState.ammo;
      const ammoToReload = Math.min(ammoNeeded, gameState.totalAmmo);

      gameState.ammo += ammoToReload;
      gameState.totalAmmo -= ammoToReload;

      btn.removeClass("reloading");
      updateUI();
    }, 1500);
  }

  // ========================================
  // PAUSE MENU
  // ========================================
  $("#pause-btn").on("click touchstart", function (e) {
    e.preventDefault();
    pauseGame();
  });

  function pauseGame() {
    if (!gameState.isPlaying) return;

    playSound("click");
    gameState.isPaused = true;
    $("#bgm")[0].pause();

    // Update pause stats
    $("#pause-score").text(gameState.score);
    const accuracy =
      gameState.shotsFired > 0
        ? Math.round((gameState.targetsHit / gameState.shotsFired) * 100)
        : 0;
    $("#pause-accuracy").text(accuracy + "%");

    $("#pause-menu").removeClass("hidden");
  }

  $("#resume-btn").on("click touchstart", function (e) {
    e.preventDefault();
    resumeGame();
  });

  function resumeGame() {
    playSound("click");
    gameState.isPaused = false;

    if (gameState.musicEnabled) {
      $("#bgm")[0]
        .play()
        .catch(() => {});
    }

    $("#pause-menu").addClass("hidden");
  }

  $("#restart-btn").on("click touchstart", function (e) {
    e.preventDefault();
    $("#pause-menu").addClass("hidden");
    clearGameTimers();
    startGame();
  });

  $("#quit-btn").on("click touchstart", function (e) {
    e.preventDefault();
    quitToMenu();
  });

  function quitToMenu() {
    clearGameTimers();
    $("#bgm")[0].pause();
    $("#pause-menu").addClass("hidden");
    $("#gameover-screen").addClass("hidden");
    showScreen("#menu-screen");
  }

  // ========================================
  // GAME OVER
  // ========================================
  function endGame() {
    clearGameTimers();
    gameState.isPlaying = false;

    playSound("gameOver");
    $("#bgm")[0].pause();

    // Update high score
    if (gameState.score > gameState.highScore) {
      gameState.highScore = gameState.score;
      localStorage.setItem("sniperHighScore", gameState.highScore);
    }

    // Calculate stats
    const accuracy =
      gameState.shotsFired > 0
        ? Math.round((gameState.targetsHit / gameState.shotsFired) * 100)
        : 0;

    // Determine stars
    const stars = getStarsEarned();

    // Update game over screen
    $("#final-score").text(gameState.score);
    $("#targets-hit").text(gameState.targetsHit);
    $("#shots-fired").text(gameState.shotsFired);
    $("#final-accuracy").text(accuracy + "%");
    $("#high-score").text(gameState.highScore);

    // Update stars
    $(".stars-earned .star").removeClass("earned");
    $(".stars-earned .star").each(function (index) {
      if (index < stars) {
        $(this).addClass("earned");
      }
    });

    // Set title
    $("#gameover-title").text(
      stars >= 2 ? "MISSION COMPLETE" : "MISSION FAILED"
    );

    // Show game over screen
    setTimeout(() => {
      $("#gameover-screen").removeClass("hidden");
    }, 500);
  }

  function getStarsEarned() {
    const accuracy =
      gameState.shotsFired > 0
        ? (gameState.targetsHit / gameState.shotsFired) * 100
        : 0;

    if (gameState.score >= 2000 && accuracy >= 70) return 3;
    if (gameState.score >= 1000 && accuracy >= 50) return 2;
    if (gameState.score >= 500) return 1;
    return 0;
  }

  function clearGameTimers() {
    if (gameTimer) clearInterval(gameTimer);
    if (targetSpawner) clearInterval(targetSpawner);
    if (comboTimer) clearTimeout(comboTimer);

    // Stop all target animations
    $("#targets-container .target").stop(true);
  }

  // Game over buttons
  $("#replay-btn").on("click touchstart", function (e) {
    e.preventDefault();
    $("#gameover-screen").addClass("hidden");
    startGame();
  });

  $("#menu-btn").on("click touchstart", function (e) {
    e.preventDefault();
    quitToMenu();
    updateHighScoreDisplay();
  });

  // ========================================
  // RANGE FINDER UPDATE
  // ========================================
  setInterval(() => {
    if (gameState.isPlaying && !gameState.isPaused) {
      const range = Math.floor(Math.random() * 100) + 100;
      $("#range-display").text(range);
    }
  }, 500);

  // ========================================
  // PREVENT DEFAULT TOUCH BEHAVIORS
  // ========================================
  document.addEventListener(
    "touchmove",
    function (e) {
      if (gameState.isPlaying) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // Prevent double-tap zoom
  let lastTouchEnd = 0;
  document.addEventListener(
    "touchend",
    function (e) {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    false
  );
});
