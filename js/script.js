// Game Configuration and Constants
const config = {
    playerWidth: 150,
    playerHeight: 150,
    playerAccel: 1.5,
    playerFriction: 0.85,
    playerMaxSpeed: 20,
    baseGameTime: 60,
    maxHealth: 5,
    initialHealth: 3
};

const toxinsConfig = {
    baseSize: 60,
    types: [
        { name: "焦油", color: "#C80000", glow: "rgba(200,0,0,0.5)", scale: 1.4, imgSrc: "assets/images/toxin_tar.png" },
        { name: "尼古丁", color: "#FFA500", glow: "rgba(255,165,0,0.5)", scale: 1.2, imgSrc: "assets/images/toxin_nicotine.png" },
        { name: "一氧化碳", color: "#64FFFF", glow: "rgba(100,255,255,0.5)", scale: 1.0, imgSrc: "assets/images/toxin_co.png" },
        { name: "苯", color: "#800080", glow: "rgba(128,0,128,0.5)", scale: 0.8, imgSrc: "assets/images/toxin_benzene.png" },
        { name: "汞", color: "#C0C0C0", glow: "rgba(192,192,192,0.5)", scale: 0.6, imgSrc: "assets/images/toxin_mercury.png" },
        { name: "砷", color: "#8B4513", glow: "rgba(139,69,19,0.5)", scale: 0.6, imgSrc: "assets/images/toxin_arsenic.png" },
        { name: "甲醛", color: "#C80000", glow: "rgba(200,0,0,0.5)", scale: 0.5, imgSrc: "assets/images/toxin_formaldehyde.png" },
        { name: "乙醛", color: "#FFDEAD", glow: "rgba(255,222,173,0.5)", scale: 0.5, imgSrc: "assets/images/toxin_acetaldehyde.png" }
    ]
};

const bonusSize = 60;
const diseases = ["肺癌", "慢性阻塞性肺病", "心臟病", "中風", "膀胱癌"];

// Global Variables
let canvas, ctx;
let currentDifficulty = 'easy';
let lastTime = 0;
let animationFrameId;

// Game State
let gameState = 'START'; // START, PLAYING, WON, LOST
let score = config.initialHealth;
let gameTime = config.baseGameTime;
let startTime = 0;
let screenShakeTimer = 0;

// Entities
let player = {
    x: 0,
    y: 0,
    vx: 0,
    width: config.playerWidth,
    height: config.playerHeight,
    invulnerableTimer: 0
};
let toxins = [];
let bonuses = [];
let particles = [];

// Speed controllers
let baseToxinSpeed = 6;
let bonusSpeed = 6;

// Inputs
const keys = {
    ArrowLeft: false,
    ArrowRight: false,
    a: false,
    d: false
};

// Assets
const playerImg = new Image();
playerImg.src = 'assets/images/player.png';
const bonusImg = new Image();
bonusImg.src = 'assets/images/bonus.png';
let playerImgLoaded = false;
let bonusImgLoaded = false;
playerImg.onload = () => playerImgLoaded = true;
bonusImg.onload = () => bonusImgLoaded = true;

// Preload toxin images
toxinsConfig.types.forEach(t => {
    t.img = new Image();
    t.img.src = t.imgSrc;
});

// DOM Elements
const ui = {
    startScreen: null,
    endScreen: null,
    hud: null,
    healthValue: null,
    timeValue: null,
    endTitle: null,
    endMessage: null,
    startBtn: null,
    restartBtn: null,
    btnEasy: null,
    btnHard: null,
    container: null
};

