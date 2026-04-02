const CORRECT_PIN = "041316";
const PHOTO_SRC = "assets/final-photo.jpeg";
const CINEMATIC_DURATION = 10000;

const experience = document.querySelector(".experience");
const heartShell = document.getElementById("heartShell");
const heartAssembly = document.getElementById("heartAssembly");
const heartLeftGroup = document.getElementById("heartLeftGroup");
const heartRightGroup = document.getElementById("heartRightGroup");
const dragHandle = document.getElementById("dragHandle");
const crackLayers = Array.from(document.querySelectorAll(".crack-layer"));
const hammer = document.getElementById("hammer");
const impactRing = document.getElementById("impactRing");
const scrollPaper = document.getElementById("scrollPaper");
const scrollRail = document.getElementById("scrollRail");
const scrollLeading = document.getElementById("scrollLeading");
const messageMask = document.getElementById("messageMask");
const scrollMessage = document.getElementById("scrollMessage");
const lockTrigger = document.getElementById("lockTrigger");
const statusBar = document.getElementById("statusBar");

const lockModal = document.getElementById("lockModal");
const lockModalBackdrop = document.getElementById("lockModalBackdrop");
const lockPanel = document.getElementById("lockPanel");
const lockClose = document.getElementById("lockClose");
const pinSlots = Array.from(document.querySelectorAll(".pin-slot"));
const pinKeypad = document.getElementById("pinKeypad");
const pinHelper = document.getElementById("pinHelper");

const cinematicOverlay = document.getElementById("cinematicOverlay");
const cinematicPhotoSeed = document.getElementById("cinematicPhotoSeed");
const finalStage = document.getElementById("finalStage");
const finalPhoto = document.getElementById("finalPhoto");
const finalQuestion = document.getElementById("finalQuestion");
const questionActions = document.getElementById("questionActions");
const yesButton = document.getElementById("yesButton");
const noButton = document.getElementById("noButton");
const questionAnswer = document.getElementById("questionAnswer");

const crackAudio = document.getElementById("crackAudio");
const paperAudio = document.getElementById("paperAudio");
const celebrationAudio = document.getElementById("celebrationAudio");
const dialogueAudio = document.getElementById("dialogueAudio");
const keypadAudio = document.getElementById("keypadAudio");

const dustCanvas = document.getElementById("dustCanvas");
const dustCtx = dustCanvas.getContext("2d");
const confettiCanvas = document.getElementById("confettiCanvas");
const confettiCtx = confettiCanvas.getContext("2d");

const state = {
  phase: "heart",
  crackStage: 0,
  maxCrackStages: crackLayers.length,
  isSplit: false,
  isDragging: false,
  openProgress: 0,
  targetProgress: 0,
  dragStartX: 0,
  dragStartProgress: 0,
  dragDistance: 280,
  paperMinWidth: 180,
  paperMaxWidth: 620,
  fullMessageWidth: 0,
  pin: "",
  inputLocked: false,
  lockReady: false,
  photoPrepared: false,
  cinematicTimer: null,
  questionTimer: null,
  paperLoopActive: false,
  confettiActiveUntil: 0,
};

const dustParticles = [];
const confettiParticles = [];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

