const setupScreen = document.getElementById("setup-screen");
const gameScreen = document.getElementById("game-screen");
const resultScreen = document.getElementById("result-screen");

const difficultyGroup = document.getElementById("difficulty-group");
const operationGroup = document.getElementById("operation-group");
const countGroup = document.getElementById("count-group");
const startBtn = document.getElementById("start-btn");
const quitBtn = document.getElementById("quit-btn");
const restartBtn = document.getElementById("restart-btn");
const answerForm = document.getElementById("answer-form");
const answerInput = document.getElementById("answer-input");
const submitBtn = answerForm.querySelector('button[type="submit"]');
const feedbackEl = document.getElementById("feedback");
const questionTextEl = document.getElementById("question-text");
const questionNumEl = document.getElementById("question-num");
const questionTotalEl = document.getElementById("question-total");
const scoreEl = document.getElementById("score");
const streakEl = document.getElementById("streak");
const remainingEl = document.getElementById("remaining");
const resultSummaryEl = document.getElementById("result-summary");

const DIFFICULTY_RANGES = {
  easy: { max: 10, allowNegative: false, allowFraction: false },
  medium: { max: 100, allowNegative: false, allowFraction: false },
  hard: { max: 20, allowNegative: true, allowFraction: true },
};

let state = null;

function setupChipGroup(group, { multi }) {
  group.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;

    if (multi) {
      chip.classList.toggle("active");
      const anyActive = group.querySelector(".chip.active");
      if (!anyActive) chip.classList.add("active");
    } else {
      group.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
    }
  });
}

setupChipGroup(difficultyGroup, { multi: false });
setupChipGroup(operationGroup, { multi: true });
setupChipGroup(countGroup, { multi: false });

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

function makeFraction(max) {
  const denom = randInt(2, 6);
  const numer = randInt(1, denom * max);
  return { numer, denom };
}

function gcd(a, b) {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
}

function generateQuestion(difficulty, operations) {
  const range = DIFFICULTY_RANGES[difficulty];
  const op = pick(operations);

  if (range.allowFraction && Math.random() < 0.3) {
    const a = makeFraction(range.max);
    const b = makeFraction(range.max);
    let numer, denom, text;

    if (op === "add") {
      numer = a.numer * b.denom + b.numer * a.denom;
      denom = a.denom * b.denom;
      text = `${a.numer}/${a.denom} + ${b.numer}/${b.denom} = ?`;
    } else if (op === "sub") {
      numer = a.numer * b.denom - b.numer * a.denom;
      denom = a.denom * b.denom;
      text = `${a.numer}/${a.denom} − ${b.numer}/${b.denom} = ?`;
    } else if (op === "mul") {
      numer = a.numer * b.numer;
      denom = a.denom * b.denom;
      text = `${a.numer}/${a.denom} × ${b.numer}/${b.denom} = ?`;
    } else {
      numer = a.numer * b.denom;
      denom = a.denom * b.numer;
      text = `${a.numer}/${a.denom} ÷ ${b.numer}/${b.denom} = ?`;
    }

    const g = gcd(numer, denom) || 1;
    numer /= g;
    denom /= g;
    if (denom < 0) {
      numer = -numer;
      denom = -denom;
    }

    return {
      text,
      checkAnswer: (raw) => {
        const val = parseFraction(raw);
        if (val === null) return false;
        return Math.abs(val.numer * denom - val.denom * numer) < 1e-9;
      },
      answerLabel: denom === 1 ? `${numer}` : `${numer}/${denom}`,
    };
  }

  let a = randInt(range.allowNegative ? -range.max : 1, range.max);
  let b = randInt(range.allowNegative ? -range.max : 1, range.max);
  let text, answer;

  if (op === "add") {
    answer = a + b;
    text = `${a} + ${b} = ?`;
  } else if (op === "sub") {
    if (!range.allowNegative && a < b) [a, b] = [b, a];
    answer = a - b;
    text = `${a} − ${b} = ?`;
  } else if (op === "mul") {
    a = randInt(range.allowNegative ? -12 : 1, 12);
    b = randInt(range.allowNegative ? -12 : 1, 12);
    answer = a * b;
    text = `${a} × ${b} = ?`;
  } else {
    b = randInt(1, 12);
    answer = randInt(range.allowNegative ? -12 : 1, 12);
    a = answer * b;
    text = `${a} ÷ ${b} = ?`;
  }

  return {
    text,
    checkAnswer: (raw) => {
      const val = parseFloat(raw);
      return !Number.isNaN(val) && Math.abs(val - answer) < 1e-9;
    },
    answerLabel: `${answer}`,
  };
}

