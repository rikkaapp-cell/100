// 100-Cell Calculation App Logic

// App State
const state = {
  theme: 'dark',
  gameState: 'setup', // 'setup', 'playing', 'paused', 'finished'
  operator: 'addition', // 'addition', 'subtraction', 'multiplication', 'division'
  difficulty: 'easy', // 'easy', 'medium', 'custom'
  customRange: { min: 1, max: 9 },
  autoMoveDir: 'right', // 'right', 'down', 'none'
  
  // Grid numbers
  rowNumbers: [],
  colNumbers: [],
  // Division specific problems: grid of {a, b, answer}
  divProblems: [],
  
  // Timer
  startTime: 0,
  elapsedTime: 0,
  timerInterval: null,
  
  // Game results
  userAnswers: {}, // key: 'row-col', value: number
  correctCount: 0,
  history: [],
  deferredPrompt: null
};

// DOM Elements
const themeToggle = document.getElementById('theme-toggle');
const installBtn = document.getElementById('install-btn');
const setupPanel = document.getElementById('setup-panel');
const gamePanel = document.getElementById('game-panel');
const resultsPanel = document.getElementById('results-panel');
const historySection = document.getElementById('history-section');

const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
const resumeBtn = document.getElementById('resume-btn');
const abortBtn = document.getElementById('abort-btn');
const submitBtn = document.getElementById('submit-btn');
const retryBtn = document.getElementById('retry-btn');
const backToSetupBtn = document.getElementById('back-to-setup-btn');
const clearHistoryBtn = document.getElementById('clear-history-btn');

const timerDisplay = document.getElementById('timer-display');
const pauseOverlay = document.getElementById('pause-overlay');
const mathGrid = document.getElementById('math-grid');

const resultTime = document.getElementById('result-time');
const resultScore = document.getElementById('result-score');
const resultAvgSpeed = document.getElementById('result-avg-speed');

const customRangeSettings = document.getElementById('custom-range-settings');
const customMinInput = document.getElementById('custom-min');
const customMaxInput = document.getElementById('custom-max');
const autoMoveDirSelect = document.getElementById('auto-move-dir');
const historyList = document.getElementById('history-list');
const historyChart = document.getElementById('history-chart');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  loadHistory();
  renderHistory();
  drawHistoryChart();
  setupEventListeners();
});

// --- Theme & Settings Persistence ---
function loadSettings() {
  // Theme
  const savedTheme = localStorage.getItem('theme') || 'dark';
  state.theme = savedTheme;
  document.documentElement.setAttribute('data-theme', savedTheme);
  
  // Auto Move Direction
  const savedMoveDir = localStorage.getItem('autoMoveDir') || 'right';
  state.autoMoveDir = savedMoveDir;
  autoMoveDirSelect.value = savedMoveDir;
}

function saveSettings() {
  localStorage.setItem('theme', state.theme);
  localStorage.setItem('autoMoveDir', state.autoMoveDir);
}

// --- History Persistence ---
function loadHistory() {
  const savedHistory = localStorage.getItem('calc_history');
  if (savedHistory) {
    try {
      state.history = JSON.parse(savedHistory);
    } catch (e) {
      state.history = [];
    }
  }
}

function saveHistory() {
  localStorage.setItem('calc_history', JSON.stringify(state.history));
}