// Initialization
window.onload = () => {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    
    // Bind UI elements
    ui.startScreen = document.getElementById('start-screen');
    ui.endScreen = document.getElementById('end-screen');
    ui.hud = document.getElementById('hud');
    ui.healthValue = document.getElementById('health-value');
    ui.timeValue = document.getElementById('time-value');
    ui.endTitle = document.getElementById('end-title');
    ui.endMessage = document.getElementById('end-message');
    ui.startBtn = document.getElementById('start-btn');
    ui.restartBtn = document.getElementById('restart-btn');
    ui.btnEasy = document.getElementById('btn-easy');
    ui.btnHard = document.getElementById('btn-hard');
    ui.container = document.getElementById('game-container');

    // Event Listeners
    window.addEventListener('resize', resizeCanvas);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    ui.startBtn.addEventListener('click', startGame);
    
    // Changing restartBtn behavior to bring player to start screen so they can choose difficulty again
    ui.restartBtn.addEventListener('click', () => {
        ui.endScreen.classList.add('hidden');
        ui.startScreen.classList.remove('hidden');
        gameState = 'START';
    });

    if (ui.btnEasy && ui.btnHard) {
        ui.btnEasy.addEventListener('click', () => setDifficulty('easy'));
        ui.btnHard.addEventListener('click', () => setDifficulty('hard'));
    }

    // Initial setup
    resizeCanvas();
    player.y = canvas.height - player.height - 30;
    player.x = canvas.width / 2 - player.width / 2;
    
    // Initial draw
    requestAnimationFrame(gameLoop);
};

function setDifficulty(diff) {
    currentDifficulty = diff;
    if (diff === 'easy') {
        ui.btnEasy.classList.add('active');
        ui.btnHard.classList.remove('active');
    } else {
        ui.btnHard.classList.add('active');
        ui.btnEasy.classList.remove('active');
    }
}

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    player.y = canvas.height - player.height - 30;
    player.x = Math.max(0, Math.min(player.x, canvas.width - player.width));
    
    // Adjust scaling based on screen size
    const scale = Math.min(canvas.width / 1920, canvas.height / 1080);
    player.width = config.playerWidth * Math.max(0.7, scale);
    player.height = config.playerHeight * Math.max(0.7, scale);
}

function handleKeyDown(e) {
    if (keys.hasOwnProperty(e.key) || e.key === 'a' || e.key === 'd') {
        const k = e.key.toLowerCase() === 'a' ? 'ArrowLeft' : e.key.toLowerCase() === 'd' ? 'ArrowRight' : e.key;
        keys[k] = true;
    }
    
    if (e.code === 'Space') {
        e.preventDefault();
        if (gameState === 'START') {
            startGame();
        } else if (gameState === 'WON' || gameState === 'LOST') {
            ui.endScreen.classList.add('hidden');
            ui.startScreen.classList.remove('hidden');
            gameState = 'START';
        }
    }
}

function handleKeyUp(e) {
    if (keys.hasOwnProperty(e.key) || e.key === 'a' || e.key === 'd') {
        const k = e.key.toLowerCase() === 'a' ? 'ArrowLeft' : e.key.toLowerCase() === 'd' ? 'ArrowRight' : e.key;
        keys[k] = false;
    }
}

function startGame() {
    gameState = 'PLAYING';
    
    // Reset variables
    gameTime = config.baseGameTime;
    startTime = Date.now();
    
    toxins = [];
    bonuses = [];
    particles = [];
    
    player.x = canvas.width / 2 - player.width / 2;
    player.vx = 0;
    player.invulnerableTimer = 0;
    
    if (currentDifficulty === 'hard') {
        score = 2; // Hard mode starts with 2 health
        baseToxinSpeed = 9;
        bonusSpeed = 7;
    } else {
        score = config.initialHealth; // 3
        baseToxinSpeed = 6;
        bonusSpeed = 6;
    }
    
    screenShakeTimer = 0;

    // UI transitions
    ui.startScreen.classList.add('hidden');
    ui.endScreen.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    updateHUD();
}

function spawnToxin() {
    const typeDef = toxinsConfig.types[Math.floor(Math.random() * toxinsConfig.types.length)];
    const scale = Math.min(canvas.width / 1920, canvas.height / 1080);
    const size = toxinsConfig.baseSize * typeDef.scale * Math.max(0.7, scale);
    const x = Math.random() * (canvas.width - size * 2);
    
    toxins.push({
        x: x,
        y: -size * 2,
        size: size,
        def: typeDef,
        hOffset: Math.random() * Math.PI * 2,
        hFreq: Math.random() * 0.05 + 0.01,
        hAmp: Math.random() * 4 + 2
    });
}

function spawnBonus() {
    const scale = Math.min(canvas.width / 1920, canvas.height / 1080);
    const size = bonusSize * Math.max(0.7, scale);
    const x = Math.random() * (canvas.width - size);
    
    bonuses.push({
        x: x,
        y: -size,
        size: size
    });
}