function parseFraction(raw) {
  const trimmed = raw.trim();
  if (trimmed.includes("/")) {
    const [n, d] = trimmed.split("/").map(Number);
    if (Number.isNaN(n) || Number.isNaN(d) || d === 0) return null;
    return { numer: n, denom: d };
  }
  const val = parseFloat(trimmed);
  if (Number.isNaN(val)) return null;
  return { numer: val, denom: 1 };
}

function getSelectedDifficulty() {
  return difficultyGroup.querySelector(".chip.active").dataset.difficulty;
}

function getSelectedOperations() {
  return [...operationGroup.querySelectorAll(".chip.active")].map((c) => c.dataset.op);
}

function getSelectedCount() {
  return parseInt(countGroup.querySelector(".chip.active").dataset.count, 10);
}

function showScreen(screen) {
  [setupScreen, gameScreen, resultScreen].forEach((s) => s.classList.add("hidden"));
  screen.classList.remove("hidden");
}

function startGame() {
  const difficulty = getSelectedDifficulty();
  const operations = getSelectedOperations();
  const total = getSelectedCount();

  state = {
    difficulty,
    operations,
    total,
    index: 0,
    score: 0,
    streak: 0,
    current: null,
  };

  questionTotalEl.textContent = total;
  updateStats();
  showScreen(gameScreen);
  nextQuestion();
}

function updateStats() {
  scoreEl.textContent = state.score;
  streakEl.textContent = state.streak;
  remainingEl.textContent = state.total - state.index;
}

function nextQuestion() {
  if (state.index >= state.total) {
    endGame();
    return;
  }
  state.index += 1;
  state.current = generateQuestion(state.difficulty, state.operations);
  questionNumEl.textContent = state.index;
  questionTextEl.textContent = state.current.text;
  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";
  answerInput.value = "";
  updateStats();
  answerInput.focus();
}

function endGame() {
  resultSummaryEl.textContent =
    `你在 ${state.total} 題中答對了 ${state.score} 題\n` +
    `最佳連續答對次數：${state.bestStreak || state.streak}`;
  showScreen(resultScreen);
}

// 手機上點「送出」按鈕預設會把焦點從輸入框搶走，導致虛擬鍵盤收合；
// 阻擋按鈕搶焦點，讓輸入框全程保持focus，鍵盤才不會在換題時消失。
submitBtn.addEventListener("mousedown", (e) => e.preventDefault());
submitBtn.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });

answerForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!state || !state.current) return;

  const correct = state.current.checkAnswer(answerInput.value);

  if (correct) {
    state.score += 1;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak || 0, state.streak);
    feedbackEl.textContent = "答對了！";
    feedbackEl.className = "feedback correct";
  } else {
    state.streak = 0;
    feedbackEl.textContent = `答錯了，正確答案是 ${state.current.answerLabel}`;
    feedbackEl.className = "feedback wrong";
  }

  updateStats();
  setTimeout(nextQuestion, correct ? 600 : 1400);
});

startBtn.addEventListener("click", startGame);
quitBtn.addEventListener("click", endGame);
restartBtn.addEventListener("click", () => showScreen(setupScreen));
