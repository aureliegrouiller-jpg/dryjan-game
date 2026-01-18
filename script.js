/* ===========================================
   SOBER KNIGHT: VEGANUARY VENGEANCE
   Gotham Rooftop Runner - Continuous Edition
   =========================================== */

// ===========================================
// CONFIGURATION - Tweak these values!
// ===========================================

const CONFIG = {
    // Canvas dimensions
    CANVAS_WIDTH: 780,
    CANVAS_HEIGHT: 300,

    // Player settings
    PLAYER_X: 100,             // Player horizontal position (fixed)
    PLAYER_WIDTH: 35,          // Player hitbox width
    PLAYER_HEIGHT: 50,         // Player hitbox height
    JUMP_FORCE: 15,            // Initial jump strength (TWEAK THIS)
    GRAVITY: 0.65,             // Normal gravity (TWEAK THIS)

    // Advanced jump controls
    BOOST_FORCE: 3.5,          // Additional upward force per Up press in air
    MAX_VELOCITY_Y: 18,        // Maximum upward velocity (height cap)
    FAST_FALL_FORCE: 4,        // Downward force per Down press
    MAX_FALL_VELOCITY: -20,    // Maximum downward velocity (fall cap)
    BOOST_COOLDOWN: 80,        // Milliseconds between boost inputs

    // Rooftop settings (continuous, varying heights)
    ROOFTOP_SEGMENT_WIDTH: 120, // Width of each rooftop segment
    ROOFTOP_MIN_HEIGHT: 40,     // Minimum rooftop height from bottom
    ROOFTOP_MAX_HEIGHT: 100,    // Maximum rooftop height from bottom
    ROOFTOP_BASE_Y: 250,        // Base Y position (bottom of screen area)

    // Parallax scroll speeds (pixels per frame)
    SCROLL_SPEED: 4,           // Base scroll speed (TWEAK THIS)
    PARALLAX_SKY: 0.2,         // Skyline speed multiplier
    PARALLAX_MID: 0.5,         // Mid buildings speed multiplier

    // Item settings
    ITEM_SPAWN_RATE_START: 1400,   // Initial spawn rate (ms) - slower at start
    ITEM_SPAWN_RATE_END: 600,      // Final spawn rate (ms) - faster near end
    ITEM_SPEED_VARIANCE: 1.5,      // Speed variation for items

    // Scoring
    START_SCORE: 0,            // Starting score (start at 0!)
    POINTS_GOOD: 1,            // Points for good items (+1)
    POINTS_BAD: -1,            // Points for bad items (-1)

    // Timer
    GAME_DURATION: 60,         // Game duration in seconds

    // Animation
    RUN_CYCLE_SPEED: 100,      // Milliseconds per run animation frame
};

// Item types
const ITEMS = {
    good: [
        { emoji: '💧', name: 'water' },
        { emoji: '🥕', name: 'carrot' },
    ],
    bad: [
        { emoji: '🍗', name: 'wings' },
        { emoji: '🥂', name: 'champagne' },
    ]
};

// ===========================================
// GAME STATE
// ===========================================

const gameState = {
    isIntro: true,
    isRunning: false,
    isGameOver: false,
    score: CONFIG.START_SCORE,
    bestScore: 0,

    // Timer
    timeRemaining: CONFIG.GAME_DURATION,
    timerInterval: null,

    // Player physics
    playerY: 0,                // Y position above current rooftop
    velocityY: 0,
    isOnGround: true,
    currentRooftopHeight: 60,  // Height of rooftop player is on

    // Advanced jump state
    lastBoostTime: 0,          // Cooldown tracking for boost
    lastFastFallTime: 0,       // Cooldown tracking for fast fall
    isFastFalling: false,      // Currently fast falling?

    // Scrolling
    currentSpeed: CONFIG.SCROLL_SPEED,

    // Rooftops (continuous segments)
    rooftopSegments: [],

    // Items
    items: [],
    lastItemSpawn: 0,
    consecutiveGoodItems: 0,   // Track good items in a row (max 2)

    // Parallax positions
    skylineOffset: 0,
    midBuildingsOffset: 0,

    // Flying bats
    bats: [],

    // Animation
    runFrame: 0,
    lastFrameTime: 0,

    // Particles
    particles: [],
};

// ===========================================
// DOM ELEMENTS
// ===========================================