function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 15,
            vy: (Math.random() - 0.5) * 15,
            life: Math.random() * 30 + 20,
            maxLife: 50,
            color: color,
            size: Math.random() * 10 + 5
        });
    }
}

function updateHUD() {
    ui.healthValue.textContent = '❤'.repeat(Math.max(0, score));
    if (score <= 1) ui.healthValue.style.color = 'var(--danger)';
    else if (score >= 4) ui.healthValue.style.color = '#00ff64';
    else ui.healthValue.style.color = '#ff9999';
    
    const remainingTime = Math.max(0, Math.ceil(gameTime - (Date.now() - startTime) / 1000));
    ui.timeValue.textContent = `${remainingTime}秒`;
}

function triggerScreenShake(duration) {
    screenShakeTimer = duration;
    ui.container.classList.add('shake');
    setTimeout(() => {
        ui.container.classList.remove('shake');
    }, duration * 1000/60);
}

function endGame(won) {
    gameState = won ? 'WON' : 'LOST';
    ui.hud.classList.add('hidden');
    ui.endScreen.classList.remove('hidden');
    
    if (won) {
        ui.endTitle.textContent = "恭喜過關！";
        ui.endTitle.style.background = "linear-gradient(to right, #00ff64, #fff)";
        ui.endMessage.textContent = "恭喜你健康畢業！";
    } else {
        const disease = diseases[Math.floor(Math.random() * diseases.length)];
        ui.endTitle.textContent = "遊戲結束！";
        ui.endTitle.style.background = "linear-gradient(to right, #ff3333, #fff)";
        ui.endMessage.textContent = `你因 ${disease} 陣亡`;
    }
    ui.endTitle.style.webkitBackgroundClip = "text";
}