// --- Event Listeners Setup ---
function setupEventListeners() {
  // Theme Toggle
  themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    saveSettings();
    drawHistoryChart(); // Redraw chart to match theme colors
  });

  // Operator selection
  document.querySelectorAll('[data-operator]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('[data-operator]').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      e.target.classList.add('active');
      e.target.setAttribute('aria-pressed', 'true');
      state.operator = e.target.dataset.operator;
    });
  });

  // Difficulty selection
  document.querySelectorAll('[data-diff]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('[data-diff]').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      e.target.classList.add('active');
      e.target.setAttribute('aria-pressed', 'true');
      state.difficulty = e.target.dataset.diff;
      
      if (state.difficulty === 'custom') {
        customRangeSettings.classList.add('show');
      } else {
        customRangeSettings.classList.remove('show');
      }
    });
  });

  // Custom range validation
  customMinInput.addEventListener('change', () => {
    let min = parseInt(customMinInput.value) || 0;
    let max = parseInt(customMaxInput.value) || 1;
    if (min < 0) min = 0;
    if (min >= max) max = min + 1;
    customMinInput.value = min;
    customMaxInput.value = max;
    state.customRange = { min, max };
  });

  customMaxInput.addEventListener('change', () => {
    let min = parseInt(customMinInput.value) || 0;
    let max = parseInt(customMaxInput.value) || 1;
    if (max > 99) max = 99;
    if (max <= min) min = Math.max(0, max - 1);
    customMinInput.value = min;
    customMaxInput.value = max;
    state.customRange = { min, max };
  });

  // Auto Move Selector
  autoMoveDirSelect.addEventListener('change', (e) => {
    state.autoMoveDir = e.target.value;
    saveSettings();
  });

  // Game buttons
  startBtn.addEventListener('click', startGame);
  pauseBtn.addEventListener('click', pauseGame);
  resumeBtn.addEventListener('click', resumeGame);
  abortBtn.addEventListener('click', abortGame);
  submitBtn.addEventListener('click', submitGame);
  retryBtn.addEventListener('click', restartGame);
  backToSetupBtn.addEventListener('click', () => {
    showPanel('setup');
  });

  clearHistoryBtn.addEventListener('click', () => {
    if (confirm('すべての成績履歴を消去しますか？')) {
      state.history = [];
      saveHistory();
      renderHistory();
      drawHistoryChart();
    }
  });

  // Auto pause when tab is inactive
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.gameState === 'playing') {
      pauseGame();
    }
  });

  // PWA Install Prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredPrompt = e;
    if (installBtn) {
      installBtn.classList.remove('hidden');
    }
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!state.deferredPrompt) return;
      state.deferredPrompt.prompt();
      const { outcome } = await state.deferredPrompt.userChoice;
      console.log(`User response to the install prompt: ${outcome}`);
      state.deferredPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  window.addEventListener('appinstalled', () => {
    console.log('PWA was installed successfully!');
    state.deferredPrompt = null;
    if (installBtn) {
      installBtn.classList.add('hidden');
    }
  });
}

// --- Navigation helper ---
function showPanel(panelName) {
  state.gameState = panelName;
  
  setupPanel.classList.add('hidden');
  gamePanel.classList.add('hidden');
  resultsPanel.classList.add('hidden');
  
  if (panelName === 'setup') {
    setupPanel.classList.remove('hidden');
    historySection.classList.remove('hidden');
    drawHistoryChart(); // Ensure chart scales correctly
  } else if (panelName === 'playing') {
    gamePanel.classList.remove('hidden');
    historySection.classList.add('hidden');
  } else if (panelName === 'finished') {
    resultsPanel.classList.remove('hidden');
    historySection.classList.remove('hidden');
    drawHistoryChart();
  }
}

// --- Game Logic ---

// Helper to generate non-repeating random arrays
function generateRandomNumbers(min, max, count) {
  const numbers = [];
  const range = max - min + 1;
  
  // If the pool of numbers is smaller than count, allow repetition
  if (range < count) {
    for (let i = 0; i < count; i++) {
      numbers.push(Math.floor(Math.random() * range) + min);
    }
  } else {
    // Generate unique numbers
    const pool = [];
    for (let i = min; i <= max; i++) {
      pool.push(i);
    }
    // Shuffle pool and take 'count' numbers
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let i = 0; i < count; i++) {
      numbers.push(pool[i]);
    }
  }
  return numbers;
}