const elements = {
    canvas: document.getElementById('game-canvas'),
    scoreDisplay: document.getElementById('score'),
    bestScoreDisplay: document.getElementById('best-score'),
    timerDisplay: document.getElementById('timer'),
    introScreen: document.getElementById('intro-screen'),
    gameOverLose: document.getElementById('game-over-lose'),
    gameWin: document.getElementById('game-win'),
    itemsContainer: document.getElementById('items-container'),
    particlesContainer: document.getElementById('particles-container'),
    transformBruce: document.getElementById('transform-bruce'),
    transformBatman: document.getElementById('transform-batman'),
    finalScores: document.querySelectorAll('.final-score'),
};

let ctx; // Canvas context

// ===========================================
// INITIALIZATION
// ===========================================

function init() {
    console.log('🦇 SOBER KNIGHT: VEGANUARY VENGEANCE - Continuous Rooftops');

    // Set up canvas
    elements.canvas.width = CONFIG.CANVAS_WIDTH;
    elements.canvas.height = CONFIG.CANVAS_HEIGHT;
    ctx = elements.canvas.getContext('2d');

    // Load best score
    const savedBest = localStorage.getItem('soberKnightBestScore');
    if (savedBest) {
        gameState.bestScore = parseInt(savedBest);
        elements.bestScoreDisplay.textContent = gameState.bestScore;
    }

    // Initialize bats
    initBats();

    // Set up controls
    setupControls();

    // Draw initial frame
    drawFrame();
}

function initBats() {
    gameState.bats = [];
    for (let i = 0; i < 5; i++) {
        gameState.bats.push({
            x: Math.random() * CONFIG.CANVAS_WIDTH,
            y: 30 + Math.random() * 60,
            speed: 0.5 + Math.random() * 1,
            wingPhase: Math.random() * Math.PI * 2,
        });
    }
}

// ===========================================
// CONTROLS - Advanced Jump System
// ===========================================

function setupControls() {
    // Keyboard controls
    document.addEventListener('keydown', (event) => {
        if (event.code === 'Space' || event.code === 'ArrowUp') {
            event.preventDefault();
            handleJumpAction();
        } else if (event.code === 'ArrowDown') {
            event.preventDefault();
            handleFastFallAction();
        }
    });

    // Mouse/touch - jump
    document.addEventListener('click', handleJumpAction);
    document.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handleJumpAction();
    });
}

function handleJumpAction() {
    if (gameState.isIntro) {
        startGame();
    } else if (gameState.isGameOver) {
        restartGame();
    } else if (gameState.isRunning) {
        jumpOrBoost();
    }
}

function handleFastFallAction() {
    if (gameState.isRunning && !gameState.isOnGround) {
        fastFall();
    }
}

// ===========================================
// GAME FLOW
// ===========================================

function startGame() {
    gameState.isIntro = false;
    elements.introScreen.classList.add('hidden');

    // Initialize game state
    gameState.isRunning = true;
    gameState.isGameOver = false;
    gameState.score = CONFIG.START_SCORE;
    gameState.playerY = 0;
    gameState.velocityY = 0;
    gameState.isOnGround = true;
    gameState.currentSpeed = CONFIG.SCROLL_SPEED;
    gameState.timeRemaining = CONFIG.GAME_DURATION;
    gameState.runFrame = 0;

    // Initialize rooftops
    initRooftops();

    // Clear items and particles
    gameState.items = [];
    gameState.particles = [];
    gameState.consecutiveGoodItems = 0;
    elements.itemsContainer.innerHTML = '';
    elements.particlesContainer.innerHTML = '';

    // Update displays
    elements.scoreDisplay.textContent = gameState.score;
    elements.timerDisplay.textContent = gameState.timeRemaining;
    elements.timerDisplay.classList.remove('warning');

    // Start timer
    startTimer();

    // Start game loop
    gameLoop();
}

function restartGame() {
    // Hide all game over screens
    elements.gameOverLose.classList.add('hidden');
    elements.gameWin.classList.add('hidden');

    // Reset transformation
    elements.transformBruce.classList.remove('hidden');
    elements.transformBatman.classList.add('hidden');

    startGame();
}

function startTimer() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
    }

    gameState.timerInterval = setInterval(() => {
        if (!gameState.isRunning) return;

        gameState.timeRemaining--;
        elements.timerDisplay.textContent = gameState.timeRemaining;

        // Warning when time is low
        if (gameState.timeRemaining <= 10) {
            elements.timerDisplay.classList.add('warning');
        }

        // Time's up!
        if (gameState.timeRemaining <= 0) {
            clearInterval(gameState.timerInterval);
            endGame();
        }
    }, 1000);
}

