// ===== Game State =====
const GameState = {
  score: 0,
  hits: 0,
  misses: 0,
  ammo: 6,
  maxAmmo: 6,
  timeLeft: 60,
  combo: 0,
  maxCombo: 0,
  isPlaying: false,
  timerInterval: null,
  targetInterval: null,
  targets: [],
};

// ===== Audio Context for Sound Effects =====
let audioContext = null;

function initAudio() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

// Generate gunshot sound using Web Audio API
function playGunshot() {
  if (!audioContext) return;

  // Create nodes
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();

  // Noise for gunshot effect
  const bufferSize = audioContext.sampleRate * 0.15;
  const buffer = audioContext.createBuffer(
    1,
    bufferSize,
    audioContext.sampleRate
  );
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = audioContext.createBufferSource();
  noise.buffer = buffer;

  // Filter settings
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(3000, audioContext.currentTime);
  filter.frequency.exponentialRampToValueAtTime(
    200,
    audioContext.currentTime + 0.1
  );

  // Gain envelope
  gainNode.gain.setValueAtTime(1, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(
    0.01,
    audioContext.currentTime + 0.15
  );

  // Connect nodes
  noise.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(audioContext.destination);

  // Play
  noise.start(audioContext.currentTime);
  noise.stop(audioContext.currentTime + 0.15);
}

// Generate hit sound
function playHit() {
  if (!audioContext) return;

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = "sine";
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

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + 0.1);
}

// Generate reload sound
function playReload() {
  if (!audioContext) return;

  // Click sound
  const oscillator1 = audioContext.createOscillator();
  const gainNode1 = audioContext.createGain();

  oscillator1.type = "square";
  oscillator1.frequency.setValueAtTime(150, audioContext.currentTime);

  gainNode1.gain.setValueAtTime(0.3, audioContext.currentTime);
  gainNode1.gain.exponentialRampToValueAtTime(
    0.01,
    audioContext.currentTime + 0.05
  );

  oscillator1.connect(gainNode1);
  gainNode1.connect(audioContext.destination);

  oscillator1.start(audioContext.currentTime);
  oscillator1.stop(audioContext.currentTime + 0.05);

  // Slide sound
  setTimeout(() => {
    const oscillator2 = audioContext.createOscillator();
    const gainNode2 = audioContext.createGain();

    oscillator2.type = "sawtooth";
    oscillator2.frequency.setValueAtTime(100, audioContext.currentTime);
    oscillator2.frequency.linearRampToValueAtTime(
      300,
      audioContext.currentTime + 0.15
    );

    gainNode2.gain.setValueAtTime(0.2, audioContext.currentTime);
    gainNode2.gain.exponentialRampToValueAtTime(
      0.01,
      audioContext.currentTime + 0.15
    );

    oscillator2.connect(gainNode2);
    gainNode2.connect(audioContext.destination);

    oscillator2.start(audioContext.currentTime);
    oscillator2.stop(audioContext.currentTime + 0.15);
  }, 100);
}

// Generate empty click sound
function playEmptyClick() {
  if (!audioContext) return;

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = "square";
  oscillator.frequency.setValueAtTime(100, audioContext.currentTime);

  gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(
    0.01,
    audioContext.currentTime + 0.03
  );

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + 0.03);
}