function generateGridNumbers() {
  let min = 1, max = 9;
  
  if (state.difficulty === 'medium') {
    // Multiplication is easier with smaller numbers, even on medium
    if (state.operator === 'multiplication') {
      min = 2;
      max = 12;
    } else {
      min = 10;
      max = 25;
    }
  } else if (state.difficulty === 'custom') {
    min = state.customRange.min;
    max = state.customRange.max;
  }
  
  state.rowNumbers = generateRandomNumbers(min, max, 10);
  state.colNumbers = generateRandomNumbers(min, max, 10);
  
  // Specialized problem generation for division to ensure clean numbers
  if (state.operator === 'division') {
    state.divProblems = [];
    for (let r = 0; r < 10; r++) {
      state.divProblems[r] = [];
      for (let c = 0; c < 10; c++) {
        // We want simple divisions: b (divisor) and result (quotient) should be within reasonable range
        // resulting in a = b * result
        let b = 0, result = 0;
        if (state.difficulty === 'easy') {
          b = Math.floor(Math.random() * 8) + 2;      // Divisor 2 to 9
          result = Math.floor(Math.random() * 9) + 1; // Quotient 1 to 9
        } else if (state.difficulty === 'medium') {
          b = Math.floor(Math.random() * 11) + 2;     // Divisor 2 to 12
          result = Math.floor(Math.random() * 19) + 2;// Quotient 2 to 20
        } else {
          // Custom
          const rMin = state.customRange.min || 1;
          const rMax = state.customRange.max || 9;
          b = Math.floor(Math.random() * (rMax - rMin + 1)) + rMin;
          if (b === 0) b = 1; // Prevent division by zero
          result = Math.floor(Math.random() * (rMax - rMin + 1)) + rMin;
        }
        
        const a = b * result; // Divident
        state.divProblems[r][c] = {
          divident: a,
          divisor: b,
          answer: result
        };
      }
    }
  }
}

function getOperatorSymbol() {
  switch (state.operator) {
    case 'addition': return '＋';
    case 'subtraction': return 'ー';
    case 'multiplication': return '×';
    case 'division': return '÷';
    default: return '?';
  }
}

function calculateCorrectAnswer(r, c) {
  const rowNum = state.rowNumbers[r];
  const colNum = state.colNumbers[c];
  
  switch (state.operator) {
    case 'addition':
      return rowNum + colNum;
    case 'subtraction':
      return rowNum - colNum;
    case 'multiplication':
      return rowNum * colNum;
    case 'division':
      return state.divProblems[r][c].answer;
    default:
      return 0;
  }
}

function buildGridDOM() {
  mathGrid.innerHTML = '';
  
  // 1. Corner Header (Operator Symbol)
  const corner = document.createElement('div');
  corner.className = 'grid-cell cell-header-corner';
  corner.textContent = getOperatorSymbol();
  mathGrid.appendChild(corner);
  
  // 2. Top Row Headers (Column numbers)
  for (let c = 0; c < 10; c++) {
    const header = document.createElement('div');
    header.className = 'grid-cell cell-header-top';
    header.id = `col-header-${c}`;
    // For division, top headers are not used directly as independent vectors, but we put a placeholder or blank.
    // To make it look like a real grid, let's keep headers but adapt behavior.
    header.textContent = state.operator === 'division' ? '÷' : state.colNumbers[c];
    mathGrid.appendChild(header);
  }
  
  // 3. Grid Rows
  for (let r = 0; r < 10; r++) {
    // Row Header (Left side)
    const header = document.createElement('div');
    header.className = 'grid-cell cell-header-left';
    header.id = `row-header-${r}`;
    header.textContent = state.operator === 'division' ? '問' : state.rowNumbers[r];
    mathGrid.appendChild(header);
    
    // 10 Input cells for this row
    for (let c = 0; c < 10; c++) {
      const cellWrapper = document.createElement('div');
      cellWrapper.className = 'grid-cell cell-input-wrapper';
      
      const input = document.createElement('input');
      input.type = 'number';
      input.className = 'cell-input';
      input.id = `cell-${r}-${c}`;
      input.dataset.row = r;
      input.dataset.col = c;
      input.setAttribute('aria-label', `行 ${r + 1}, 列 ${c + 1} の回答入力欄`);
      
      // If division, display the specific division problem inside the cell (small layout placeholder or watermark)
      if (state.operator === 'division') {
        const prob = state.divProblems[r][c];
        input.placeholder = `${prob.divident}÷${prob.divisor}`;
      }
      
      cellWrapper.appendChild(input);
      mathGrid.appendChild(cellWrapper);
      
      // Event listeners for cell
      setupCellEvents(input);
    }
  }
}

