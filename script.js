// Basic JavaScript for the game
document.addEventListener('DOMContentLoaded', () => {
    const board = document.getElementById('board');
    const helpButton = document.getElementById('help-button');
    const helpContent = document.getElementById('help-content');
    const closeHelpButton = document.getElementById('close-help-button');
    const statusMessageElement = document.getElementById('status-message');
    const newGameButton = document.getElementById('new-game-button');
    const undoButton = document.getElementById('undo-button');
    const winsElement = document.getElementById('wins');
    const lossesElement = document.getElementById('losses');
    const drawsElement = document.getElementById('draws');
    const winRateElement = document.getElementById('win-rate');
    const gameHistoryElement = document.getElementById('game-history');
    const placeSound = document.getElementById('place-sound');
    const shiftSound = document.getElementById('shift-sound');
    const winSound = document.getElementById('win-sound');
    const drawSound = document.getElementById('draw-sound');

    let playerMode = 'single';
    let boardSize = 3;
    let gameState = [];
    let currentPlayer = 'X';
    let isGameActive = true;
    let isAIMoving = false;
    const player1 = 'X';
    const player2 = 'O';
    let aiDifficulty = 1;
    let gameMode = 'classic';
    let playerPieceHistory = { 'X': [], 'O': [] };
    let nextPieceHistoryIndex = { 'X': 0, 'O': 0 };
    let selectedPieceIndex = -1;
    const transpositionTable = new Map();
    let stats = { wins: 0, losses: 0, draws: 0 };
    let gameHistory = [];
    let moveHistory = [];

    function updateStatus(message) {
        if (!statusMessageElement) return;
        statusMessageElement.textContent = message;
    }

    function resetSelectedPiece() {
        if (selectedPieceIndex !== -1 && board.children[selectedPieceIndex]) {
            board.children[selectedPieceIndex].classList.remove('selected-piece');
        }
        selectedPieceIndex = -1;
        const cells = board.children;
        for (let i = 0; i < cells.length; i++) {
            cells[i].classList.remove('possible-move');
        }
    }

    function updateStats(outcome) {
        if (playerMode === 'single') {
            if (outcome === 'win' && currentPlayer === player1) stats.wins++;
            else if (outcome === 'win' && currentPlayer === player2) stats.losses++;
            else if (outcome === 'draw') stats.draws++;
        } else {
            if (outcome === 'win') stats.wins++;
            else if (outcome === 'draw') stats.draws++;
        }
        const totalGames = stats.wins + stats.losses + stats.draws;
        const winRate = totalGames > 0 ? ((stats.wins / totalGames) * 100).toFixed(1) : 0;
        if (winsElement) winsElement.textContent = stats.wins;
        if (lossesElement) lossesElement.textContent = stats.losses;
        if (drawsElement) drawsElement.textContent = stats.draws;
        if (winRateElement) winRateElement.textContent = `${winRate}%`;

        const historyEntry = {
            timestamp: new Date().toLocaleString(),
            boardSize,
            gameMode,
            outcome: outcome === 'win' ? `${currentPlayer} wins` : 'Draw'
        };
        gameHistory.unshift(historyEntry);
        if (gameHistory.length > 5) gameHistory.pop();
        if (gameHistoryElement) {
            gameHistoryElement.innerHTML = gameHistory.map(entry => 
                `<li>${entry.timestamp}: ${entry.boardSize}x${entry.boardSize} ${entry.gameMode}, ${entry.outcome}</li>`
            ).join('');
        }
        if (outcome === 'win') {
            winSound.play().catch(() => {});
        } else if (outcome === 'draw') {
            drawSound.play().catch(() => {});
        }
    }

    function highlightWinningCells(winningIndices, player) {
        if (!winningIndices) return;
        winningIndices.forEach(index => {
            if (board.children[index]) {
                board.children[index].classList.add('winning');
                if (player === 'O') {
                    board.children[index].classList.add('winning-o');
                }
            }
        });
        setTimeout(() => {
            winningIndices.forEach(index => {
                if (board.children[index]) {
                    board.children[index].classList.remove('winning', 'winning-o');
                }
            });
        }, 3000); // Animation lasts 3 seconds
    }

    function createBoard(size) {
        if (!board) return;
        console.log(`Creating board with size: ${size} in ${playerMode} mode.`);
        board.innerHTML = '';
        board.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
        board.style.gridTemplateRows = `repeat(${size}, 1fr)`;

        boardSize = size;
        gameState = Array(boardSize * boardSize).fill('');
        isGameActive = true;
        isAIMoving = false;
        currentPlayer = player1;
        transpositionTable.clear();
        playerPieceHistory = { 'X': [], 'O': [] };
        nextPieceHistoryIndex = { 'X': 0, 'O': 0 };
        moveHistory = [];
        resetSelectedPiece();
        updateStatus(`It's ${currentPlayer}'s turn!`);

        for (let i = 0; i < boardSize * boardSize; i++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            cell.dataset.index = i;
            cell.addEventListener('click', handleCellClick);

            const row = Math.floor(i / boardSize);
            const col = i % boardSize;
            cell.style.border = 'none';
            if (row < boardSize - 1) cell.style.borderBottom = '1px solid #555';
            if (col < boardSize - 1) cell.style.borderRight = '1px solid #555';
            if (row > 0) cell.style.borderTop = '1px solid #555';
            if (col > 0) cell.style.borderLeft = '1px solid #555';
            board.appendChild(cell);
        }
    }

    function checkWin(state, player) {
        if (!state || !player) return { win: false, indices: [] };
        const winLength = 3;
        const winningIndices = [];

        // Rows
        for (let i = 0; i < boardSize; i++) {
            for (let j = 0; j <= boardSize - winLength; j++) {
                let line = true;
                for (let k = 0; k < winLength; k++) {
                    if (state[i * boardSize + j + k] !== player) {
                        line = false;
                        break;
                    }
                }
                if (line) {
                    for (let k = 0; k < winLength; k++) {
                        winningIndices.push(i * boardSize + j + k);
                    }
                    return { win: true, indices: winningIndices };
                }
            }
        }
        // Columns
        for (let i = 0; i <= boardSize - winLength; i++) {
            for (let j = 0; j < boardSize; j++) {
                let line = true;
                for (let k = 0; k < winLength; k++) {
                    if (state[(i + k) * boardSize + j] !== player) {
                        line = false;
                        break;
                    }
                }
                if (line) {
                    for (let k = 0; k < winLength; k++) {
                        winningIndices.push((i + k) * boardSize + j);
                    }
                    return { win: true, indices: winningIndices };
                }
            }
        }
        // Diagonals (main)
        for (let i = 0; i <= boardSize - winLength; i++) {
            for (let j = 0; j <= boardSize - winLength; j++) {
                let line = true;
                for (let k = 0; k < winLength; k++) {
                    if (state[(i + k) * boardSize + j + k] !== player) {
                        line = false;
                        break;
                    }
                }
                if (line) {
                    for (let k = 0; k < winLength; k++) {
                        winningIndices.push((i + k) * boardSize + j + k);
                    }
                    return { win: true, indices: winningIndices };
                }
            }
        }
        // Diagonals (anti)
        for (let i = 0; i <= boardSize - winLength; i++) {
            for (let j = winLength - 1; j < boardSize; j++) {
                let line = true;
                for (let k = 0; k < winLength; k++) {
                    if (state[(i + k) * boardSize + j - k] !== player) {
                        line = false;
                        break;
                    }
                }
                if (line) {
                    for (let k = 0; k < winLength; k++) {
                        winningIndices.push((i + k) * boardSize + j - k);
                    }
                    return { win: true, indices: winningIndices };
                }
            }
        }
        return { win: false, indices: [] };
    }

    function checkDraw(state) {
        if (!state) return false;
        if (gameMode === 'extended') {
            const currentPlayerPieces = state.filter(cell => cell === currentPlayer).length;
            const emptyCells = state.filter(cell => cell === '').length;
            if (currentPlayerPieces < 4 || boardSize === 3) {
                return state.every(cell => cell !== '');
            } else {
                const pieceToMoveIndex = getSequentialEarliestPieceIndex(state, currentPlayer);
                return pieceToMoveIndex === -1 && emptyCells === 0;
            }
        } else {
            return state.every(cell => cell !== '') && !checkWin(state, player1).win && !checkWin(state, player2).win;
        }
    }

    function evaluateBoard(state, player) {
        const opponent = player === player1 ? player2 : player1;
        let score = 0;
        const winLength = 3;

        function countPotentialLines(state, player, length) {
            let count = 0;
            for (let i = 0; i < boardSize; i++) {
                for (let j = 0; j <= boardSize - length; j++) {
                    let playerCount = 0, emptyCount = 0, isOpen = true;
                    for (let k = 0; k < length; k++) {
                        const cell = state[i * boardSize + j + k];
                        if (cell === player) playerCount++;
                        else if (cell === '') emptyCount++;
                        else { isOpen = false; break; }
                    }
                    if (isOpen && playerCount > 0) {
                        count += playerCount === 2 && emptyCount === 1 ? 100 : Math.pow(10, playerCount);
                    }
                }
            }
            for (let i = 0; i <= boardSize - length; i++) {
                for (let j = 0; j < boardSize; j++) {
                    let playerCount = 0, emptyCount = 0, isOpen = true;
                    for (let k = 0; k < length; k++) {
                        const cell = state[(i + k) * boardSize + j];
                        if (cell === player) playerCount++;
                        else if (cell === '') emptyCount++;
                        else { isOpen = false; break; }
                    }
                    if (isOpen && playerCount > 0) {
                        count += playerCount === 2 && emptyCount === 1 ? 100 : Math.pow(10, playerCount);
                    }
                }
            }
            for (let i = 0; i <= boardSize - length; i++) {
                for (let j = 0; j <= boardSize - length; j++) {
                    let playerCount = 0, emptyCount = 0, isOpen = true;
                    for (let k = 0; k < length; k++) {
                        const cell = state[(i + k) * boardSize + j + k];
                        if (cell === player) playerCount++;
                        else if (cell === '') emptyCount++;
                        else { isOpen = false; break; }
                    }
                    if (isOpen && playerCount > 0) {
                        count += playerCount === 2 && emptyCount === 1 ? 100 : Math.pow(10, playerCount);
                    }
                }
            }
            for (let i = 0; i <= boardSize - length; i++) {
                for (let j = length - 1; j < boardSize; j++) {
                    let playerCount = 0, emptyCount = 0, isOpen = true;
                    for (let k = 0; k < length; k++) {
                        const cell = state[(i + k) * boardSize + j - k];
                        if (cell === player) playerCount++;
                        else if (cell === '') emptyCount++;
                        else { isOpen = false; break; }
                    }
                    if (isOpen && playerCount > 0) {
                        count += playerCount === 2 && emptyCount === 1 ? 100 : Math.pow(10, playerCount);
                    }
                }
            }
            return count;
        }

        score += countPotentialLines(state, player, winLength) * (aiDifficulty > 1 ? 3 : 1);
        score -= countPotentialLines(state, opponent, winLength) * (aiDifficulty > 1 ? 2.5 : 1.5);
        return score;
    }

    function rebuildPieceHistory(state, player) {
        if (!state || !player) return;
        const newHistory = [];
        for (let i = 0; i < state.length; i++) {
            if (state[i] === player) newHistory.push(i);
        }
        playerPieceHistory[player] = newHistory;
        nextPieceHistoryIndex[player] = newHistory.length > 0 ? 0 : -1;
    }

    function getSequentialEarliestPieceIndex(state, player) {
        if (!state || !playerPieceHistory[player]) return -1;
        const history = playerPieceHistory[player];
        if (history.length === 0) {
            rebuildPieceHistory(state, player);
            return playerPieceHistory[player].length > 0 ? playerPieceHistory[player][0] : -1;
        }

        let index = nextPieceHistoryIndex[player] || 0;
        let attempts = 0;
        const maxAttempts = history.length;

        while (attempts < maxAttempts) {
            const pos = history[index];
            if (state[pos] === player) return pos;
            history.splice(index, 1);
            if (history.length === 0) {
                rebuildPieceHistory(state, player);
                return playerPieceHistory[player].length > 0 ? playerPieceHistory[player][0] : -1;
            }
            index = index % history.length;
            attempts++;
        }

        rebuildPieceHistory(state, player);
        return playerPieceHistory[player].length > 0 ? playerPieceHistory[player][0] : -1;
    }

    function generatePossibleMoves(state, player) {
        if (!state) return [];
        const piecesCount = state.filter(cell => cell === player).length;
        const isPlacementPhase = gameMode === 'classic' || piecesCount < 4 || boardSize === 3;
        if (isPlacementPhase) {
            let moves = [];
            for (let i = 0; i < state.length; i++) {
                if (state[i] === '') moves.push(i);
            }
            return moves;
        } else {
            const from = getSequentialEarliestPieceIndex(state, player);
            if (from === -1) return [];
            let moves = [];
            for (let i = 0; i < state.length; i++) {
                if (state[i] === '') moves.push({ from, to: i });
            }
            return moves;
        }
    }

    function applyMove(state, move, player) {
        if (!state || !move || !player) return state;
        const newState = state.slice();
        if (typeof move === 'number') {
            newState[move] = player;
            playerPieceHistory[player].push(move);
        } else {
            newState[move.to] = player;
            newState[move.from] = '';
            const historyIndex = playerPieceHistory[player].indexOf(move.from);
            if (historyIndex !== -1) {
                playerPieceHistory[player][historyIndex] = move.to;
            } else {
                rebuildPieceHistory(newState, player);
            }
            nextPieceHistoryIndex[player] = playerPieceHistory[player].length > 0 ? 
                (nextPieceHistoryIndex[player] + 1) % playerPieceHistory[player].length : -1;
        }
        return newState;
    }

    function minimax(state, depth, isMaximizingPlayer, alpha, beta, remainingTime, startTime, maxDepth, currentPlayerForMax) {
        if (!state) return 0;
        if (Date.now() - startTime > remainingTime) {
            return evaluateBoard(state, currentPlayerForMax);
        }

        const player = isMaximizingPlayer ? player2 : player1;
        const stateKey = state.join(',') + `_${isMaximizingPlayer ? 'max' : 'min'}` + `_${nextPieceHistoryIndex['X']}_${nextPieceHistoryIndex['O']}`;

        if (transpositionTable.has(stateKey)) {
            return transpositionTable.get(stateKey);
        }

        if (depth >= maxDepth) {
            const score = evaluateBoard(state, currentPlayerForMax);
            transpositionTable.set(stateKey, score);
            return score;
        }

        if (checkWin(state, player1).win) {
            const score = isMaximizingPlayer ? -Infinity + depth : Infinity - depth;
            transpositionTable.set(stateKey, score);
            return score;
        }
        if (checkWin(state, player2).win) {
            const score = isMaximizingPlayer ? Infinity - depth : -Infinity + depth;
            transpositionTable.set(stateKey, score);
            return score;
        }
        if (checkDraw(state)) {
            transpositionTable.set(stateKey, 0);
            return 0;
        }

        let bestVal = isMaximizingPlayer ? -Infinity : Infinity;
        let moves = generatePossibleMoves(state, player);
        moves.sort((a, b) => {
            const aScore = evaluateBoard(applyMove(state.slice(), a, player), player);
            const bScore = evaluateBoard(applyMove(state.slice(), b, player), player);
            return isMaximizingPlayer ? bScore - aScore : aScore - bScore;
        });

        for (let move of moves) {
            const oldHistory = playerPieceHistory[player].slice();
            const oldIndex = nextPieceHistoryIndex[player];
            const newState = applyMove(state.slice(), move, player);
            const val = minimax(newState, depth + 1, !isMaximizingPlayer, alpha, beta, remainingTime, startTime, maxDepth, currentPlayerForMax);
            playerPieceHistory[player] = oldHistory;
            nextPieceHistoryIndex[player] = oldIndex;

            if (isMaximizingPlayer) {
                bestVal = Math.max(bestVal, val);
                alpha = Math.max(alpha, bestVal);
            } else {
                bestVal = Math.min(bestVal, val);
                beta = Math.min(beta, bestVal);
            }
            if (beta <= alpha) break;
        }

        transpositionTable.set(stateKey, bestVal);
        return bestVal;
    }

    function findBestMoveWithMinimax(state) {
        const player = player2;
        let bestMove = null;
        let bestValue = -Infinity;
        let depth = 1;
        const timeLimit = boardSize <= 4 ? 2000 : 3000;
        const startTime = Date.now();
        const maxMaxDepth = boardSize <= 4 ? 10 : 8;

        while (Date.now() - startTime < timeLimit && depth <= maxMaxDepth) {
            let alpha = -Infinity;
            let beta = Infinity;
            let currentBestValue = -Infinity;
            let currentBestMove = null;
            let moves = generatePossibleMoves(state, player);
            moves.sort((a, b) => {
                const aScore = evaluateBoard(applyMove(state.slice(), a, player), player);
                const bScore = evaluateBoard(applyMove(state.slice(), b, player), player);
                return bScore - aScore;
            });

            for (let move of moves) {
                const oldHistory = playerPieceHistory[player].slice();
                const oldIndex = nextPieceHistoryIndex[player];
                const newState = applyMove(state.slice(), move, player);
                const val = minimax(newState, 0, false, alpha, beta, timeLimit - (Date.now() - startTime), startTime, depth, player);
                playerPieceHistory[player] = oldHistory;
                nextPieceHistoryIndex[player] = oldIndex;

                if (val > currentBestValue) {
                    currentBestValue = val;
                    currentBestMove = move;
                }
                alpha = Math.max(alpha, val);
            }
            if (currentBestMove !== null) {
                bestMove = currentBestMove;
                bestValue = currentBestValue;
            }
            depth += 1;
        }
        return bestMove;
    }

    function findRandomMove(state, player) {
        const moves = generatePossibleMoves(state, player);
        if (moves.length === 0) return null;
        const corners = [0, boardSize - 1, (boardSize - 1) * boardSize, (boardSize - 1) * boardSize + boardSize - 1];
        const center = boardSize % 2 ? Math.floor(boardSize / 2) * boardSize + Math.floor(boardSize / 2) : null;
        const preferred = [];
        moves.forEach(move => {
            const to = typeof move === 'number' ? move : move.to;
            if (center && to === center) preferred.push(move);
            else if (corners.includes(to)) preferred.push(move);
        });
        if (preferred.length > 0 && Math.random() < 0.7) {
            return preferred[Math.floor(Math.random() * preferred.length)];
        }
        return moves[Math.floor(Math.random() * moves.length)];
    }

    function findForkMove(state, player) {
        const moves = generatePossibleMoves(state, player);
        for (let move of moves) {
            const newState = applyMove(state.slice(), move, player);
            let winOpportunities = 0;
            const nextMoves = generatePossibleMoves(newState, player);
            for (let nextMove of nextMoves) {
                const nextState = applyMove(newState.slice(), nextMove, player);
                if (checkWin(nextState, player).win) winOpportunities++;
            }
            if (winOpportunities >= 2) return move;
        }
        return null;
    }

    function findWinningMove(state, player) {
        const moves = generatePossibleMoves(state, player);
        for (let move of moves) {
            const newState = applyMove(state.slice(), move, player);
            if (checkWin(newState, player).win) return move;
        }
        return null;
    }

    function findBlockingMove(state, player) {
        const opponent = player === player1 ? player2 : player1;
        const moves = generatePossibleMoves(state, player);
        for (let move of moves) {
            const newState = applyMove(state.slice(), move, player);
            const oppMoves = generatePossibleMoves(newState, opponent);
            let canOppWin = false;
            for (let oppMove of oppMoves) {
                const oppState = applyMove(newState.slice(), oppMove, opponent);
                if (checkWin(oppState, opponent).win) {
                    canOppWin = true;
                    break;
                }
            }
            if (!canOppWin) return move;
        }
        return null;
    }

    function findCenterMove(state, player) {
        if (boardSize % 2 === 0) return null;
        const center = Math.floor(boardSize / 2) * boardSize + Math.floor(boardSize / 2);
        if (state[center] !== '') return null;
        const moves = generatePossibleMoves(state, player);
        for (let move of moves) {
            const to = typeof move === 'number' ? move : move.to;
            if (to === center) return move;
        }
        return null;
    }

    function findOppositeCornerMove(state, player) {
        const opponent = player === player1 ? player2 : player1;
        const cornerPairs = [
            { a: 0, b: (boardSize - 1) * boardSize + (boardSize - 1) },
            { a: boardSize - 1, b: (boardSize - 1) * boardSize },
        ];
        for (let pair of cornerPairs) {
            if (state[pair.a] === opponent && state[pair.b] === '') {
                const to = pair.b;
                const moves = generatePossibleMoves(state, player);
                for (let move of moves) {
                    const mto = typeof move === 'number' ? move : move.to;
                    if (mto === to) return move;
                }
            }
            if (state[pair.b] === opponent && state[pair.a] === '') {
                const to = pair.a;
                const moves = generatePossibleMoves(state, player);
                for (let move of moves) {
                    const mto = typeof move === 'number' ? move : move.to;
                    if (mto === to) return move;
                }
            }
        }
        return null;
    }

    function findEmptyCornerMove(state, player) {
        const corners = [0, boardSize - 1, (boardSize - 1) * boardSize, (boardSize - 1) * boardSize + boardSize - 1];
        const emptyCorners = corners.filter(c => state[c] === '');
        if (emptyCorners.length === 0) return null;
        const to = emptyCorners[0];
        const moves = generatePossibleMoves(state, player);
        for (let move of moves) {
            const mto = typeof move === 'number' ? move : move.to;
            if (mto === to) return move;
        }
        return null;
    }

    function findEmptySideMove(state, player) {
        const sides = [
            0 * boardSize + Math.floor(boardSize / 2),
            (boardSize - 1) * boardSize + Math.floor(boardSize / 2),
            Math.floor(boardSize / 2) * boardSize + 0,
            Math.floor(boardSize / 2) * boardSize + (boardSize - 1),
        ];
        const emptySides = sides.filter(s => state[s] === '');
        if (emptySides.length === 0) return null;
        const to = emptySides[0];
        const moves = generatePossibleMoves(state, player);
        for (let move of moves) {
            const mto = typeof move === 'number' ? move : move.to;
            if (mto === to) return move;
        }
        return null;
    }

    function findBestMove(state) {
        if (aiDifficulty === 1) return findRandomMove(state, player2);
        let move = findWinningMove(state, player2);
        if (move) return move;
        move = findBlockingMove(state, player2);
        if (move) return move;
        if (aiDifficulty === 2) {
            move = findForkMove(state, player2) || findCenterMove(state, player2) || 
                   findOppositeCornerMove(state, player2) || findEmptyCornerMove(state, player2) || 
                   findEmptySideMove(state, player2);
            if (move) return move;
        }
        return findBestMoveWithMinimax(state);
    }

    function updatePieceHistory(index, player) {
        if (!playerPieceHistory[player]) return;
        playerPieceHistory[player].push(index);
        if (gameMode === 'extended' && boardSize > 3 && playerPieceHistory[player].length > 4) {
            playerPieceHistory[player].shift();
            if (nextPieceHistoryIndex[player] > 0) nextPieceHistoryIndex[player]--;
        }
    }

    function saveMoveState() {
        moveHistory.push({
            gameState: gameState.slice(),
            currentPlayer,
            playerPieceHistory: JSON.parse(JSON.stringify(playerPieceHistory)),
            nextPieceHistoryIndex: { ...nextPieceHistoryIndex },
            selectedPieceIndex
        });
        if (moveHistory.length > 10) moveHistory.shift();
    }

    function undoMove() {
        if (moveHistory.length === 0 || !isGameActive || isAIMoving) {
            updateStatus('Cannot undo at this time.');
            return;
        }
        const lastMove = moveHistory.pop();
        if (!lastMove) return;

        gameState = lastMove.gameState;
        currentPlayer = lastMove.currentPlayer;
        playerPieceHistory = JSON.parse(JSON.stringify(lastMove.playerPieceHistory));
        nextPieceHistoryIndex = { ...lastMove.nextPieceHistoryIndex };
        selectedPieceIndex = lastMove.selectedPieceIndex;

        const cells = board.children;
        for (let i = 0; i < gameState.length; i++) {
            cells[i].textContent = gameState[i];
            cells[i].className = 'cell';
            if (gameState[i]) cells[i].classList.add(gameState[i].toLowerCase());
        }
        resetSelectedPiece();
        updateStatus(`It's ${currentPlayer}'s turn!`);
        if (selectedPieceIndex !== -1 && board.children[selectedPieceIndex]) {
            board.children[selectedPieceIndex].classList.add('selected-piece');
            const emptyPositions = gameState.reduce((acc, cell, idx) => {
                if (cell === '') acc.push(idx);
                return acc;
            }, []);
            emptyPositions.forEach(emptyIndex => {
                if (board.children[emptyIndex]) {
                    board.children[emptyIndex].classList.add('possible-move');
                }
            });
        }
    }

    function applyShiftingMove(move, player) {
        if (!move || !player || !board.children[move.from] || !board.children[move.to]) return;
        const { from, to } = move;
        const cellFrom = board.children[from];
        const cellTo = board.children[to];

        saveMoveState();
        cellFrom.classList.add('shifting');
        setTimeout(() => {
            gameState[to] = player;
            gameState[from] = '';
            cellTo.textContent = player;
            cellTo.classList.add(player.toLowerCase());
            cellFrom.textContent = '';
            cellFrom.classList.remove(player.toLowerCase(), 'shifting');
            cellTo.classList.add('placed');
            shiftSound.play().catch(() => {});
            setTimeout(() => cellTo.classList.remove('placed'), 500);

            const historyIndex = playerPieceHistory[player].indexOf(from);
            if (historyIndex !== -1) {
                playerPieceHistory[player][historyIndex] = to;
            } else {
                rebuildPieceHistory(gameState, player);
            }
            nextPieceHistoryIndex[player] = playerPieceHistory[player].length > 0 ? 
                (nextPieceHistoryIndex[player] + 1) % playerPieceHistory[player].length : -1;

            const winResult = checkWin(gameState, player);
            if (winResult.win) {
                updateStatus(`${player === player1 ? 'Player 1' : 'Player 2'} wins!`);
                highlightWinningCells(winResult.indices, player);
                updateStats('win');
                isGameActive = false;
            } else if (checkDraw(gameState)) {
                updateStatus("It's a draw!");
                updateStats('draw');
                isGameActive = false;
            } else {
                currentPlayer = player === player1 ? player2 : player1;
                updateStatus(`It's ${currentPlayer}'s turn!`);
                if (playerMode === 'single' && currentPlayer === player2) {
                    isAIMoving = true;
                    updateStatus("AI is thinking...");
                    setTimeout(aiMove, 500);
                }
            }
            resetSelectedPiece();
        }, 300);
    }

    function handleCellClick(event) {
        if (!isGameActive || isAIMoving) {
            updateStatus('Game is not active or AI is moving.');
            return;
        }

        const cell = event.target;
        const index = parseInt(cell.dataset.index);

        if (playerMode === 'single' && currentPlayer === player2) {
            updateStatus("AI is thinking... Please wait.");
            return;
        }

        const playerPiecesCount = gameState.filter(cell => cell === currentPlayer).length;
        const isPlacementPhase = gameMode === 'classic' || playerPiecesCount < 4 || boardSize === 3;

        if (gameMode === 'extended' && !isPlacementPhase) {
            const pieceToMoveIndex = getSequentialEarliestPieceIndex(gameState, currentPlayer);
            if (pieceToMoveIndex === -1) {
                updateStatus(`${currentPlayer}: No pieces to move. Game is a draw.`);
                updateStats('draw');
                isGameActive = false;
                return;
            }

            if (selectedPieceIndex === -1) {
                if (gameState[index] === currentPlayer && index === pieceToMoveIndex) {
                    saveMoveState();
                    selectedPieceIndex = index;
                    cell.classList.add('selected-piece');
                    updateStatus(`${currentPlayer}: Piece selected. Click an empty cell to move.`);

                    const emptyPositions = gameState.reduce((acc, cell, idx) => {
                        if (cell === '') acc.push(idx);
                        return acc;
                    }, []);
                    emptyPositions.forEach(emptyIndex => {
                        if (board.children[emptyIndex]) {
                            board.children[emptyIndex].classList.add('possible-move');
                        }
                    });
                } else if (gameState[index] === currentPlayer && index !== pieceToMoveIndex) {
                    updateStatus(`${currentPlayer}: You must move the piece at index ${pieceToMoveIndex}.`);
                    resetSelectedPiece();
                } else {
                    if (gameState[index] === '') {
                        updateStatus(`${currentPlayer}: Select the piece at index ${pieceToMoveIndex} to move.`);
                    } else {
                        updateStatus(`${currentPlayer}: That's not your piece.`);
                    }
                    resetSelectedPiece();
                }
            } else {
                const targetIndex = index;
                if (gameState[targetIndex] === '' && selectedPieceIndex === pieceToMoveIndex) {
                    const move = { from: selectedPieceIndex, to: targetIndex };
                    applyShiftingMove(move, currentPlayer);
                } else if (gameState[targetIndex] !== '') {
                    updateStatus(`${currentPlayer}: Invalid move. Click an empty cell.`);
                    resetSelectedPiece();
                } else if (selectedPieceIndex !== pieceToMoveIndex) {
                    updateStatus(`${currentPlayer}: You must move the piece at index ${pieceToMoveIndex}.`);
                    resetSelectedPiece();
                }
            }
        } else {
            if (gameState[index] === '') {
                saveMoveState();
                gameState[index] = currentPlayer;
                const cell = board.children[index];
                cell.textContent = currentPlayer;
                cell.classList.add(currentPlayer.toLowerCase());
                cell.classList.add('placed');
                placeSound.play().catch(() => {});
                setTimeout(() => cell.classList.remove('placed'), 500);

                updatePieceHistory(index, currentPlayer);

                const winResult = checkWin(gameState, currentPlayer);
                if (winResult.win) {
                    updateStatus(`${currentPlayer} wins!`);
                    highlightWinningCells(winResult.indices, currentPlayer);
                    updateStats('win');
                    isGameActive = false;
                } else if (checkDraw(gameState)) {
                    updateStatus("It's a draw!");
                    updateStats('draw');
                    isGameActive = false;
                } else {
                    currentPlayer = currentPlayer === player1 ? player2 : player1;
                    updateStatus(`It's ${currentPlayer}'s turn!`);
                    if (playerMode === 'single' && currentPlayer === player2) {
                        isAIMoving = true;
                        updateStatus("AI is thinking...");
                        setTimeout(aiMove, 500);
                    }
                }
            } else {
                updateStatus(`Cell ${index} is already occupied.`);
            }
        }
    }

    function aiMove() {
        if (!isGameActive || currentPlayer !== player2 || playerMode === 'two') {
            isAIMoving = false;
            return;
        }

        const possibleMoves = generatePossibleMoves(gameState, player2);
        if (possibleMoves.length === 0) {
            updateStatus("It's a draw!");
            updateStats('draw');
            isGameActive = false;
            isAIMoving = false;
            return;
        }

        const bestMove = findBestMove(gameState);
        if (bestMove !== null) {
            saveMoveState();
            if (typeof bestMove === 'number') {
                gameState[bestMove] = player2;
                const cell = board.children[bestMove];
                cell.textContent = player2;
                cell.classList.add(player2.toLowerCase());
                cell.classList.add('placed');
                placeSound.play().catch(() => {});
                setTimeout(() => cell.classList.remove('placed'), 500);

                updatePieceHistory(bestMove, player2);

                const winResult = checkWin(gameState, player2);
                if (winResult.win) {
                    updateStatus(`The machines have won! ${player2} wins!`);
                    highlightWinningCells(winResult.indices, player2);
                    updateStats('win');
                    isGameActive = false;
                } else if (checkDraw(gameState)) {
                    updateStatus("A fierce battle, it's a draw!");
                    updateStats('draw');
                    isGameActive = false;
                } else {
                    currentPlayer = player1;
                    updateStatus(`It's ${currentPlayer}'s turn!`);
                }
            } else {
                applyShiftingMove(bestMove, player2);
            }
        } else {
            updateStatus("AI could not find a valid move.");
            updateStats('draw');
            isGameActive = false;
        }
        isAIMoving = false;
    }

    function updateControlTiles() {
        document.querySelectorAll('.control-tile').forEach(tile => {
            tile.classList.remove('active');
            if (
                (tile.dataset.playerMode && tile.dataset.playerMode === playerMode) ||
                (tile.dataset.boardSize && parseInt(tile.dataset.boardSize) === boardSize) ||
                (tile.dataset.gameMode && tile.dataset.gameMode === gameMode) ||
                (tile.dataset.difficulty && parseInt(tile.dataset.difficulty) === aiDifficulty)
            ) {
                tile.classList.add('active');
            }
        });
        document.querySelector('.difficulty-group').style.display = playerMode === 'single' ? 'block' : 'none';
    }

    document.querySelectorAll('.control-tile').forEach(tile => {
        tile.addEventListener('click', () => {
            if (tile.dataset.playerMode) {
                playerMode = tile.dataset.playerMode;
            } else if (tile.dataset.boardSize) {
                boardSize = parseInt(tile.dataset.boardSize);
            } else if (tile.dataset.gameMode) {
                gameMode = tile.dataset.gameMode;
            } else if (tile.dataset.difficulty) {
                aiDifficulty = parseInt(tile.dataset.difficulty);
            }
            updateControlTiles();
            newGameButton.click();
        });
    });

    helpButton.addEventListener('click', () => {
        if (helpContent) helpContent.classList.toggle('hidden');
    });

    closeHelpButton.addEventListener('click', () => {
        if (helpContent) helpContent.classList.add('hidden');
    });

    undoButton.addEventListener('click', undoMove);

    newGameButton.addEventListener('click', () => {
        createBoard(boardSize);
        updateControlTiles();
        if (playerMode === 'single' && currentPlayer === player2) {
            isAIMoving = true;
            updateStatus("AI is thinking...");
            setTimeout(aiMove, 500);
        }
    });

    createBoard(boardSize);
    updateControlTiles();

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(error => console.error('Service Worker registration failed:', error));
    }
});
    