// ===== jQuery Document Ready =====
$(document).ready(function () {
  // ===== Start Game =====
  $("#start-btn").on("click touchstart", function (e) {
    e.preventDefault();
    initAudio();
    startGame();
  });

  // ===== Restart Game =====
  $("#restart-btn").on("click touchstart", function (e) {
    e.preventDefault();
    startGame();
  });

  // ===== Reload Button =====
  $("#reload-btn").on("click touchstart", function (e) {
    e.preventDefault();
    e.stopPropagation();
    reload();
  });

  // ===== Game Area Click/Touch =====
  $("#game-area").on("click touchstart", function (e) {
    if (!GameState.isPlaying) return;
    e.preventDefault();

    // Get touch/click position
    let x, y;
    if (e.type === "touchstart") {
      x = e.originalEvent.touches[0].clientX;
      y = e.originalEvent.touches[0].clientY;
    } else {
      x = e.clientX;
      y = e.clientY;
    }

    shoot(x, y);
  });

  // ===== Prevent context menu =====
  $(document).on("contextmenu", function (e) {
    e.preventDefault();
  });

  // ===== Crosshair for desktop =====
  if (window.matchMedia("(min-width: 768px)").matches) {
    $(document).on("mousemove", function (e) {
      $("#crosshair").css({
        left: e.clientX - 15,
        top: e.clientY - 15,
      });
    });
  }
});

// ===== Start Game Function =====
function startGame() {
  // Reset state
  GameState.score = 0;
  GameState.hits = 0;
  GameState.misses = 0;
  GameState.ammo = GameState.maxAmmo;
  GameState.timeLeft = 60;
  GameState.combo = 0;
  GameState.maxCombo = 0;
  GameState.isPlaying = true;

  // Update UI
  updateScore();
  updateAmmo();
  updateTimer();

  // Clear existing targets
  $(".target").remove();
  $(".bullet-hole").remove();

  // Show game screen
  $("#start-screen").addClass("hidden");
  $("#gameover-screen").addClass("hidden");
  $("#game-screen").removeClass("hidden");
  $("#reload-btn").addClass("hidden");

  // Start timer
  GameState.timerInterval = setInterval(function () {
    GameState.timeLeft--;
    updateTimer();

    if (GameState.timeLeft <= 10) {
      $(".timer-display").addClass("warning");
    }

    if (GameState.timeLeft <= 0) {
      endGame();
    }
  }, 1000);

  // Start spawning targets
  spawnTarget();
  GameState.targetInterval = setInterval(spawnTarget, 1200);
}

// ===== Spawn Target =====
function spawnTarget() {
  if (!GameState.isPlaying) return;

  const gameArea = $("#game-area");
  const areaWidth = gameArea.width();
  const areaHeight = gameArea.height();

  // Random position (with padding)
  const padding = 100;
  const x = Math.random() * (areaWidth - padding * 2) + padding;
  const y = Math.random() * (areaHeight - padding * 2) + padding;

  // Create target
  const targetId = "target-" + Date.now();
  const $target = $("<div>")
    .addClass("target")
    .attr("id", targetId)
    .css({
      left: x - 35,
      top: y - 35,
    })
    .html('<div class="target-inner"></div>');

  gameArea.append($target);

  // Target click/touch handler
  $target.on("click touchstart", function (e) {
    e.preventDefault();
    e.stopPropagation();

    if (!GameState.isPlaying) return;

    let touchX, touchY;
    if (e.type === "touchstart") {
      touchX = e.originalEvent.touches[0].clientX;
      touchY = e.originalEvent.touches[0].clientY;
    } else {
      touchX = e.clientX;
      touchY = e.clientY;
    }

    shoot(touchX, touchY, $(this));
  });

  // Remove target after timeout
  setTimeout(function () {
    if ($("#" + targetId).length && !$("#" + targetId).hasClass("hit")) {
      $("#" + targetId).fadeOut(200, function () {
        $(this).remove();
      });
    }
  }, 2500);
}

// ===== Shoot Function =====
function shoot(x, y, $target = null) {
  if (!GameState.isPlaying) return;

  // Check ammo
  if (GameState.ammo <= 0) {
    playEmptyClick();
    $("#reload-btn").removeClass("hidden");
    return;
  }

  // Use ammo
  GameState.ammo--;
  updateAmmo();

  // Play gunshot
  playGunshot();

  // Muzzle flash effect
  $('<div class="muzzle-flash"></div>')
    .appendTo("body")
    .on("animationend", function () {
      $(this).remove();
    });

  // Check if hit target
  if ($target && !$target.hasClass("hit")) {
    // Hit!
    hitTarget($target, x, y);
  } else {
    // Miss - create bullet hole
    miss(x, y);
  }

  // Show reload button if out of ammo
  if (GameState.ammo <= 0) {
    $("#reload-btn").removeClass("hidden");
  }
}