function setupCellEvents(input) {
  const r = parseInt(input.dataset.row);
  const c = parseInt(input.dataset.col);

  // Focus highlighters
  input.addEventListener('focus', () => {
    // Highlight headers
    document.getElementById(`row-header-${r}`).classList.add('active-header');
    document.getElementById(`col-header-${c}`).classList.add('active-header');
    
    // Highlight inputs in same row and column
    document.querySelectorAll('.cell-input-wrapper').forEach(wrapper => {
      const cell = wrapper.querySelector('input');
      const cellR = parseInt(cell.dataset.row);
      const cellC = parseInt(cell.dataset.col);
      
      if (cellR === r || cellC === c) {
        wrapper.classList.add('active-row-col');
      } else {
        wrapper.classList.remove('active-row-col');
      }
    });
  });

  input.addEventListener('blur', () => {
    document.getElementById(`row-header-${r}`).classList.remove('active-header');
    document.getElementById(`col-header-${c}`).classList.remove('active-header');
    
    document.querySelectorAll('.cell-input-wrapper').forEach(wrapper => {
      wrapper.classList.remove('active-row-col');
    });
  });

  // Track input changes to enable/disable submit button
  input.addEventListener('input', () => {
    checkGridCompletion();
  });

  // Keyboard navigation
  input.addEventListener('keydown', (e) => {
    let nextR = r;
    let nextC = c;
    let handled = false;

    switch (e.key) {
      case 'ArrowUp':
        nextR = Math.max(0, r - 1);
        handled = true;
        break;
      case 'ArrowDown':
        nextR = Math.min(9, r + 1);
        handled = true;
        break;
      case 'ArrowLeft':
        nextC = Math.max(0, c - 1);
        handled = true;
        break;
      case 'ArrowRight':
        nextC = Math.min(9, c + 1);
        handled = true;
        break;
      case 'Enter':
        // Move according to configuration
        if (state.autoMoveDir === 'right') {
          nextC = c + 1;
          if (nextC > 9) {
            nextC = 0;
            nextR = Math.min(9, r + 1);
          }
        } else if (state.autoMoveDir === 'down') {
          nextR = r + 1;
          if (nextR > 9) {
            nextR = 0;
            nextC = Math.min(9, c + 1);
          }
        }
        handled = true;
        break;
      case 'Tab':
        // Native Tab handles moving forward, we can let it be, 
        // but custom Arrow controls give a better experience.
        break;
    }

    if (handled) {
      const nextInput = document.getElementById(`cell-${nextR}-${nextC}`);
      if (nextInput) {
        nextInput.focus();
        nextInput.select(); // Highlight existing content for easy overwriting
        e.preventDefault();
      }
    }
  });
}

function checkGridCompletion() {
  let filledCount = 0;
  document.querySelectorAll('.cell-input').forEach(input => {
    if (input.value !== '') filledCount++;
  });
  
  // Enable answer check button if at least one cell has input, but we prefer 100% filled.
  // We can let them submit early, but disable if 0 inputs.
  submitBtn.disabled = (filledCount === 0);
}

// --- Timer Control ---
function startTimer() {
  state.startTime = Date.now() - state.elapsedTime;
  state.timerInterval = setInterval(() => {
    state.elapsedTime = Date.now() - state.startTime;
    timerDisplay.textContent = formatTime(state.elapsedTime);
  }, 10); // Update every 10ms
}

function stopTimer() {
  clearInterval(state.timerInterval);
}

function formatTime(ms) {
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  
  const mStr = minutes.toString().padStart(2, '0');
  const sStr = seconds.toString().padStart(2, '0');
  const hStr = hundredths.toString().padStart(2, '0');
  
  return `${mStr}:${sStr}.${hStr}`;
}

