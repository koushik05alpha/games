$(document).ready(function () {
  // ===== Game State =====
  const gameState = {
    balance: 0,
    birdsLeft: 5,
    maxBirds: 5,
    isPlaying: false,
    isDragging: false,
    isLaunched: false,

    // Physics
    gravity: 0.4,
    airResistance: 0.99,
    maxPullDistance: 120,
    powerMultiplier: 0.18,

    // Bird state
    birdVelocity: { x: 0, y: 0 },
    birdPosition: { x: 0, y: 0 },

    // Slingshot
    slingshotCenter: { x: 0, y: 0 },
    birdStartPos: { x: 0, y: 0 },
  };

  // ===== DOM Elements =====
  const $bird = $("#bird");
  const $slingshotArea = $("#slingshotArea");
  const $leftBand = $("#leftBand");
  const $rightBand = $("#rightBand");
  const $trajectory = $("#trajectory");
  const $powerIndicator = $("#powerIndicator");
  const $powerBar = $("#powerBar");
  const $powerText = $("#powerText");
  const $balance = $("#balance");
  const $birdsLeft = $("#birdsLeft");
  const $popupOverlay = $("#popupOverlay");
  const $gameOverOverlay = $("#gameOverOverlay");
  const $instructions = $("#instructions");
  const $gameContainer = $("#gameContainer");

  // ===== Basket positions (will be calculated) =====
  let baskets = [];

  // ===== Initialize Game =====
  function initGame() {
    calculatePositions();
    setupBaskets();
    resetBird();
    updateUI();

    $(window).on("resize", function () {
      calculatePositions();
      setupBaskets();
      if (!gameState.isLaunched) {
        resetBird();
      }
    });
  }

  function calculatePositions() {
    const slingshotRect = $slingshotArea[0].getBoundingClientRect();
    const containerRect = $gameContainer[0].getBoundingClientRect();

    // Slingshot center (between the arms)
    gameState.slingshotCenter = {
      x: slingshotRect.left - containerRect.left + slingshotRect.width / 2,
      y: slingshotRect.top - containerRect.top + 40,
    };

    // Bird starting position
    gameState.birdStartPos = {
      x: slingshotRect.left - containerRect.left + 25,
      y: slingshotRect.top - containerRect.top + 10,
    };
  }

  function setupBaskets() {
    baskets = [];
    $(".basket").each(function () {
      const $basket = $(this);
      const rect = this.getBoundingClientRect();
      const containerRect = $gameContainer[0].getBoundingClientRect();

      baskets.push({
        $element: $basket,
        id: $basket.data("id"),
        reward: $basket.data("reward"),
        x: rect.left - containerRect.left,
        y: rect.top - containerRect.top,
        width: rect.width,
        height: rect.height,
      });
    });
  }

  // ===== Reset Bird =====
  function resetBird() {
    gameState.isLaunched = false;
    gameState.isDragging = false;
    gameState.birdVelocity = { x: 0, y: 0 };

    $bird.removeClass("launching angry grabbing");
    $bird.css({
      left: "25px",
      top: "10px",
      transform: "none",
      transition: "left 0.3s ease, top 0.3s ease",
    });

    setTimeout(() => {
      $bird.css("transition", "none");
    }, 300);

    updateBands(gameState.slingshotCenter.x, gameState.slingshotCenter.y);
    $trajectory.empty();
    $powerIndicator.removeClass("active");
  }

  // ===== Update Elastic Bands =====
  function updateBands(birdCenterX, birdCenterY) {
    const slingshotRect = $slingshotArea[0].getBoundingClientRect();
    const containerRect = $gameContainer[0].getBoundingClientRect();

    // Left arm top position
    const leftArmX = slingshotRect.left - containerRect.left + 22;
    const leftArmY = slingshotRect.top - containerRect.top + 5;

    // Right arm top position
    const rightArmX = slingshotRect.left - containerRect.left + 78;
    const rightArmY = slingshotRect.top - containerRect.top + 5;

    // Convert to SVG coordinates (SVG is 300% size and offset)
    const svgOffsetX = slingshotRect.width;
    const svgOffsetY = slingshotRect.height;

    const birdLocalX =
      birdCenterX - (slingshotRect.left - containerRect.left) + svgOffsetX;
    const birdLocalY =
      birdCenterY - (slingshotRect.top - containerRect.top) + svgOffsetY;

    const leftLocalX =
      leftArmX - (slingshotRect.left - containerRect.left) + svgOffsetX;
    const leftLocalY =
      leftArmY - (slingshotRect.top - containerRect.top) + svgOffsetY;

    const rightLocalX =
      rightArmX - (slingshotRect.left - containerRect.left) + svgOffsetX;
    const rightLocalY =
      rightArmY - (slingshotRect.top - containerRect.top) + svgOffsetY;

    $leftBand.attr({
      x1: leftLocalX,
      y1: leftLocalY,
      x2: birdLocalX,
      y2: birdLocalY,
    });

    $rightBand.attr({
      x1: rightLocalX,
      y1: rightLocalY,
      x2: birdLocalX,
      y2: birdLocalY,
    });
  }

  // ===== Mouse/Touch Event Handlers =====
  function getEventPos(e) {
    const touch = e.originalEvent.touches ? e.originalEvent.touches[0] : e;
    const containerRect = $gameContainer[0].getBoundingClientRect();
    return {
      x: (touch.clientX || touch.pageX) - containerRect.left,
      y: (touch.clientY || touch.pageY) - containerRect.top,
    };
  }

  $bird.on("mousedown touchstart", function (e) {
    if (
      !gameState.isPlaying ||
      gameState.isLaunched ||
      gameState.birdsLeft <= 0
    )
      return;
    e.preventDefault();

    gameState.isDragging = true;
    $bird.addClass("grabbing angry");
    $powerIndicator.addClass("active");
  });

  $(document).on("mousemove touchmove", function (e) {
    if (!gameState.isDragging) return;
    e.preventDefault();

    const pos = getEventPos(e);

    // Calculate distance from slingshot center
    const dx = pos.x - gameState.slingshotCenter.x;
    const dy = pos.y - gameState.slingshotCenter.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Limit pull distance
    let limitedX = pos.x;
    let limitedY = pos.y;

    if (distance > gameState.maxPullDistance) {
      const angle = Math.atan2(dy, dx);
      limitedX =
        gameState.slingshotCenter.x +
        Math.cos(angle) * gameState.maxPullDistance;
      limitedY =
        gameState.slingshotCenter.y +
        Math.sin(angle) * gameState.maxPullDistance;
    }

    // Only allow pulling backwards (to the left and down)
    if (limitedX > gameState.slingshotCenter.x) {
      limitedX = gameState.slingshotCenter.x;
    }

    // Update bird position
    const slingshotRect = $slingshotArea[0].getBoundingClientRect();
    const containerRect = $gameContainer[0].getBoundingClientRect();

    const birdX = limitedX - (slingshotRect.left - containerRect.left) - 25;
    const birdY = limitedY - (slingshotRect.top - containerRect.top) - 25;

    $bird.css({
      left: birdX + "px",
      top: birdY + "px",
    });

    // Update bands
    updateBands(limitedX, limitedY);

    // Calculate power
    const pullDistance = Math.sqrt(
      Math.pow(limitedX - gameState.slingshotCenter.x, 2) +
        Math.pow(limitedY - gameState.slingshotCenter.y, 2)
    );
    const power = Math.min(
      100,
      (pullDistance / gameState.maxPullDistance) * 100
    );

    $powerBar.css("height", power + "%");
    $powerText.text(Math.round(power) + "%");

    // Show trajectory
    showTrajectory(limitedX, limitedY, pullDistance);
  });

  $(document).on("mouseup touchend", function (e) {
    if (!gameState.isDragging) return;

    gameState.isDragging = false;
    $bird.removeClass("grabbing");
    $powerIndicator.removeClass("active");

    // Get current bird position
    const slingshotRect = $slingshotArea[0].getBoundingClientRect();
    const containerRect = $gameContainer[0].getBoundingClientRect();

    const birdRect = $bird[0].getBoundingClientRect();
    const birdCenterX = birdRect.left - containerRect.left + birdRect.width / 2;
    const birdCenterY = birdRect.top - containerRect.top + birdRect.height / 2;

    // Calculate velocity
    const dx = gameState.slingshotCenter.x - birdCenterX;
    const dy = gameState.slingshotCenter.y - birdCenterY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 20) {
      // Not enough pull, reset bird
      resetBird();
      return;
    }

    // Launch bird
    launchBird(dx * gameState.powerMultiplier, dy * gameState.powerMultiplier);
  });

  // ===== Show Trajectory =====
  function showTrajectory(startX, startY, pullDistance) {
    $trajectory.empty();

    if (pullDistance < 20) return;

    const dx = gameState.slingshotCenter.x - startX;
    const dy = gameState.slingshotCenter.y - startY;

    let vx = dx * gameState.powerMultiplier;
    let vy = dy * gameState.powerMultiplier;
    let x = startX;
    let y = startY;

    const numDots = 15;
    const timeStep = 3;

    for (let i = 0; i < numDots; i++) {
      x += vx * timeStep;
      vy += gameState.gravity * timeStep;
      y += vy * timeStep;
      vx *= gameState.airResistance;
      vy *= gameState.airResistance;

      if (y > window.innerHeight) break;

      const $dot = $('<div class="trajectory-dot"></div>');
      $dot.css({
        left: x + "px",
        top: y + "px",
        opacity: 1 - i / numDots,
      });
      $trajectory.append($dot);
    }
  }

  // ===== Launch Bird =====
  function launchBird(vx, vy) {
    gameState.isLaunched = true;
    $bird.addClass("launching").removeClass("angry");
    $trajectory.empty();

    // Hide bands
    $leftBand.attr({ x1: 0, y1: 0, x2: 0, y2: 0 });
    $rightBand.attr({ x1: 0, y1: 0, x2: 0, y2: 0 });

    // Get starting position in container coordinates
    const birdRect = $bird[0].getBoundingClientRect();
    const containerRect = $gameContainer[0].getBoundingClientRect();

    gameState.birdPosition = {
      x: birdRect.left - containerRect.left,
      y: birdRect.top - containerRect.top,
    };
    gameState.birdVelocity = { x: vx, y: vy };

    // Remove bird from slingshot and position absolutely in container
    $bird.css({
      position: "fixed",
      left: birdRect.left + "px",
      top: birdRect.top + "px",
    });

    // Start physics loop
    requestAnimationFrame(updateBirdPhysics);
  }

  // ===== Physics Update =====
  function updateBirdPhysics() {
    if (!gameState.isLaunched) return;

    // Apply gravity
    gameState.birdVelocity.y += gameState.gravity;

    // Apply air resistance
    gameState.birdVelocity.x *= gameState.airResistance;
    gameState.birdVelocity.y *= gameState.airResistance;

    // Update position
    gameState.birdPosition.x += gameState.birdVelocity.x;
    gameState.birdPosition.y += gameState.birdVelocity.y;

    // Apply rotation based on velocity
    const angle =
      Math.atan2(gameState.birdVelocity.y, gameState.birdVelocity.x) *
      (180 / Math.PI);

    $bird.css({
      left: gameState.birdPosition.x + "px",
      top: gameState.birdPosition.y + "px",
      transform: "rotate(" + angle + "deg)",
    });

    // Check for basket collision
    const birdRect = $bird[0].getBoundingClientRect();
    const containerRect = $gameContainer[0].getBoundingClientRect();
    const birdCenterX = birdRect.left - containerRect.left + birdRect.width / 2;
    const birdCenterY = birdRect.top - containerRect.top + birdRect.height / 2;

    for (let basket of baskets) {
      // Check if bird center is within basket bounds (with some tolerance)
      const basketCenterX = basket.x + basket.width / 2;
      const basketTop = basket.y + 10; // Slightly below rim
      const basketBottom = basket.y + basket.height;

      if (
        birdCenterX > basket.x &&
        birdCenterX < basket.x + basket.width &&
        birdCenterY > basketTop &&
        birdCenterY < basketBottom
      ) {
        // Hit!
        handleBasketHit(basket);
        return;
      }
    }

    // Check if out of bounds
    if (
      gameState.birdPosition.y > window.innerHeight + 100 ||
      gameState.birdPosition.x > window.innerWidth + 100 ||
      gameState.birdPosition.x < -100
    ) {
      handleMiss();
      return;
    }

    requestAnimationFrame(updateBirdPhysics);
  }

  // ===== Handle Basket Hit =====
  function handleBasketHit(basket) {
    gameState.isLaunched = false;

    // Add reward
    gameState.balance += basket.reward;
    gameState.birdsLeft--;

    // Visual effects
    basket.$element.addClass("hit");
    setTimeout(() => basket.$element.removeClass("hit"), 300);

    showScorePopup(basket.reward, basket.x + basket.width / 2, basket.y);
    createHitParticles(basket.x + basket.width / 2, basket.y + 20);

    // Move bird back to slingshot area for CSS reset
    $bird.css("position", "absolute");

    updateUI();

    // Show result
    setTimeout(() => {
      if (gameState.birdsLeft > 0) {
        showResultPopup(true, basket.reward);
      } else {
        showGameOver();
      }
    }, 500);
  }

  // ===== Handle Miss =====
  function handleMiss() {
    gameState.isLaunched = false;
    gameState.birdsLeft--;

    // Move bird back to slingshot area for CSS reset
    $bird.css("position", "absolute");

    updateUI();

    setTimeout(() => {
      if (gameState.birdsLeft > 0) {
        showResultPopup(false, 0);
      } else {
        showGameOver();
      }
    }, 500);
  }

  // ===== Show Score Popup =====
  function showScorePopup(score, x, y) {
    const $scorePopup = $("#scorePopup");
    $scorePopup.text("+" + score + " 🪙");
    $scorePopup.css({
      left: x + "px",
      top: y + "px",
    });
    $scorePopup.removeClass("show");
    void $scorePopup[0].offsetWidth; // Trigger reflow
    $scorePopup.addClass("show");
  }

  // ===== Create Hit Particles =====
  function createHitParticles(x, y) {
    const $container = $gameContainer;
    const numParticles = 12;

    for (let i = 0; i < numParticles; i++) {
      const $particle = $('<div class="hit-particle"></div>');
      const angle = (i / numParticles) * Math.PI * 2;
      const distance = 50 + Math.random() * 30;

      $particle.css({
        left: x + "px",
        top: y + "px",
        "--tx": Math.cos(angle) * distance + "px",
        "--ty": Math.sin(angle) * distance + "px",
        background: ["#FFD700", "#FFA500", "#FF6B6B", "#2ED573"][
          Math.floor(Math.random() * 4)
        ],
      });

      $container.append($particle);

      setTimeout(() => $particle.remove(), 500);
    }
  }

  // ===== Show Result Popup =====
  function showResultPopup(isWin, reward) {
    const $icon = $("#popupIcon");
    const $title = $("#popupTitle");
    const $message = $("#popupMessage");
    const $popupBirdsLeft = $("#popupBirdsLeft");
    const $popupBalance = $("#popupBalance");

    if (isWin) {
      $icon.text("🎯");
      $title.text("Great Shot!");
      $message.text("You earned " + reward + " coins!");
      $("#popup").addClass("win-popup").removeClass("lose-popup");
    } else {
      $icon.text("😢");
      $title.text("Missed!");
      $message.text("Try again!");
      $("#popup").addClass("lose-popup").removeClass("win-popup");
    }

    $popupBirdsLeft.text(gameState.birdsLeft);
    $popupBalance.text(gameState.balance);

    $popupOverlay.addClass("active");
  }

  // ===== Show Game Over =====
  function showGameOver() {
    $("#finalScore").text(gameState.balance + " 🪙");

    if (gameState.balance >= 100) {
      $("#finalMessage").text("Amazing! You're a pro! 🌟");
    } else if (gameState.balance >= 50) {
      $("#finalMessage").text("Good job! Keep practicing! 👏");
    } else if (gameState.balance > 0) {
      $("#finalMessage").text("Not bad! Try again! 💪");
    } else {
      $("#finalMessage").text("Better luck next time! 🍀");
    }

    $gameOverOverlay.addClass("active");
  }

  // ===== Update UI =====
  function updateUI() {
    $balance.text(gameState.balance);
    $birdsLeft.text(gameState.birdsLeft);
  }

  // ===== Event Handlers =====
  $("#startBtn").on("click", function () {
    $instructions.addClass("hidden");
    gameState.isPlaying = true;
    resetBird();
  });

  $("#continueBtn").on("click", function () {
    $popupOverlay.removeClass("active");
    resetBird();
  });

  $("#restartBtn").on("click", function () {
    $gameOverOverlay.removeClass("active");
    gameState.balance = 0;
    gameState.birdsLeft = gameState.maxBirds;
    updateUI();
    resetBird();
  });

  // ===== Prevent default touch behavior =====
  document.addEventListener(
    "touchmove",
    function (e) {
      if (gameState.isDragging) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // ===== Initialize =====
  initGame();
});