function endGame() {
    gameState.isRunning = false;
    gameState.isGameOver = true;

    // Update best score
    if (gameState.score > gameState.bestScore) {
        gameState.bestScore = gameState.score;
        localStorage.setItem('soberKnightBestScore', gameState.bestScore);
        elements.bestScoreDisplay.textContent = gameState.bestScore;
    }

    // Update final scores on all screens
    elements.finalScores.forEach(el => {
        el.textContent = gameState.score;
    });

    // Determine win or lose
    if (gameState.score > 0) {
        showWinScreen();
    } else {
        elements.gameOverLose.classList.remove('hidden');
    }
}

function showWinScreen() {
    elements.gameWin.classList.remove('hidden');

    // Animate transformation after a delay
    setTimeout(() => {
        elements.transformBruce.classList.add('hidden');
        elements.transformBatman.classList.remove('hidden');
    }, 500);
}

// ===========================================
// ROOFTOP GENERATION (Continuous)
// ===========================================

function initRooftops() {
    gameState.rooftopSegments = [];

    // Create initial rooftop segments to fill screen
    let x = 0;
    let currentHeight = 60; // Start at middle height

    while (x < CONFIG.CANVAS_WIDTH + CONFIG.ROOFTOP_SEGMENT_WIDTH * 2) {
        // Vary height slightly from previous segment (smooth transitions)
        const heightChange = (Math.random() - 0.5) * 30;
        currentHeight = Math.max(
            CONFIG.ROOFTOP_MIN_HEIGHT,
            Math.min(CONFIG.ROOFTOP_MAX_HEIGHT, currentHeight + heightChange)
        );

        gameState.rooftopSegments.push({
            x: x,
            width: CONFIG.ROOFTOP_SEGMENT_WIDTH,
            height: currentHeight,
            hasAC: Math.random() > 0.7,
            hasDoor: Math.random() > 0.8,
            hasRat: Math.random() > 0.85,
            ratX: Math.random() * (CONFIG.ROOFTOP_SEGMENT_WIDTH - 30),
            ratDir: Math.random() > 0.5 ? 1 : -1,
        });

        x += CONFIG.ROOFTOP_SEGMENT_WIDTH;
    }

    // Set player's initial rooftop height
    gameState.currentRooftopHeight = gameState.rooftopSegments[1].height;
}

function updateRooftops() {
    // Move all segments
    gameState.rooftopSegments.forEach(seg => {
        seg.x -= gameState.currentSpeed;

        // Animate rats
        if (seg.hasRat) {
            seg.ratX += seg.ratDir * 0.5;
            if (seg.ratX <= 0 || seg.ratX >= seg.width - 30) {
                seg.ratDir *= -1;
            }
        }
    });

    // Remove off-screen segments and add new ones
    if (gameState.rooftopSegments[0] && gameState.rooftopSegments[0].x + gameState.rooftopSegments[0].width < 0) {
        gameState.rooftopSegments.shift();

        // Add new segment at the end
        const lastSeg = gameState.rooftopSegments[gameState.rooftopSegments.length - 1];
        const heightChange = (Math.random() - 0.5) * 30;
        const newHeight = Math.max(
            CONFIG.ROOFTOP_MIN_HEIGHT,
            Math.min(CONFIG.ROOFTOP_MAX_HEIGHT, lastSeg.height + heightChange)
        );

        gameState.rooftopSegments.push({
            x: lastSeg.x + lastSeg.width,
            width: CONFIG.ROOFTOP_SEGMENT_WIDTH,
            height: newHeight,
            hasAC: Math.random() > 0.7,
            hasDoor: Math.random() > 0.8,
            hasRat: Math.random() > 0.85,
            ratX: Math.random() * (CONFIG.ROOFTOP_SEGMENT_WIDTH - 30),
            ratDir: Math.random() > 0.5 ? 1 : -1,
        });
    }

    // Find which rooftop segment player is on
    for (const seg of gameState.rooftopSegments) {
        if (CONFIG.PLAYER_X >= seg.x && CONFIG.PLAYER_X < seg.x + seg.width) {
            gameState.currentRooftopHeight = seg.height;
            break;
        }
    }
}

// ===========================================
// PLAYER PHYSICS - Advanced Jump System
// ===========================================