// --- Main Game Flow Actions ---
function startGame() {
  state.elapsedTime = 0;
  state.userAnswers = {};
  
  generateGridNumbers();
  buildGridDOM();
  checkGridCompletion();
  
  showPanel('playing');
  startTimer();
  
  // Focus the first cell immediately
  setTimeout(() => {
    const firstCell = document.getElementById('cell-0-0');
    if (firstCell) firstCell.focus();
  }, 300);
}

function pauseGame() {
  if (state.gameState !== 'playing') return;
  
  stopTimer();
  state.gameState = 'paused';
  pauseOverlay.classList.add('show');
  pauseBtn.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3l14 9-14 9V3z"/></svg>
    再開する
  `;
}

function resumeGame() {
  if (state.gameState !== 'paused') return;
  
  startTimer();
  state.gameState = 'playing';
  pauseOverlay.classList.remove('show');
  pauseBtn.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
    一時停止
  `;
  
  // Focus first empty or last active input
  const inputs = Array.from(document.querySelectorAll('.cell-input'));
  const firstEmpty = inputs.find(input => input.value === '');
  if (firstEmpty) {
    firstEmpty.focus();
  } else {
    inputs[0].focus();
  }
}

// Handler for when pauseBtn is clicked dynamically (serves as toggle)
pauseBtn.addEventListener('click', () => {
  if (state.gameState === 'playing') {
    pauseGame();
  } else if (state.gameState === 'paused') {
    resumeGame();
  }
});

function abortGame() {
  if (confirm('現在の計算を中断して設定に戻りますか？')) {
    stopTimer();
    showPanel('setup');
  }
}

function submitGame() {
  stopTimer();
  
  // Grade
  let correct = 0;
  let total = 100;
  
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      const input = document.getElementById(`cell-${r}-${c}`);
      const userVal = parseInt(input.value);
      const correctVal = calculateCorrectAnswer(r, c);
      
      // Store in state
      state.userAnswers[`${r}-${c}`] = isNaN(userVal) ? null : userVal;
      
      // Mark input visual indicators
      if (userVal === correctVal) {
        correct++;
        input.classList.add('correct');
        input.classList.remove('incorrect');
      } else {
        input.classList.add('incorrect');
        input.classList.remove('correct');
        
        // Append small correct value helper badge to show correct answer on hover/focus
        const wrapper = input.parentElement;
        const badge = document.createElement('span');
        badge.className = 'error-badge';
        badge.textContent = correctVal;
        badge.title = `正解: ${correctVal}`;
        wrapper.appendChild(badge);
      }
      
      // Make inputs read-only
      input.disabled = true;
    }
  }
  
  state.correctCount = correct;
  const scorePercent = Math.round((correct / total) * 100);
  const avgTimePerCell = (state.elapsedTime / total / 1000).toFixed(2);
  
  // Set values on results panel
  resultTime.textContent = formatTime(state.elapsedTime);
  resultScore.textContent = `${scorePercent}% (${correct}/${total})`;
  if (scorePercent === 100) {
    resultScore.className = 'value success';
  } else if (scorePercent >= 80) {
    resultScore.className = 'value';
    resultScore.style.color = 'var(--accent-color)';
  } else {
    resultScore.className = 'value';
    resultScore.style.color = 'var(--error-color)';
  }
  resultAvgSpeed.textContent = `${avgTimePerCell}秒`;
  
  // Save record to history
  const record = {
    date: new Date().toISOString(),
    operator: state.operator,
    difficulty: state.difficulty,
    elapsedTime: state.elapsedTime,
    score: scorePercent,
    correct: correct
  };
  
  state.history.unshift(record); // Prepend to history
  if (state.history.length > 50) {
    state.history.pop(); // Cap at 50 records
  }
  
  saveHistory();
  renderHistory();
  
  // Trigger animations/confetti if perfect score
  if (scorePercent === 100) {
    triggerConfetti();
  }
  
  showPanel('finished');
}

function restartGame() {
  startGame();
}