function update(dt) {
    if (gameState !== 'PLAYING') return;

    // Movement
    if (keys.ArrowLeft) player.vx -= config.playerAccel;
    if (keys.ArrowRight) player.vx += config.playerAccel;

    player.vx *= config.playerFriction;
    player.vx = Math.max(Math.min(player.vx, config.playerMaxSpeed), -config.playerMaxSpeed);
    player.x += player.vx;

    // Boundaries
    if (player.x < 0) { player.x = 0; player.vx = 0; }
    if (player.x > canvas.width - player.width) { player.x = canvas.width - player.width; player.vx = 0; }

    if (player.invulnerableTimer > 0) player.invulnerableTimer--;
    if (screenShakeTimer > 0) screenShakeTimer--;

    // Spawning
    const elapsedSeconds = (Date.now() - startTime) / 1000;
    
    let baseSpawn = currentDifficulty === 'hard' ? 0.06 : 0.03;
    let maxSpawn = currentDifficulty === 'hard' ? 0.12 : 0.08;
    const spawnChance = Math.min(maxSpawn, baseSpawn + (elapsedSeconds / gameTime) * 0.05);
    
    if (Math.random() < spawnChance) spawnToxin();
    if (Math.random() < 0.003) spawnBonus();

    // Speed scaling
    const speedMultiplier = 1 + Math.floor(elapsedSeconds / 5) * 0.15;
    const currentToxinSpeed = baseToxinSpeed * speedMultiplier;
    const currentBonusSpeed = bonusSpeed * speedMultiplier * 0.8;

    const hitboxShrinkX = player.width * 0.15;
    const hitboxShrinkY = player.height * 0.15;

    // Update Toxins
    for (let i = toxins.length - 1; i >= 0; i--) {
        const t = toxins[i];
        t.y += currentToxinSpeed;
        t.x += Math.sin(t.y * t.hFreq + t.hOffset) * t.hAmp;

        // Collision
        if (player.invulnerableTimer <= 0) {
            const circleRight = t.x + t.size*2;
            const circleBottom = t.y + t.size*2;
            
            if (player.x + hitboxShrinkX < circleRight &&
                player.x + player.width - hitboxShrinkX > t.x &&
                player.y + hitboxShrinkY < circleBottom &&
                player.y + player.height - hitboxShrinkY > t.y) {
                
                score--;
                spawnParticles(player.x + player.width/2, player.y + player.height/2, t.def.color, 40);
                player.invulnerableTimer = 90; // ~1.5 seconds at 60fps
                triggerScreenShake(20);
                toxins.splice(i, 1);
                updateHUD();
                
                if (score <= 0) {
                    endGame(false);
                }
                continue;
            }
        }

        if (t.y > canvas.height + 100) toxins.splice(i, 1);
    }

    // Update Bonuses
    for (let i = bonuses.length - 1; i >= 0; i--) {
        const b = bonuses[i];
        b.y += currentBonusSpeed;

        if (player.x + hitboxShrinkX < b.x + b.size &&
            player.x + player.width - hitboxShrinkX > b.x &&
            player.y + hitboxShrinkY < b.y + b.size &&
            player.y + player.height - hitboxShrinkY > b.y) {
            
            score = Math.min(score + 1, config.maxHealth);
            spawnParticles(b.x + b.size/2, b.y + b.size/2, '#00ff64', 50);
            bonuses.splice(i, 1);
            updateHUD();
            continue;
        }

        if (b.y > canvas.height + 100) bonuses.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
    }

    updateHUD();

    if (elapsedSeconds >= gameTime && gameState === 'PLAYING') {
        endGame(true);
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    
    // Draw Particles
    for (const p of particles) {
        const alpha = p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // Draw Toxins
    for (const t of toxins) {
        const cx = t.x + t.size;
        const cy = t.y + t.size;

        if (t.def.img && t.def.img.complete && t.def.img.naturalWidth > 0) {
            ctx.shadowBlur = 20;
            ctx.shadowColor = t.def.glow;
            ctx.drawImage(t.def.img, t.x - t.size*0.1, t.y - t.size*0.1, t.size*2.2, t.size*2.2);
            ctx.shadowBlur = 0;
        } else {
            // Inner circle shadow
            ctx.shadowBlur = 10;
            ctx.shadowColor = 'rgba(0,0,0,0.8)';
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath();
            ctx.arc(cx + 4, cy + 4, t.size, 0, Math.PI * 2);
            ctx.fill();

            // Main color with Glow
            ctx.shadowBlur = 20;
            ctx.shadowColor = t.def.glow;
            ctx.fillStyle = t.def.color;
            ctx.beginPath();
            ctx.arc(cx, cy, t.size, 0, Math.PI * 2);
            ctx.fill();

            // White border
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        // Text
        const fontSize = Math.max(32, t.size * 0.85);

        // Dark banner for readability over complex images
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(t.x + t.size*0.1, cy - fontSize*0.6, t.size*1.8, fontSize*1.3);

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${fontSize}px 'Noto Sans TC'`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 4;
        ctx.fillText(t.def.name, cx, cy);
        ctx.shadowBlur = 0;
    }

    // Draw Bonuses
    for (const b of bonuses) {
        const floatY = Math.sin(Date.now() / 200) * 10;
        if (bonusImgLoaded) {
            ctx.shadowColor = 'rgba(0, 255, 100, 0.5)';
            ctx.shadowBlur = 15;
            ctx.drawImage(bonusImg, b.x, b.y + floatY, b.size, b.size);
            ctx.shadowBlur = 0;
        } else {
            ctx.fillStyle = '#00ff64';
            ctx.fillRect(b.x, b.y + floatY, b.size, b.size);
        }
    }

    // Draw Player
    if (gameState === 'PLAYING') {
        if (player.invulnerableTimer === 0 || Math.floor(player.invulnerableTimer / 5) % 2 === 0) {
            if (playerImgLoaded) {
                // adding a slight drop shadow behind player for pop
                ctx.shadowColor = 'rgba(0,0,0,0.5)';
                ctx.shadowBlur = 10;
                ctx.shadowOffsetY = 10;
                ctx.drawImage(playerImg, player.x, player.y, player.width, player.height);
                ctx.shadowColor = 'transparent';
                ctx.shadowOffsetY = 0;
            } else {
                ctx.fillStyle = '#00ffff';
                ctx.beginPath();
                ctx.arc(player.x + player.width/2, player.y + player.height/2, player.width/2, 0, Math.PI*2);
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.stroke();
            }
        }
    }

    ctx.restore();
}

function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = timestamp - lastTime;
    lastTime = timestamp;

    update(dt);
    draw();

    animationFrameId = requestAnimationFrame(gameLoop);
}
