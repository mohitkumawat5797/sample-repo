document.addEventListener('DOMContentLoaded', () => {
    // Game elements
    const gameCanvas = document.getElementById('gameCanvas');
    const ctx = gameCanvas.getContext('2d');
    const multiplierDisplay = document.getElementById('multiplier');
    const balanceDisplay = document.getElementById('balance');
    const betAmountInput = document.getElementById('bet-amount');
    const placeBetBtn = document.getElementById('place-bet-btn');
    const cashoutBtn = document.getElementById('cashout-btn');
    const startGameBtn = document.getElementById('start-game-btn');
    const resetBalanceBtn = document.getElementById('reset-balance-btn');
    const gameMessage = document.getElementById('game-message');
    const historyContainer = document.getElementById('history-container');

    // Game state
    let gameState = {
        active: false,
        gameId: null,
        betId: null,
        multiplier: 1.0,
        planePosition: { x: 50, y: 200 },
        lastTimestamp: 0,
        animationId: null,
        crashed: false,
        betPlaced: false
    };

    // Set canvas dimensions
    function resizeCanvas() {
        gameCanvas.width = gameCanvas.offsetWidth;
        gameCanvas.height = gameCanvas.offsetHeight;
    }

    // Initialize
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Update balance from server
    async function updateBalance() {
        try {
            const response = await fetch('/api/balance');
            const data = await response.json();
            if (data.status === 'success') {
                balanceDisplay.textContent = data.balance.toFixed(2);
            }
        } catch (error) {
            console.error('Error fetching balance:', error);
        }
    }

    // Reset balance
    resetBalanceBtn.addEventListener('click', async () => {
        try {
            const response = await fetch('/api/reset_balance', {
                method: 'POST'
            });
            const data = await response.json();
            if (data.status === 'success') {
                balanceDisplay.textContent = data.balance.toFixed(2);
                showMessage('Balance reset to $1000', '#4caf50');
            }
        } catch (error) {
            console.error('Error resetting balance:', error);
        }
    });

    // Draw the plane
    function drawPlane(x, y) {
        ctx.save();
        ctx.translate(x, y);
        
        // Plane body
        ctx.fillStyle = '#f3c614';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(30, 0);
        ctx.lineTo(40, 10);
        ctx.lineTo(0, 10);
        ctx.closePath();
        ctx.fill();
        
        // Wing
        ctx.fillStyle = '#e6b800';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(25, -15);
        ctx.lineTo(35, 0);
        ctx.closePath();
        ctx.fill();
        
        // Tail
        ctx.fillStyle = '#e6b800';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -10);
        ctx.lineTo(10, 0);
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
    }

    // Draw the trail behind the plane
    function drawTrail(x, y) {
        ctx.strokeStyle = 'rgba(243, 198, 20, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(x - 10, y);
        ctx.stroke();
    }

    // Draw the game background
    function drawBackground() {
        // Sky gradient
        const gradient = ctx.createLinearGradient(0, 0, 0, gameCanvas.height);
        gradient.addColorStop(0, '#191970');
        gradient.addColorStop(1, '#4b0082');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, gameCanvas.width, gameCanvas.height);
        
        // Stars
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        for (let i = 0; i < 50; i++) {
            const x = Math.random() * gameCanvas.width;
            const y = Math.random() * gameCanvas.height;
            const size = Math.random() * 2;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Game animation loop
    function gameLoop(timestamp) {
        if (!gameState.lastTimestamp) {
            gameState.lastTimestamp = timestamp;
        }
        
        const deltaTime = timestamp - gameState.lastTimestamp;
        gameState.lastTimestamp = timestamp;
        
        if (!gameState.crashed) {
            // Update multiplier (slower at the beginning, faster as it goes up)
            const multiplierIncrement = (0.005 + (gameState.multiplier * 0.001)) * (deltaTime / 16.67);
            gameState.multiplier += multiplierIncrement;
            
            // Update position
            const speedX = 0.05 * deltaTime;
            const speedY = -0.03 * deltaTime;
            gameState.planePosition.x += speedX;
            gameState.planePosition.y += speedY;
            
            // Display the updated multiplier
            multiplierDisplay.textContent = gameState.multiplier.toFixed(2);
        }
        
        // Clear and redraw
        ctx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);
        drawBackground();
        drawTrail(gameState.planePosition.x, gameState.planePosition.y);
        drawPlane(gameState.planePosition.x, gameState.planePosition.y);
        
        // Continue the animation if the game is active
        if (gameState.active) {
            gameState.animationId = requestAnimationFrame(gameLoop);
        }
    }

    // Start a new game round
    async function startGame() {
        if (gameState.active) return;
        
        try {
            const response = await fetch('/api/game/start', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            const data = await response.json();
            
            if (data.status === 'success') {
                // Reset game state
                gameState.active = true;
                gameState.gameId = data.game_id;
                gameState.multiplier = 1.0;
                gameState.planePosition = { x: 50, y: 200 };
                gameState.lastTimestamp = 0;
                gameState.crashed = false;
                gameState.betPlaced = false;
                
                // Update UI
                multiplierDisplay.textContent = '1.00';
                startGameBtn.disabled = true;
                placeBetBtn.disabled = false;
                
                // Hide any previous messages
                gameMessage.style.opacity = '0';
                
                // Start animation
                gameState.animationId = requestAnimationFrame(gameLoop);
                
                // Set up game crash check
                checkGameStatus();
            }
        } catch (error) {
            console.error('Error starting game:', error);
        }
    }

    // Check the game status periodically
    async function checkGameStatus() {
        if (!gameState.active || !gameState.gameId) return;
        
        try {
            const response = await fetch(`/api/game/status/${gameState.gameId}`);
            const data = await response.json();
            
            if (data.status === 'success') {
                const game = data.game;
                
                if (game.status === 'active') {
                    // If the current multiplier has reached the crash point
                    if (gameState.multiplier >= game.crash_point) {
                        crashGame(game.crash_point);
                    } else {
                        // Check again in 100ms
                        setTimeout(checkGameStatus, 100);
                    }
                }
            }
        } catch (error) {
            console.error('Error checking game status:', error);
        }
    }

    // Handle game crash
    function crashGame(crashPoint) {
        gameState.crashed = true;
        gameState.active = false;
        cancelAnimationFrame(gameState.animationId);
        
        // Update UI
        multiplierDisplay.textContent = crashPoint.toFixed(2);
        startGameBtn.disabled = false;
        placeBetBtn.disabled = true;
        cashoutBtn.disabled = true;
        
        // Show crash message
        showMessage('CRASHED!', '#f44336');
        
        // If the player had a bet but didn't cash out, they lose
        if (gameState.betPlaced && gameState.betId) {
            showMessage('CRASHED! You lost!', '#f44336');
        }
        
        // Add to history
        addToHistory(crashPoint);
    }

    // Show a message
    function showMessage(text, color) {
        gameMessage.textContent = text;
        gameMessage.style.color = color;
        gameMessage.style.opacity = '1';
        
        setTimeout(() => {
            gameMessage.style.opacity = '0';
        }, 2000);
    }

    // Add a game result to history
    function addToHistory(multiplier) {
        const historyItem = document.createElement('div');
        historyItem.classList.add('history-item');
        historyItem.textContent = multiplier.toFixed(2) + 'x';
        
        if (multiplier >= 2.0) {
            historyItem.classList.add('win');
        } else {
            historyItem.classList.add('loss');
        }
        
        historyContainer.prepend(historyItem);
        
        // Limit history to 10 items
        if (historyContainer.children.length > 10) {
            historyContainer.removeChild(historyContainer.lastChild);
        }
    }

    // Place a bet
    async function placeBet() {
        if (!gameState.active || gameState.betPlaced) return;
        
        const betAmount = parseFloat(betAmountInput.value);
        if (isNaN(betAmount) || betAmount <= 0) {
            showMessage('Please enter a valid bet amount', '#f44336');
            return;
        }
        
        try {
            const response = await fetch('/api/bet/place', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    game_id: gameState.gameId,
                    amount: betAmount
                })
            });
            
            const data = await response.json();
            
            if (data.status === 'success') {
                gameState.betId = data.bet_id;
                gameState.betPlaced = true;
                
                // Update UI
                balanceDisplay.textContent = data.balance.toFixed(2);
                placeBetBtn.disabled = true;
                cashoutBtn.disabled = false;
                
                showMessage('Bet placed!', '#4caf50');
            } else {
                showMessage(data.message, '#f44336');
            }
        } catch (error) {
            console.error('Error placing bet:', error);
        }
    }

    // Cash out
    async function cashout() {
        if (!gameState.active || !gameState.betPlaced || !gameState.betId) return;
        
        try {
            const response = await fetch('/api/bet/cashout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    bet_id: gameState.betId,
                    multiplier: gameState.multiplier
                })
            });
            
            const data = await response.json();
            
            if (data.status === 'success') {
                // Update UI
                balanceDisplay.textContent = data.balance.toFixed(2);
                cashoutBtn.disabled = true;
                
                showMessage(`Cashed out! Won $${data.winnings.toFixed(2)}`, '#4caf50');
            } else {
                showMessage(data.message, '#f44336');
            }
        } catch (error) {
            console.error('Error cashing out:', error);
        }
    }

    // Event listeners
    startGameBtn.addEventListener('click', startGame);
    placeBetBtn.addEventListener('click', placeBet);
    cashoutBtn.addEventListener('click', cashout);
    
    // Update balance on load
    updateBalance();
});