// --- History Rendering & Custom Visualization Chart ---
function renderHistory() {
  historyList.innerHTML = '';
  
  if (state.history.length === 0) {
    historyList.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 2rem;">履歴がまだありません。計算を完了させましょう！</div>';
    return;
  }
  
  state.history.forEach(item => {
    const dateObj = new Date(item.date);
    const dateStr = `${dateObj.getMonth() + 1}/${dateObj.getDate()} ${dateObj.getHours().toString().padStart(2, '0')}:${dateObj.getMinutes().toString().padStart(2, '0')}`;
    
    let opSymbol = '';
    switch (item.operator) {
      case 'addition': opSymbol = '＋'; break;
      case 'subtraction': opSymbol = 'ー'; break;
      case 'multiplication': opSymbol = '×'; break;
      case 'division': opSymbol = '÷'; break;
    }
    
    let diffStr = '';
    switch (item.difficulty) {
      case 'easy': diffStr = '初級'; break;
      case 'medium': diffStr = '中級'; break;
      case 'custom': diffStr = 'カスタム'; break;
    }
    
    const div = document.createElement('div');
    div.className = 'history-item';
    
    const isLow = item.score < 80;
    
    div.innerHTML = `
      <div class="history-details">
        <div style="font-weight: 600;">${opSymbol} 計算 (${diffStr})</div>
        <div class="history-meta">${dateStr}</div>
      </div>
      <div class="history-stats">
        <div class="history-time">${formatTime(item.elapsedTime)}</div>
        <div class="history-score ${isLow ? 'low' : ''}">${item.score}%</div>
      </div>
    `;
    
    historyList.appendChild(div);
  });
}

// Lightweight Chart Drawer using Canvas
function drawHistoryChart() {
  if (!historyChart) return;
  
  const ctx = historyChart.getContext('2d');
  const parent = historyChart.parentElement;
  
  // Set dynamic resolution matching container width
  const dpr = window.devicePixelRatio || 1;
  const width = parent.clientWidth;
  const height = parent.clientHeight;
  
  historyChart.width = width * dpr;
  historyChart.height = height * dpr;
  historyChart.style.width = width + 'px';
  historyChart.style.height = height + 'px';
  ctx.scale(dpr, dpr);
  
  ctx.clearRect(0, 0, width, height);
  
  // Limit to last 7 matches for chart readability
  const chartData = [...state.history].slice(0, 7).reverse();
  
  if (chartData.length < 2) {
    // Show info message inside canvas
    ctx.fillStyle = state.theme === 'dark' ? '#94a3b8' : '#64748b';
    ctx.font = '14px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('推移グラフを表示するには、2つ以上の成績履歴が必要です。', width / 2, height / 2);
    return;
  }
  
  const paddingLeft = 40;
  const paddingRight = 20;
  const paddingTop = 30;
  const paddingBottom = 40;
  
  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;
  
  // Find Min and Max Times for scaling (Y-axis)
  const times = chartData.map(d => d.elapsedTime);
  const maxTime = Math.max(...times);
  const minTime = Math.min(...times);
  const timeDiff = maxTime - minTime || 10000; // avoid divide by zero
  
  // Add 15% padding top and bottom to time range
  const yMax = maxTime + timeDiff * 0.15;
  const yMin = Math.max(0, minTime - timeDiff * 0.15);
  const yScale = yMax - yMin;
  
  // Theme Colors
  const accentColor = state.theme === 'dark' ? '#6366f1' : '#3b82f6';
  const gridColor = state.theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  const textColor = state.theme === 'dark' ? '#94a3b8' : '#64748b';
  
  // Draw Grid Lines (Y-Axis splits)
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.fillStyle = textColor;
  ctx.font = '10px monospace';
  ctx.textAlign = 'right';
  
  const yGridSplits = 4;
  for (let i = 0; i <= yGridSplits; i++) {
    const ratio = i / yGridSplits;
    const yVal = yMin + ratio * yScale;
    const yPos = paddingTop + chartHeight - ratio * chartHeight;
    
    // Line
    ctx.beginPath();
    ctx.moveTo(paddingLeft, yPos);
    ctx.lineTo(width - paddingRight, yPos);
    ctx.stroke();
    
    // Label (Formatted in MM:SS)
    const secTotal = yVal / 1000;
    const min = Math.floor(secTotal / 60);
    const sec = Math.floor(secTotal % 60);
    ctx.fillText(`${min}:${sec.toString().padStart(2, '0')}`, paddingLeft - 8, yPos + 3);
  }
  
  // Draw X-Axis Labels & Points
  const xStep = chartWidth / (chartData.length - 1);
  const points = [];
  
  chartData.forEach((d, idx) => {
    const xPos = paddingLeft + idx * xStep;
    const yPos = paddingTop + chartHeight - ((d.elapsedTime - yMin) / yScale) * chartHeight;
    points.push({ x: xPos, y: yPos, record: d });
  });
  
  // Draw Area under line
  ctx.beginPath();
  ctx.moveTo(points[0].x, paddingTop + chartHeight);
  points.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(points[points.length - 1].x, paddingTop + chartHeight);
  ctx.closePath();
  
  const areaGradient = ctx.createLinearGradient(0, paddingTop, 0, paddingTop + chartHeight);
  if (state.theme === 'dark') {
    areaGradient.addColorStop(0, 'rgba(99, 102, 241, 0.25)');
    areaGradient.addColorStop(1, 'rgba(99, 102, 241, 0.00)');
  } else {
    areaGradient.addColorStop(0, 'rgba(59, 130, 246, 0.2)');
    areaGradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');
  }
  ctx.fillStyle = areaGradient;
  ctx.fill();
  
  // Draw Connective line
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    // Smooth bezier transition helper (optional, linear is simpler)
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  
  // Draw individual nodes
  points.forEach((p, idx) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, 2 * Math.PI);
    ctx.fillStyle = accentColor;
    ctx.fill();
    ctx.strokeStyle = state.theme === 'dark' ? '#0b0f19' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Label text (e.g. operator symbol)
    ctx.fillStyle = textColor;
    ctx.font = '10px Outfit, sans-serif';
    ctx.textAlign = 'center';
    
    let opSymbol = '';
    switch (p.record.operator) {
      case 'addition': opSymbol = '＋'; break;
      case 'subtraction': opSymbol = 'ー'; break;
      case 'multiplication': opSymbol = '×'; break;
      case 'division': opSymbol = '÷'; break;
    }
    
    ctx.fillText(opSymbol, p.x, paddingTop + chartHeight + 15);
    ctx.fillText(`${p.record.score}%`, p.x, paddingTop + chartHeight + 28);
  });
}