function jumpOrBoost() {
    const now = Date.now();

    if (gameState.isOnGround) {
        // Initial jump from ground
        gameState.velocityY = CONFIG.JUMP_FORCE;
        gameState.isOnGround = false;
        gameState.isFastFalling = false;
        gameState.lastBoostTime = now;
    } else {
        // Mid-air boost (with cooldown)
        if (now - gameState.lastBoostTime >= CONFIG.BOOST_COOLDOWN) {
            // Add upward boost, capped at max velocity
            gameState.velocityY = Math.min(
                gameState.velocityY + CONFIG.BOOST_FORCE,
                CONFIG.MAX_VELOCITY_Y
            );
            gameState.isFastFalling = false; // Cancel fast fall
            gameState.lastBoostTime = now;
        }
    }
}

function fastFall() {
    const now = Date.now();

    // Fast fall with cooldown for multiple presses
    if (now - gameState.lastFastFallTime >= CONFIG.BOOST_COOLDOWN) {
        // Add downward force, capped at max fall velocity
        gameState.velocityY = Math.max(
            gameState.velocityY - CONFIG.FAST_FALL_FORCE,
            CONFIG.MAX_FALL_VELOCITY
        );
        gameState.isFastFalling = true;
        gameState.lastFastFallTime = now;
    }
}

function updatePlayer() {
    // Apply gravity (slightly stronger during fast fall for responsiveness)
    const gravityMult = gameState.isFastFalling ? 1.3 : 1;
    gameState.velocityY -= CONFIG.GRAVITY * gravityMult;

    // Cap falling velocity
    if (gameState.velocityY < CONFIG.MAX_FALL_VELOCITY) {
        gameState.velocityY = CONFIG.MAX_FALL_VELOCITY;
    }

    // Update position
    gameState.playerY += gameState.velocityY;

    // Ground collision (continuous rooftop)
    if (gameState.playerY <= 0) {
        gameState.playerY = 0;
        gameState.velocityY = 0;
        gameState.isOnGround = true;
        gameState.isFastFalling = false;
    }

    // Update run animation frame
    const now = Date.now();
    if (now - gameState.lastFrameTime > CONFIG.RUN_CYCLE_SPEED) {
        gameState.runFrame = (gameState.runFrame + 1) % 4;
        gameState.lastFrameTime = now;
    }
}

// ===========================================
// ITEMS - Strategic Spawning
// ===========================================

function getSpawnRate() {
    // Spawn rate decreases (faster spawning) as time runs out
    const timeProgress = 1 - (gameState.timeRemaining / CONFIG.GAME_DURATION);
    const rate = CONFIG.ITEM_SPAWN_RATE_START -
        (CONFIG.ITEM_SPAWN_RATE_START - CONFIG.ITEM_SPAWN_RATE_END) * timeProgress;
    return rate;
}

function shouldSpawnGoodItem() {
    // Never more than 2 good items in a row
    if (gameState.consecutiveGoodItems >= 2) {
        return false; // Force a bad item
    }

    // Base 45% chance for good items (slightly harder)
    // Patterns like: good-good-bad, good-bad-good, bad-good-bad
    const baseChance = 0.45;

    // Slightly reduce good chance if we just had one good item
    const adjustedChance = gameState.consecutiveGoodItems === 1 ? 0.35 : baseChance;

    return Math.random() < adjustedChance;
}

function spawnItem() {
    const now = Date.now();
    const currentSpawnRate = getSpawnRate();

    if (now - gameState.lastItemSpawn < currentSpawnRate) return;

    gameState.lastItemSpawn = now;

    // Strategic good/bad selection
    const isGood = shouldSpawnGoodItem();

    // Update consecutive good items counter
    if (isGood) {
        gameState.consecutiveGoodItems++;
    } else {
        gameState.consecutiveGoodItems = 0; // Reset on bad item
    }

    const itemList = isGood ? ITEMS.good : ITEMS.bad;
    const itemData = itemList[Math.floor(Math.random() * itemList.length)];

    // Vary heights strategically
    // Good items: mix of easy (low) and challenging (high) positions
    // Bad items: often at tricky heights requiring jump decisions
    let heightOffset;
    if (isGood) {
        // Good items: 70% ground level, 30% jumping height
        heightOffset = Math.random() < 0.7 ?
            (15 + Math.random() * 25) :  // Ground level (easy to grab)
            (50 + Math.random() * 40);   // Jump height (reward skilled players)
    } else {
        // Bad items: varied heights to force decisions
        // 40% ground (must jump over), 30% mid (risky), 30% high (safe to run under)
        const roll = Math.random();
        if (roll < 0.4) {
            heightOffset = 10 + Math.random() * 20;    // Ground level - jump over!
        } else if (roll < 0.7) {
            heightOffset = 30 + Math.random() * 30;    // Mid height - tricky
        } else {
            heightOffset = 70 + Math.random() * 30;    // High - can run under
        }
    }

    const spawnY = CONFIG.ROOFTOP_BASE_Y - gameState.currentRooftopHeight - heightOffset;

    // Add slight speed variance to items
    const speedVariance = 1 + (Math.random() - 0.5) * CONFIG.ITEM_SPEED_VARIANCE * 0.3;

    const item = {
        x: CONFIG.CANVAS_WIDTH + 20,
        y: spawnY,
        emoji: itemData.emoji,
        isGood: isGood,
        collected: false,
        speedMult: speedVariance, // Individual speed multiplier
    };

    gameState.items.push(item);

    // Create DOM element
    const el = document.createElement('div');
    el.className = `item ${isGood ? 'item-good' : 'item-bad'}`;
    el.textContent = item.emoji;
    el.style.left = item.x + 'px';
    el.style.top = item.y + 'px';
    item.element = el;
    elements.itemsContainer.appendChild(el);
}