// ===== Hit Target =====
function hitTarget($target, x, y) {
  $target.addClass("hit");

  // Play hit sound
  playHit();

  // Increase combo
  GameState.combo++;
  if (GameState.combo > GameState.maxCombo) {
    GameState.maxCombo = GameState.combo;
  }

  // Calculate score (base + combo bonus)
  const baseScore = 100;
  const comboBonus = (GameState.combo - 1) * 25;
  const totalScore = baseScore + comboBonus;

  GameState.score += totalScore;
  GameState.hits++;
  updateScore();

  // Score popup
  const $popup = $('<div class="score-popup">+' + totalScore + "</div>").css({
    left: x,
    top: y,
  });
  $("#game-area").append($popup);
  $popup.on("animationend", function () {
    $(this).remove();
  });

  // Combo display
  if (GameState.combo >= 3) {
    showCombo(GameState.combo);
  }

  // Remove target
  setTimeout(function () {
    $target.remove();
  }, 300);
}

// ===== Miss =====
function miss(x, y) {
  GameState.misses++;
  GameState.combo = 0;

  // Create bullet hole
  const $hole = $('<div class="bullet-hole"></div>').css({
    left: x - 7,
    top: y - 7,
  });
  $("#game-area").append($hole);

  // Remove after delay
  setTimeout(function () {
    $hole.fadeOut(500, function () {
      $(this).remove();
    });
  }, 2000);
}

// ===== Show Combo =====
function showCombo(combo) {
  const $combo = $("#combo-display");
  let text = "";

  if (combo >= 10) {
    text = "🔥 UNSTOPPABLE! x" + combo;
  } else if (combo >= 7) {
    text = "⚡ AMAZING! x" + combo;
  } else if (combo >= 5) {
    text = "💥 GREAT! x" + combo;
  } else if (combo >= 3) {
    text = "✨ COMBO x" + combo;
  }

  $("#combo-text").text(text);
  $combo.removeClass("hidden show");

  setTimeout(function () {
    $combo.addClass("show");
  }, 10);

  setTimeout(function () {
    $combo.addClass("hidden").removeClass("show");
  }, 500);
}

// ===== Reload =====
function reload() {
  if (GameState.ammo === GameState.maxAmmo) return;

  playReload();
  GameState.ammo = GameState.maxAmmo;
  updateAmmo();
  $("#reload-btn").addClass("hidden");
}

// ===== Update UI Functions =====
function updateScore() {
  $("#score").text(GameState.score);
}

function updateTimer() {
  $("#timer").text(GameState.timeLeft);
}

function updateAmmo() {
  const bullets = $("#ammo-container .bullet");
  bullets.each(function (index) {
    if (index < GameState.ammo) {
      $(this).addClass("active");
    } else {
      $(this).removeClass("active");
    }
  });
}

// ===== End Game =====
function endGame() {
  GameState.isPlaying = false;

  // Clear intervals
  clearInterval(GameState.timerInterval);
  clearInterval(GameState.targetInterval);

  // Calculate accuracy
  const totalShots = GameState.hits + GameState.misses;
  const accuracy =
    totalShots > 0 ? Math.round((GameState.hits / totalShots) * 100) : 0;

  // Update final stats
  $("#final-score").text(GameState.score);
  $("#final-hits").text(GameState.hits);
  $("#final-misses").text(GameState.misses);
  $("#final-accuracy").text(accuracy + "%");

  // Show game over screen
  $("#game-screen").addClass("hidden");
  $("#gameover-screen").removeClass("hidden");

  // Reset timer warning
  $(".timer-display").removeClass("warning");
}