function getClientPoint(event) {
  if ("touches" in event && event.touches[0]) {
    return { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }

  if ("changedTouches" in event && event.changedTouches[0]) {
    return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
  }

  return {
    x: typeof event.clientX === "number" ? event.clientX : window.innerWidth / 2,
    y: typeof event.clientY === "number" ? event.clientY : window.innerHeight / 2,
  };
}

function setStatus(copy) {
  statusBar.textContent = copy;
}

function restartClassAnimation(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

function playClip(audio, options = {}) {
  const { volume = 1, reset = true } = options;
  audio.volume = volume;
  if (reset) {
    audio.currentTime = 0;
  }

  const playPromise = audio.play();
  if (playPromise?.catch) {
    playPromise.catch(() => {});
  }
}

function stopLoop(audio) {
  audio.pause();
  audio.currentTime = 0;
}

function fadeInAudio(audio, targetVolume = 0.65, duration = 2200) {
  audio.volume = 0.01;
  audio.currentTime = 0;

  const playPromise = audio.play();
  if (playPromise?.catch) {
    playPromise.catch(() => {});
  }

  const start = performance.now();
  function step(now) {
    const progress = clamp((now - start) / duration, 0, 1);
    audio.volume = lerp(0.01, targetVolume, progress);
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}

function primeMedia() {
  [crackAudio, paperAudio, celebrationAudio, dialogueAudio, keypadAudio].forEach((audio) => {
    audio.load();
  });
}

function vibratePulse(duration) {
  if ("vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

function resizeCanvases() {
  const ratio = window.devicePixelRatio || 1;
  [dustCanvas, confettiCanvas].forEach((canvas) => {
    canvas.width = Math.floor(window.innerWidth * ratio);
    canvas.height = Math.floor(window.innerHeight * ratio);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  });

  dustCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  confettiCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function measureLayout() {
  state.dragDistance = clamp(window.innerWidth * (window.innerWidth < 760 ? 0.22 : 0.28), 88, 280);
  state.paperMinWidth = clamp(window.innerWidth * 0.34, 160, 220);
  state.paperMaxWidth = clamp(window.innerWidth * (window.innerWidth < 760 ? 0.96 : 0.68), 308, 720);
  state.fullMessageWidth = scrollMessage.scrollWidth + 10;
  updateSplitVisuals();
}

function updateSplitVisuals() {
  if (!state.isSplit) {
    heartLeftGroup.style.transform = "";
    heartRightGroup.style.transform = "";
    dragHandle.style.transform = "";
    scrollPaper.style.width = `${state.paperMinWidth}px`;
    messageMask.style.width = "0px";
    scrollMessage.style.transform = "";
    crackLayers.forEach((layer) => {
      layer.style.opacity = "";
    });
    return;
  }

  const progress = clamp(state.openProgress, 0, 1);
  const isMobile = window.innerWidth < 760;
  const baseSplit = isMobile ? 12 : 24;
  const leftX = lerp(-baseSplit, -(baseSplit + (isMobile ? 14 : 20)), progress);
  const leftY = lerp(-2, isMobile ? -8 : -11, progress);
  const rightX = lerp(baseSplit, baseSplit + state.dragDistance, progress);
  const rightY = lerp(2, isMobile ? 7 : 9, progress);
  const leftRotation = lerp(-3, isMobile ? -8 : -11, progress);
  const rightRotation = lerp(3, isMobile ? 10 : 12, progress);
  const paperWidth = lerp(state.paperMinWidth, state.paperMaxWidth, progress);
  const textPadding = isMobile ? 20 : 42;
  const availableTextWidth = Math.max(0, paperWidth - scrollLeading.offsetWidth - textPadding);
  const messageScale = state.fullMessageWidth > 0 ? Math.min(1, availableTextWidth / state.fullMessageWidth) : 1;
  const scaledMessageWidth = state.fullMessageWidth * messageScale;
  const messageWidth = scaledMessageWidth * progress;
  const leftTransform = `translate(${leftX}px, ${leftY}px) rotate(${leftRotation}deg)`;
  const rightTransform = `translate(${rightX}px, ${rightY}px) rotate(${rightRotation}deg)`;
  const crackFade = 1 - clamp((progress - 0.02) / 0.16, 0, 1);

  heartLeftGroup.style.transform = leftTransform;
  heartRightGroup.style.transform = rightTransform;
  dragHandle.style.transform = rightTransform;
  scrollPaper.style.width = `${paperWidth}px`;
  messageMask.style.width = `${messageWidth}px`;
  scrollMessage.style.transform = `scale(${messageScale})`;

  crackLayers.forEach((layer) => {
    if (layer.classList.contains("is-active")) {
      layer.style.opacity = `${crackFade}`;
    }
  });

  if (!state.lockReady && progress >= 0.9) {
    state.lockReady = true;
    lockTrigger.classList.add("is-visible");
  }

  if (state.lockReady) {
    setStatus("The letter is fully revealed. Tap Unlock to open the passcode panel.");
  } else if (state.phase === "scroll") {
    setStatus("Drag the right heart half outward to unfold the letter.");
  }
}

function animateScene() {
  state.openProgress += (state.targetProgress - state.openProgress) * 0.14;

  if (Math.abs(state.targetProgress - state.openProgress) < 0.0015) {
    state.openProgress = state.targetProgress;
  }

  updateSplitVisuals();
  renderDustParticles();
  renderConfettiParticles();
  requestAnimationFrame(animateScene);
}

function getHeartCenter() {
  const rect = heartShell.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height * 0.42,
  };
}

function spawnDustBurst(count = 22) {
  const center = getHeartCenter();
  for (let index = 0; index < count; index += 1) {
    dustParticles.push({
      x: center.x + (Math.random() - 0.5) * 26,
      y: center.y + (Math.random() - 0.5) * 26,
      vx: (Math.random() - 0.5) * 2.2,
      vy: -Math.random() * 1.8 - 0.3,
      size: Math.random() * 4 + 2,
      life: 1,
      decay: Math.random() * 0.018 + 0.012,
      hue: 12 + Math.random() * 18,
    });
  }
}

function renderDustParticles() {
  dustCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  dustParticles.forEach((particle) => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.02;
    particle.life -= particle.decay;

    dustCtx.beginPath();
    dustCtx.fillStyle = `hsla(${particle.hue}, 92%, 78%, ${particle.life})`;
    dustCtx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    dustCtx.fill();
  });

  for (let index = dustParticles.length - 1; index >= 0; index -= 1) {
    if (dustParticles[index].life <= 0) {
      dustParticles.splice(index, 1);
    }
  }
}

function spawnConfettiBurst() {
  const burstCount = 180;
  for (let index = 0; index < burstCount; index += 1) {
    confettiParticles.push({
      x: window.innerWidth / 2 + (Math.random() - 0.5) * 240,
      y: window.innerHeight * 0.28 + (Math.random() - 0.5) * 80,
      vx: (Math.random() - 0.5) * 6,
      vy: Math.random() * -5 - 2,
      gravity: 0.08 + Math.random() * 0.05,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.2,
      size: Math.random() * 8 + 4,
      life: 1,
      decay: Math.random() * 0.008 + 0.004,
      color: ["#ffe2b6", "#ff9fbd", "#ffd7e2", "#ff5d87", "#fff5ef"][Math.floor(Math.random() * 5)],
    });
  }

  state.confettiActiveUntil = performance.now() + 5500;
}

function renderConfettiParticles() {
  const now = performance.now();

  if (state.confettiActiveUntil && now < state.confettiActiveUntil && Math.random() < 0.08) {
    confettiParticles.push({
      x: Math.random() * window.innerWidth,
      y: -20,
      vx: (Math.random() - 0.5) * 1.8,
      vy: Math.random() * 1.6 + 0.8,
      gravity: 0.05 + Math.random() * 0.03,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.18,
      size: Math.random() * 10 + 3,
      life: 1,
      decay: Math.random() * 0.005 + 0.002,
      color: ["#ffe2b6", "#ff9fbd", "#ffd7e2", "#ff5d87", "#fff5ef"][Math.floor(Math.random() * 5)],
    });
  }

  confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  confettiParticles.forEach((piece) => {
    piece.x += piece.vx;
    piece.y += piece.vy;
    piece.vy += piece.gravity;
    piece.rotation += piece.spin;
    piece.life -= piece.decay;

    confettiCtx.save();
    confettiCtx.translate(piece.x, piece.y);
    confettiCtx.rotate(piece.rotation);
    confettiCtx.fillStyle = piece.color;
    confettiCtx.globalAlpha = Math.max(piece.life, 0);
    confettiCtx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    confettiCtx.restore();
  });

  for (let index = confettiParticles.length - 1; index >= 0; index -= 1) {
    const piece = confettiParticles[index];
    if (piece.life <= 0 || piece.y > window.innerHeight + 40) {
      confettiParticles.splice(index, 1);
    }
  }
}

function triggerImpact() {
  restartClassAnimation(hammer, "is-swinging");
  restartClassAnimation(impactRing, "is-active");
  heartShell.classList.add("is-shaking");
  window.setTimeout(() => {
    heartShell.classList.remove("is-shaking");
  }, 620);
}

function crackHeart() {
  if (state.phase !== "heart") {
    return;
  }

  primeMedia();
  triggerImpact();
  playClip(crackAudio, { volume: 0.92 });
  vibratePulse(18);
  spawnDustBurst();

  if (state.crackStage < state.maxCrackStages) {
    crackLayers[state.crackStage].classList.add("is-active");
    state.crackStage += 1;

    const stageMessages = [
      "The first fracture has appeared. Keep going.",
      "The cracks are spreading across the heart.",
      "The shell is weakening. A few more touches will open it.",
      "One last strike will split the heart apart.",
    ];

    setStatus(stageMessages[Math.min(state.crackStage - 1, stageMessages.length - 1)]);
    return;
  }

  splitHeartOpen();
}

function splitHeartOpen() {
  state.isSplit = true;
  state.phase = "scroll";
  state.lockReady = false;
  state.targetProgress = window.innerWidth < 760 ? 0.12 : 0.08;
  lockTrigger.classList.remove("is-visible");
  heartShell.classList.add("is-split");
  scrollRail.setAttribute("aria-hidden", "false");
  experience.dataset.phase = "scroll";
  updateSplitVisuals();
  setStatus("The heart has opened. Drag the right half outward to unfold the hidden letter.");
}

function startPaperLoop() {
  if (state.paperLoopActive) {
    return;
  }

  state.paperLoopActive = true;
  paperAudio.volume = 0.42;
  const playPromise = paperAudio.play();
  if (playPromise?.catch) {
    playPromise.catch(() => {});
  }
}

function stopPaperLoop() {
  if (!state.paperLoopActive) {
    return;
  }

  state.paperLoopActive = false;
  paperAudio.pause();
  paperAudio.currentTime = 0;
}

function startDrag(event) {
  if (!state.isSplit || state.phase !== "scroll" || state.isDragging) {
    return;
  }

  const point = getClientPoint(event);
  if (event.cancelable) {
    event.preventDefault();
  }

  state.isDragging = true;
  heartShell.classList.add("is-dragging");
  state.dragStartX = point.x;
  state.dragStartProgress = state.targetProgress;
  dragHandle.setPointerCapture?.(event.pointerId);
  startPaperLoop();
  setStatus("Keep dragging to the right and the letter will continue to unfold.");
}

function moveDrag(event) {
  if (!state.isDragging) {
    return;
  }

  const point = getClientPoint(event);
  if (event.cancelable) {
    event.preventDefault();
  }

  const delta = point.x - state.dragStartX;
  const progressDelta = delta / state.dragDistance;
  state.targetProgress = clamp(state.dragStartProgress + progressDelta, 0, 1);
}

function endDrag(event) {
  if (!state.isDragging) {
    return;
  }

  state.isDragging = false;
  heartShell.classList.remove("is-dragging");
  dragHandle.releasePointerCapture?.(event.pointerId);

  const restingProgress = window.innerWidth < 760 ? 0.12 : 0.08;
  const completionThreshold = window.innerWidth < 760 ? 0.7 : 0.82;

  if (state.targetProgress > completionThreshold) {
    state.targetProgress = 1;
    state.lockReady = true;
    lockTrigger.classList.add("is-visible");
  } else if (state.targetProgress < restingProgress) {
    state.targetProgress = restingProgress;
  }

  stopPaperLoop();

  if (state.targetProgress < 0.3) {
    setStatus("The name is peeking through. Pull the right half farther to open the scroll.");
  }
}

function updatePinDisplay() {
  pinSlots.forEach((slot, index) => {
    slot.classList.toggle("filled", index < state.pin.length);
  });
}

function resetPinPanel() {
  state.pin = "";
  state.inputLocked = false;
  updatePinDisplay();
  lockPanel.classList.remove("is-error", "is-success");
}

function openLockModal() {
  if (!lockTrigger.classList.contains("is-visible")) {
    return;
  }

  state.phase = "lock";
  experience.dataset.phase = "lock";
  stopPaperLoop();
  lockModal.classList.add("is-active");
  lockModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  resetPinPanel();
  pinHelper.textContent = "Each digit lands with sound. The panel checks automatically after six numbers.";
  setStatus("Enter the six-digit passcode.");
}

function closeLockModal({ keepPhase = false } = {}) {
  lockModal.classList.remove("is-active");
  lockModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");

  if (!keepPhase) {
    state.phase = "scroll";
    experience.dataset.phase = "scroll";
    setStatus("Return to the heart and unlock the hidden memory.");
  }
}

function prepareFinalPhoto() {
  if (state.photoPrepared) {
    return;
  }

  state.photoPrepared = true;
  const photoLoader = new Image();
  photoLoader.addEventListener("load", () => {
    finalPhoto.src = PHOTO_SRC;
    cinematicPhotoSeed.style.backgroundImage = `url("${PHOTO_SRC}")`;
  });
  photoLoader.src = PHOTO_SRC;
}

function resetQuestionPrompt() {
  window.clearTimeout(state.questionTimer);
  finalStage.classList.remove("is-question-ready");
  finalStage.classList.remove("is-love-confirmed");
  finalQuestion.setAttribute("aria-hidden", "true");
  questionAnswer.classList.remove("is-visible");
  questionAnswer.textContent = "I knew it 😁";
  yesButton.disabled = false;
  noButton.disabled = false;
  noButton.style.left = "";
  noButton.style.top = "";
  noButton.style.transform = "";
  noButton.style.opacity = "";
}

function anchorNoButton() {
  const noRect = noButton.getBoundingClientRect();
  const actionsRect = questionActions.getBoundingClientRect();
  const anchorX = actionsRect.right - noRect.width;
  const anchorY = actionsRect.top;

  noButton.style.left = `${anchorX}px`;
  noButton.style.top = `${anchorY}px`;
  noButton.style.transform = "translate(0, 0)";
}

function moveNoButton(avoidClientX = window.innerWidth / 2, avoidClientY = window.innerHeight / 2) {
  const noRect = noButton.getBoundingClientRect();
  const yesRect = yesButton.getBoundingClientRect();
  const margin = 16;
  const maxX = Math.max(margin, window.innerWidth - noRect.width - margin);
  const maxY = Math.max(margin, window.innerHeight - noRect.height - margin);
  let targetX = margin;
  let targetY = margin;
  let attempts = 0;

  while (attempts < 14) {
    const xZoneStart = avoidClientX < window.innerWidth / 2 ? window.innerWidth * 0.55 : margin;
    const xZoneEnd = avoidClientX < window.innerWidth / 2 ? maxX : window.innerWidth * 0.45;
    targetX = clamp(xZoneStart + Math.random() * Math.max(20, xZoneEnd - xZoneStart), margin, maxX);
    targetY = clamp(margin + Math.random() * Math.max(20, maxY - margin), margin, maxY);

    const distanceToCursor = Math.hypot(targetX - avoidClientX, targetY - avoidClientY);
    const overlapsYes =
      targetX < yesRect.right + 16 &&
      targetX + noRect.width > yesRect.left - 16 &&
      targetY < yesRect.bottom + 16 &&
      targetY + noRect.height > yesRect.top - 16;

    if (distanceToCursor > 110 && !overlapsYes) {
      break;
    }

    attempts += 1;
  }

  noButton.style.left = `${targetX}px`;
  noButton.style.top = `${targetY}px`;
  noButton.style.transform = "translate(0, 0)";
}

function showQuestionPrompt() {
  finalStage.classList.add("is-question-ready");
  finalQuestion.setAttribute("aria-hidden", "false");
  finalStage.classList.remove("is-love-confirmed");
  anchorNoButton();
  setStatus("One last question has appeared.");
}

function handleNoEscape(event) {
  if (!finalStage.classList.contains("is-question-ready") || noButton.disabled) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  moveNoButton(event.clientX || window.innerWidth / 2, event.clientY || window.innerHeight / 2);
}

function handleNoEscapeTouch(event) {
  if (!finalStage.classList.contains("is-question-ready") || noButton.disabled) {
    return;
  }
  const touch = event.touches[0] || event.changedTouches[0];
  event.preventDefault();
  event.stopPropagation();
  moveNoButton(touch?.clientX || window.innerWidth / 2, touch?.clientY || window.innerHeight / 2);
}

function handleYesAnswer() {
  finalStage.classList.add("is-love-confirmed");
  questionAnswer.classList.add("is-visible");
  questionAnswer.textContent = "I knew it 😁";
  yesButton.disabled = true;
  noButton.disabled = true;
  noButton.style.opacity = "0";
  setStatus("The answer was exactly what it should be.");
}

function finishReveal() {
  state.phase = "final";
  experience.dataset.phase = "final";
  dialogueAudio.pause();
  cinematicOverlay.classList.remove("is-active");
  cinematicOverlay.setAttribute("aria-hidden", "true");
  finalStage.classList.add("is-active");
  finalStage.setAttribute("aria-hidden", "false");

  if (!finalPhoto.src) {
    finalPhoto.src = PHOTO_SRC;
  }

  resetQuestionPrompt();
  spawnConfettiBurst();
  fadeInAudio(celebrationAudio, 0.68, 2600);
  setStatus("The hidden memory is fully revealed.");
  state.questionTimer = window.setTimeout(showQuestionPrompt, 6000);
}

function startCinematicSequence() {
  prepareFinalPhoto();
  closeLockModal({ keepPhase: true });

  state.phase = "cinematic";
  experience.dataset.phase = "cinematic";
  experience.classList.add("is-cinematic");
  cinematicOverlay.classList.add("is-active");
  cinematicOverlay.setAttribute("aria-hidden", "false");
  setStatus("The passcode is correct. The memory is building toward the reveal.");

  playClip(dialogueAudio, { volume: 0.86 });

  window.clearTimeout(state.cinematicTimer);
  state.cinematicTimer = window.setTimeout(() => {
    finishReveal();
  }, CINEMATIC_DURATION);
}

function validatePin() {
  if (state.inputLocked || state.pin.length < 6) {
    return;
  }

  state.inputLocked = true;
  playClip(keypadAudio, { volume: 0.72 });

  if (state.pin === CORRECT_PIN) {
    lockPanel.classList.remove("is-error");
    lockPanel.classList.add("is-success");
    pinHelper.textContent = "Correct code. Hold on while the memory opens.";

    window.setTimeout(() => {
      startCinematicSequence();
    }, 580);

    return;
  }

  lockPanel.classList.remove("is-success");
  restartClassAnimation(lockPanel, "is-error");
  pinHelper.textContent = "That code did not unlock the memory. Try again.";
  setStatus("The code was incorrect.");

  window.setTimeout(() => {
    resetPinPanel();
  }, 780);
}

function handleKeypadInput(button) {
  if (state.inputLocked) {
    return;
  }

  playClip(keypadAudio, { volume: 0.52 });

  const digit = button.dataset.value;
  const action = button.dataset.action;

  if (digit && state.pin.length < 6) {
    state.pin += digit;
    updatePinDisplay();
    if (state.pin.length === 6) {
      window.setTimeout(validatePin, 180);
    }
    return;
  }

  if (action === "clear") {
    state.pin = "";
    updatePinDisplay();
    pinHelper.textContent = "Cleared. Enter the six-digit passcode again.";
  }

  if (action === "delete") {
    state.pin = state.pin.slice(0, -1);
    updatePinDisplay();
  }
}

heartAssembly.addEventListener("click", crackHeart);
heartAssembly.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    crackHeart();
  }
});

dragHandle.addEventListener("pointerdown", startDrag);
dragHandle.addEventListener("touchstart", startDrag, { passive: false });
window.addEventListener("pointermove", moveDrag);
window.addEventListener("touchmove", moveDrag, { passive: false });
window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);
window.addEventListener("touchend", endDrag, { passive: false });
window.addEventListener("touchcancel", endDrag, { passive: false });

lockTrigger.addEventListener("click", openLockModal);
lockClose.addEventListener("click", () => closeLockModal());
lockModalBackdrop.addEventListener("click", () => closeLockModal());

pinKeypad.addEventListener("click", (event) => {
  const button = event.target.closest(".pin-key");
  if (!button) {
    return;
  }
  handleKeypadInput(button);
});

yesButton.addEventListener("click", handleYesAnswer);
noButton.addEventListener("mouseenter", handleNoEscape);
noButton.addEventListener("mousemove", handleNoEscape);
noButton.addEventListener("pointerdown", handleNoEscape);
noButton.addEventListener("click", handleNoEscape);
noButton.addEventListener("touchstart", handleNoEscapeTouch, { passive: false });

window.addEventListener("resize", () => {
  resizeCanvases();
  measureLayout();
  if (finalStage.classList.contains("is-question-ready") && !questionAnswer.classList.contains("is-visible")) {
    anchorNoButton();
  }
});

resizeCanvases();
measureLayout();
updatePinDisplay();
animateScene();