function updateItems() {
    const playerLeft = CONFIG.PLAYER_X;
    const playerRight = CONFIG.PLAYER_X + CONFIG.PLAYER_WIDTH;
    const playerTop = CONFIG.ROOFTOP_BASE_Y - gameState.currentRooftopHeight - gameState.playerY - CONFIG.PLAYER_HEIGHT;
    const playerBottom = CONFIG.ROOFTOP_BASE_Y - gameState.currentRooftopHeight - gameState.playerY;

    for (let i = gameState.items.length - 1; i >= 0; i--) {
        const item = gameState.items[i];

        // Move with scroll (use individual speed multiplier)
        const itemSpeed = gameState.currentSpeed * (item.speedMult || 1);
        item.x -= itemSpeed;
        item.element.style.left = item.x + 'px';

        // Remove if off screen
        if (item.x < -50) {
            item.element.remove();
            gameState.items.splice(i, 1);
            continue;
        }

        // Check collision with player
        if (!item.collected) {
            const itemLeft = item.x;
            const itemRight = item.x + 35;
            const itemTop = item.y;
            const itemBottom = item.y + 35;

            if (playerRight > itemLeft && playerLeft < itemRight &&
                playerBottom > itemTop && playerTop < itemBottom) {

                item.collected = true;
                item.element.style.display = 'none';

                // Update score and spawn particle
                if (item.isGood) {
                    gameState.score += CONFIG.POINTS_GOOD;
                    spawnScoreParticle(item.x, item.y, '+1', true);
                } else {
                    gameState.score += CONFIG.POINTS_BAD;
                    spawnScoreParticle(item.x, item.y, '-1', false);
                }

                elements.scoreDisplay.textContent = gameState.score;
            }
        }
    }
}

// ===========================================
// SCORE PARTICLES
// ===========================================

function spawnScoreParticle(x, y, text, isPositive) {
    const particle = document.createElement('div');
    particle.className = `score-particle ${isPositive ? 'positive' : 'negative'}`;
    particle.textContent = text;
    particle.style.left = x + 'px';
    particle.style.top = y + 'px';

    elements.particlesContainer.appendChild(particle);

    // Remove after animation
    setTimeout(() => {
        particle.remove();
    }, 1000);
}

// ===========================================
// CANVAS DRAWING
// ===========================================

function drawFrame() {
    // Clear canvas
    ctx.fillStyle = '#0a0a18';
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    // Draw layers back to front
    drawSkyline();
    drawMidBuildings();
    drawMoon();
    drawBats();
    drawRooftops();
    drawPlayer();
}

function drawSkyline() {
    // Update parallax
    if (gameState.isRunning) {
        gameState.skylineOffset -= gameState.currentSpeed * CONFIG.PARALLAX_SKY;
        if (gameState.skylineOffset <= -400) gameState.skylineOffset = 0;
    }

    // Draw distant buildings silhouette
    ctx.fillStyle = '#12121f';

    const buildings = [
        { x: 0, w: 60, h: 120 },
        { x: 70, w: 40, h: 80 },
        { x: 120, w: 80, h: 150 },
        { x: 210, w: 50, h: 100 },
        { x: 270, w: 70, h: 130 },
        { x: 350, w: 45, h: 90 },
        { x: 400, w: 90, h: 160 },
    ];

    for (let offset = 0; offset < 2; offset++) {
        buildings.forEach(b => {
            const x = b.x + gameState.skylineOffset + offset * 500;
            if (x > -100 && x < CONFIG.CANVAS_WIDTH + 100) {
                ctx.fillRect(x, 150 - b.h, b.w, b.h + 50);

                // Windows (stable, not flickering)
                ctx.fillStyle = 'rgba(255, 200, 100, 0.3)';
                for (let wy = 160 - b.h; wy < 150; wy += 15) {
                    for (let wx = x + 5; wx < x + b.w - 5; wx += 12) {
                        const windowOn = ((Math.floor(wx) + Math.floor(wy)) % 3) !== 0;
                        if (windowOn) {
                            ctx.fillRect(wx, wy, 6, 8);
                        }
                    }
                }
                ctx.fillStyle = '#12121f';
            }
        });
    }

    // Stars
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 30; i++) {
        const x = (i * 73 + gameState.skylineOffset * 0.1) % CONFIG.CANVAS_WIDTH;
        const y = (i * 37) % 100 + 10;
        ctx.fillRect(x, y, 1, 1);
    }
}