// Window resizing handler for history chart
window.addEventListener('resize', () => {
  if (state.gameState === 'setup' || state.gameState === 'finished') {
    drawHistoryChart();
  }
});

// --- Simple Canvas Confetti Effect (for Perfect score) ---
function triggerConfetti() {
  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.top = '0';
  canvas.style.left = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '999';
  document.body.appendChild(canvas);
  
  const ctx = canvas.getContext('2d');
  let width = canvas.width = window.innerWidth;
  let height = canvas.height = window.innerHeight;
  
  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });
  
  const colors = ['#f43f5e', '#10b981', '#3b82f6', '#fbbf24', '#a855f7', '#ec4899'];
  const confetti = [];
  
  for (let i = 0; i < 150; i++) {
    confetti.push({
      x: Math.random() * width,
      y: Math.random() * height - height,
      size: Math.random() * 6 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      speed: Math.random() * 4 + 2,
      rotation: Math.random() * 360,
      rotationSpeed: Math.random() * 4 - 2
    });
  }
  
  function update() {
    ctx.clearRect(0, 0, width, height);
    
    let finished = true;
    confetti.forEach(c => {
      c.y += c.speed;
      c.x += Math.sin(c.y / 30) * 0.5;
      c.rotation += c.rotationSpeed;
      
      if (c.y < height) {
        finished = false;
      }
      
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rotation * Math.PI / 180);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size);
      ctx.restore();
    });
    
    if (!finished) {
      requestAnimationFrame(update);
    } else {
      canvas.remove();
    }
  }
  
  update();
}