function drawMidBuildings() {
    // Update parallax
    if (gameState.isRunning) {
        gameState.midBuildingsOffset -= gameState.currentSpeed * CONFIG.PARALLAX_MID;
        if (gameState.midBuildingsOffset <= -600) gameState.midBuildingsOffset = 0;
    }

    ctx.fillStyle = '#1a1a2e';

    const midBuildings = [
        { x: 0, w: 100, h: 100 },
        { x: 130, w: 70, h: 70 },
        { x: 220, w: 120, h: 120 },
        { x: 360, w: 80, h: 85 },
        { x: 460, w: 110, h: 110 },
        { x: 590, w: 60, h: 75 },
    ];

    for (let offset = 0; offset < 2; offset++) {
        midBuildings.forEach(b => {
            const x = b.x + gameState.midBuildingsOffset + offset * 700;
            if (x > -150 && x < CONFIG.CANVAS_WIDTH + 150) {
                ctx.fillRect(x, 200 - b.h, b.w, b.h + 100);

                // Windows
                ctx.fillStyle = 'rgba(255, 220, 150, 0.5)';
                for (let wy = 210 - b.h; wy < 200; wy += 12) {
                    for (let wx = x + 8; wx < x + b.w - 8; wx += 15) {
                        const windowOn = ((Math.floor(wx) + Math.floor(wy)) % 2) !== 0;
                        if (windowOn) {
                            ctx.fillRect(wx, wy, 8, 6);
                        }
                    }
                }
                ctx.fillStyle = '#1a1a2e';
            }
        });
    }
}

function drawMoon() {
    ctx.fillStyle = '#ffffcc';
    ctx.beginPath();
    ctx.arc(650, 50, 35, 0, Math.PI * 2);
    ctx.fill();

    const gradient = ctx.createRadialGradient(650, 50, 35, 650, 50, 80);
    gradient.addColorStop(0, 'rgba(255, 255, 200, 0.3)');
    gradient.addColorStop(1, 'rgba(255, 255, 200, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(650, 50, 80, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(200, 200, 150, 0.5)';
    ctx.beginPath();
    ctx.arc(640, 45, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(660, 60, 5, 0, Math.PI * 2);
    ctx.fill();
}

function drawBats() {
    ctx.fillStyle = '#000';

    gameState.bats.forEach(bat => {
        if (gameState.isRunning) {
            bat.x -= bat.speed + gameState.currentSpeed * 0.3;
            bat.wingPhase += 0.2;

            if (bat.x < -20) {
                bat.x = CONFIG.CANVAS_WIDTH + 20;
                bat.y = 30 + Math.random() * 60;
            }
        }

        ctx.beginPath();
        ctx.ellipse(bat.x, bat.y, 4, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        const wingY = Math.sin(bat.wingPhase) * 4;
        ctx.beginPath();
        ctx.moveTo(bat.x - 3, bat.y);
        ctx.quadraticCurveTo(bat.x - 10, bat.y - 5 + wingY, bat.x - 12, bat.y + wingY);
        ctx.quadraticCurveTo(bat.x - 8, bat.y + 2, bat.x - 3, bat.y);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(bat.x + 3, bat.y);
        ctx.quadraticCurveTo(bat.x + 10, bat.y - 5 + wingY, bat.x + 12, bat.y + wingY);
        ctx.quadraticCurveTo(bat.x + 8, bat.y + 2, bat.x + 3, bat.y);
        ctx.fill();
    });
}

function drawRooftops() {
    // Draw continuous rooftop
    gameState.rooftopSegments.forEach((seg, index) => {
        const roofY = CONFIG.ROOFTOP_BASE_Y - seg.height;

        // Main rooftop surface
        ctx.fillStyle = '#2a2a3a';
        ctx.fillRect(seg.x, roofY, seg.width + 1, seg.height + 50); // +1 to prevent gaps

        // Rooftop edge/lip
        ctx.fillStyle = '#3a3a4a';
        ctx.fillRect(seg.x, roofY, seg.width + 1, 6);

        // Transition slopes between different height segments
        if (index > 0) {
            const prevSeg = gameState.rooftopSegments[index - 1];
            const prevRoofY = CONFIG.ROOFTOP_BASE_Y - prevSeg.height;

            if (Math.abs(seg.height - prevSeg.height) > 5) {
                // Draw connecting slope
                ctx.fillStyle = '#2a2a3a';
                ctx.beginPath();
                ctx.moveTo(seg.x, prevRoofY);
                ctx.lineTo(seg.x, roofY);
                ctx.lineTo(seg.x + 10, roofY);
                ctx.lineTo(seg.x + 10, prevRoofY);
                ctx.closePath();
                ctx.fill();
            }
        }

        // AC Unit
        if (seg.hasAC && seg.x > 0 && seg.x < CONFIG.CANVAS_WIDTH) {
            ctx.fillStyle = '#4a4a5a';
            ctx.fillRect(seg.x + seg.width - 45, roofY - 22, 32, 22);
            ctx.fillStyle = '#3a3a4a';
            for (let i = 0; i < 4; i++) {
                ctx.fillRect(seg.x + seg.width - 42 + i * 7, roofY - 15, 4, 12);
            }
        }

        // Door
        if (seg.hasDoor && seg.x > 0 && seg.x < CONFIG.CANVAS_WIDTH) {
            ctx.fillStyle = '#4a3a3a';
            ctx.fillRect(seg.x + 25, roofY - 35, 22, 35);
            ctx.fillStyle = '#ffcc00';
            ctx.fillRect(seg.x + 42, roofY - 18, 3, 3);
        }

        // Rat
        if (seg.hasRat && seg.x > 0 && seg.x < CONFIG.CANVAS_WIDTH) {
            const ratX = seg.x + seg.ratX;
            ctx.fillStyle = '#555';
            ctx.beginPath();
            ctx.ellipse(ratX + 8, roofY - 4, 8, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(ratX + (seg.ratDir > 0 ? 18 : -2), roofY - 5, 5, 4, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#555';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(ratX + (seg.ratDir > 0 ? 0 : 16), roofY - 4);
            ctx.quadraticCurveTo(ratX + (seg.ratDir > 0 ? -10 : 26), roofY - 10, ratX + (seg.ratDir > 0 ? -15 : 31), roofY - 5);
            ctx.stroke();

            ctx.fillStyle = '#f00';
            ctx.fillRect(ratX + (seg.ratDir > 0 ? 20 : 1), roofY - 7, 2, 2);
        }
    });
}

function drawPlayer() {
    const roofY = CONFIG.ROOFTOP_BASE_Y - gameState.currentRooftopHeight;
    const playerX = CONFIG.PLAYER_X;
    const playerY = roofY - gameState.playerY - CONFIG.PLAYER_HEIGHT;

    // Run animation frames (0-3)
    const frame = gameState.runFrame;

    // Body lean forward when running
    const bodyLean = gameState.isOnGround ? 0.15 : 0;

    ctx.save();
    ctx.translate(playerX + CONFIG.PLAYER_WIDTH / 2, playerY + CONFIG.PLAYER_HEIGHT);

    // Apply body lean
    if (bodyLean > 0) {
        ctx.rotate(bodyLean);
    }

    ctx.translate(-(CONFIG.PLAYER_WIDTH / 2), -CONFIG.PLAYER_HEIGHT);

    // === LEGS (pumping animation) ===
    ctx.fillStyle = '#1a1a1a'; // Black pants

    if (gameState.isOnGround) {
        // Running leg positions based on frame
        const legPositions = [
            { left: { x: 8, y: 32, h: 18 }, right: { x: 20, y: 35, h: 15 } },  // Frame 0
            { left: { x: 12, y: 33, h: 17 }, right: { x: 18, y: 33, h: 17 } }, // Frame 1
            { left: { x: 20, y: 35, h: 15 }, right: { x: 8, y: 32, h: 18 } },  // Frame 2
            { left: { x: 18, y: 33, h: 17 }, right: { x: 12, y: 33, h: 17 } }, // Frame 3
        ];

        const pos = legPositions[frame];
        // Left leg
        ctx.fillRect(pos.left.x, pos.left.y, 7, pos.left.h);
        // Right leg
        ctx.fillRect(pos.right.x, pos.right.y, 7, pos.right.h);
    } else {
        // Jumping - legs tucked
        ctx.fillRect(10, 35, 7, 12);
        ctx.fillRect(18, 35, 7, 12);
    }

    // === BODY (tuxedo) ===
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(6, 18, 23, 18);

    // White shirt front
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 20, 9, 14);

    // Shirt buttons
    ctx.fillStyle = '#cccccc';
    ctx.fillRect(16, 23, 3, 2);
    ctx.fillRect(16, 28, 3, 2);

    // Tuxedo lapels
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath();
    ctx.moveTo(6, 18);
    ctx.lineTo(13, 20);
    ctx.lineTo(13, 34);
    ctx.lineTo(6, 36);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(29, 18);
    ctx.lineTo(22, 20);
    ctx.lineTo(22, 34);
    ctx.lineTo(29, 36);
    ctx.closePath();
    ctx.fill();

    // Bowtie
    ctx.fillStyle = '#ffcc00';
    ctx.beginPath();
    ctx.moveTo(13, 19);
    ctx.lineTo(17, 21);
    ctx.lineTo(13, 23);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(22, 19);
    ctx.lineTo(18, 21);
    ctx.lineTo(22, 23);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(15, 19, 5, 4);

    // === HEAD ===
    ctx.fillStyle = '#e8c4a0'; // Skin
    ctx.beginPath();
    ctx.ellipse(17, 10, 11, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair (slicked back)
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath();
    ctx.ellipse(17, 5, 11, 7, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    // Hair detail
    ctx.beginPath();
    ctx.moveTo(6, 8);
    ctx.quadraticCurveTo(10, 3, 17, 2);
    ctx.quadraticCurveTo(24, 3, 28, 8);
    ctx.lineTo(26, 10);
    ctx.quadraticCurveTo(17, 6, 8, 10);
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#333';
    ctx.fillRect(11, 8, 4, 3);
    ctx.fillRect(20, 8, 4, 3);

    // Eye whites
    ctx.fillStyle = '#fff';
    ctx.fillRect(12, 9, 2, 1);
    ctx.fillRect(21, 9, 2, 1);

    // Determined eyebrows
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(10, 6, 6, 2);
    ctx.fillRect(19, 6, 6, 2);

    // Nose
    ctx.fillStyle = '#d4a574';
    ctx.beginPath();
    ctx.moveTo(17, 10);
    ctx.lineTo(15, 15);
    ctx.lineTo(19, 15);
    ctx.closePath();
    ctx.fill();

    // Mouth (determined expression)
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(14, 17, 7, 2);

    // === ARMS (pumping animation) ===
    ctx.fillStyle = '#1a1a1a';

    if (gameState.isOnGround) {
        // Running arm positions
        const armPositions = [
            { left: { angle: -0.6, length: 14 }, right: { angle: 0.4, length: 12 } },  // Frame 0
            { left: { angle: -0.3, length: 13 }, right: { angle: 0.2, length: 13 } },  // Frame 1
            { left: { angle: 0.4, length: 12 }, right: { angle: -0.6, length: 14 } },  // Frame 2
            { left: { angle: 0.2, length: 13 }, right: { angle: -0.3, length: 13 } },  // Frame 3
        ];

        const armPos = armPositions[frame];

        // Left arm
        ctx.save();
        ctx.translate(8, 22);
        ctx.rotate(armPos.left.angle);
        ctx.fillRect(-3, 0, 6, armPos.left.length);
        ctx.restore();

        // Right arm
        ctx.save();
        ctx.translate(27, 22);
        ctx.rotate(armPos.right.angle);
        ctx.fillRect(-3, 0, 6, armPos.right.length);
        ctx.restore();
    } else {
        // Jumping - arms raised
        ctx.save();
        ctx.translate(8, 22);
        ctx.rotate(-0.8);
        ctx.fillRect(-3, 0, 6, 14);
        ctx.restore();

        ctx.save();
        ctx.translate(27, 22);
        ctx.rotate(0.8);
        ctx.fillRect(-3, 0, 6, 14);
        ctx.restore();
    }

    ctx.restore();
}

// ===========================================
// GAME LOOP
// ===========================================

function gameLoop() {
    if (!gameState.isRunning) return;

    updatePlayer();
    updateRooftops();
    updateItems();
    spawnItem();
    drawFrame();

    requestAnimationFrame(gameLoop);
}

// ===========================================
// START
// ===========================================

init();
