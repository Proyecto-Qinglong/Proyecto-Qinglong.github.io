(() => {
  const stage = document.getElementById("logo-stage");
  const rig = document.getElementById("logo-3d-rig");
  const extrusion = document.getElementById("logo-extrusion");
  const shadow = document.getElementById("logo-shadow");
  const aura = document.getElementById("logo-aura");
  const sheen = document.getElementById("logo-sheen");
  const canvas = document.getElementById("jade-particles");

  if (!stage || !rig || !extrusion) return;

  if (sheen && window.location.protocol !== "file:") {
    sheen.classList.add("has-mask");
  }

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Build multi-layered 3D extrusion slices behind the main logo
  const SLICE_COUNT = 10;
  const SLICE_STEP_PX = 1.6;
  const fragment = document.createDocumentFragment();

  for (let i = 1; i <= SLICE_COUNT; i++) {
    const slice = document.createElement("img");
    slice.src = "proyecto_jade_logo.png";
    slice.alt = "";
    slice.draggable = false;
    slice.className = "logo-slice";

    const depth = -(i * SLICE_STEP_PX);
    const brightness = Math.max(0.18, 0.56 - i * 0.036);
    slice.style.transform = `translateZ(${depth}px)`;
    slice.style.filter = `brightness(${brightness.toFixed(2)}) saturate(1.15)`;
    fragment.appendChild(slice);
  }
  extrusion.appendChild(fragment);

  // Physics & interaction state
  const state = {
    hovering: false,
    dragging: false,
    targetNx: 0,
    targetNy: 0,
    currentNx: 0,
    currentNy: 0,
    keyNx: 0,
    keyNy: 0,
    targetLift: 0,
    currentLift: 0,
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function updateTargetFromPointer(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const rawX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const rawY = ((clientY - rect.top) / rect.height) * 2 - 1;

    state.targetNx = clamp(rawX, -1.15, 1.15);
    state.targetNy = clamp(rawY, -1.15, 1.15);
  }

  stage.addEventListener("pointerenter", (e) => {
    state.hovering = true;
    state.targetLift = 1;
    stage.classList.add("is-active");
    updateTargetFromPointer(e.clientX, e.clientY);
  });

  stage.addEventListener("pointermove", (e) => {
    state.hovering = true;
    state.targetLift = state.dragging ? 1.25 : 1;
    stage.classList.add("is-active");
    updateTargetFromPointer(e.clientX, e.clientY);
  });

  stage.addEventListener("pointerdown", (e) => {
    state.dragging = true;
    state.hovering = true;
    state.targetLift = 1.25;
    stage.classList.add("is-active");
    stage.setPointerCapture?.(e.pointerId);
    updateTargetFromPointer(e.clientX, e.clientY);
  });

  function endDrag() {
    state.dragging = false;
    state.targetLift = state.hovering ? 1 : 0;
  }

  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  stage.addEventListener("pointerleave", () => {
    if (state.dragging) return;
    state.hovering = false;
    state.targetNx = 0;
    state.targetNy = 0;
    state.targetLift = 0;
    stage.classList.remove("is-active");
  });

  // Keyboard support for moving up, down, left, right when focused
  const pressedKeys = new Set();

  function syncKeyboardTarget() {
    let kx = 0;
    let ky = 0;
    if (pressedKeys.has("ArrowLeft") || pressedKeys.has("a") || pressedKeys.has("A")) kx -= 0.85;
    if (pressedKeys.has("ArrowRight") || pressedKeys.has("d") || pressedKeys.has("D")) kx += 0.85;
    if (pressedKeys.has("ArrowUp") || pressedKeys.has("w") || pressedKeys.has("W")) ky -= 0.85;
    if (pressedKeys.has("ArrowDown") || pressedKeys.has("s") || pressedKeys.has("S")) ky += 0.85;

    state.keyNx = kx;
    state.keyNy = ky;

    if (kx !== 0 || ky !== 0) {
      stage.classList.add("is-active");
    } else if (!state.hovering) {
      stage.classList.remove("is-active");
    }
  }

  stage.addEventListener("keydown", (e) => {
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "W", "A", "S", "D"].includes(e.key)
    ) {
      e.preventDefault();
      pressedKeys.add(e.key);
      syncKeyboardTarget();
    }
  });

  stage.addEventListener("keyup", (e) => {
    pressedKeys.delete(e.key);
    syncKeyboardTarget();
  });

  stage.addEventListener("blur", () => {
    pressedKeys.clear();
    syncKeyboardTarget();
  });

  // Main 3D animation loop
  const startTime = performance.now();

  function animateLogo(now) {
    const elapsed = (now - startTime) * 0.001;
    const isKeyboardActive = state.keyNx !== 0 || state.keyNy !== 0;

    // Gentle idle float when untouched
    let idleX = 0;
    let idleY = 0;
    let idleFloat = 0;

    if (!prefersReducedMotion && !state.hovering && !isKeyboardActive) {
      idleX = Math.sin(elapsed * 0.85) * 0.16;
      idleY = Math.cos(elapsed * 0.7) * 0.14;
      idleFloat = Math.sin(elapsed * 1.35) * 5;
    }

    const goalNx = isKeyboardActive ? state.keyNx : state.hovering ? state.targetNx : idleX;
    const goalNy = isKeyboardActive ? state.keyNy : state.hovering ? state.targetNy : idleY;
    const goalLift = isKeyboardActive ? 1 : state.targetLift;

    const ease = prefersReducedMotion ? 0.25 : 0.095;
    state.currentNx += (goalNx - state.currentNx) * ease;
    state.currentNy += (goalNy - state.currentNy) * ease;
    state.currentLift += (goalLift - state.currentLift) * ease;

    // Tilt + directional movement (up, down, left, right)
    const dragBoost = state.dragging ? 1.22 : 1;
    const rotateY = state.currentNx * 19 * dragBoost;
    const rotateX = -state.currentNy * 16 * dragBoost;
    const moveX = state.currentNx * 24 * dragBoost;
    const moveY = state.currentNy * 20 * dragBoost + idleFloat;
    const moveZ = state.currentLift * 18;

    rig.style.transform =
      `translate3d(${moveX.toFixed(2)}px, ${moveY.toFixed(2)}px, ${moveZ.toFixed(2)}px) ` +
      `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;

    // Dynamic shadow shifts opposite to logo tilt & translation
    if (shadow) {
      const shX = -state.currentNx * 20;
      const shY = 24 - state.currentNy * 16;
      const shScale = 0.96 - state.currentLift * 0.025;
      shadow.style.transform = `translate3d(${shX.toFixed(2)}px, ${shY.toFixed(2)}px, -44px) scale(${shScale.toFixed(3)})`;
    }

    // Aura shifts gently with logo
    if (aura) {
      const auraX = state.currentNx * 14;
      const auraY = state.currentNy * 12;
      aura.style.transform = `translate3d(${auraX.toFixed(2)}px, ${auraY.toFixed(2)}px, 0)`;
      aura.style.opacity = (0.72 + state.currentLift * 0.28).toFixed(2);
    }

    // Specular sheen tracks cursor position across the logo surface
    if (sheen) {
      const sheenX = 50 + state.currentNx * 42;
      const sheenY = 50 + state.currentNy * 42;
      sheen.style.setProperty("--sheen-x", `${sheenX.toFixed(1)}%`);
      sheen.style.setProperty("--sheen-y", `${sheenY.toFixed(1)}%`);
    }

    requestAnimationFrame(animateLogo);
  }

  requestAnimationFrame(animateLogo);

  // Ambient floating jade & gold particles on background canvas
  if (canvas && !prefersReducedMotion) {
    const ctx = canvas.getContext("2d");
    if (ctx) {
      let width = 0;
      let height = 0;
      const particles = [];
      const PARTICLE_COUNT = 34;

      function resizeCanvas() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      function createParticle(randomY = false) {
        const isGold = Math.random() < 0.28;
        return {
          x: Math.random() * width,
          y: randomY ? Math.random() * height : height + Math.random() * 40,
          radius: 1 + Math.random() * 2.1,
          speedY: 0.15 + Math.random() * 0.35,
          driftX: (Math.random() - 0.5) * 0.25,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.16 + Math.random() * 0.42,
          color: isGold ? "246, 213, 122" : "52, 211, 153",
        };
      }

      resizeCanvas();
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        particles.push(createParticle(true));
      }

      window.addEventListener("resize", resizeCanvas);

      function renderParticles(time) {
        ctx.clearRect(0, 0, width, height);
        const t = time * 0.001;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.y -= p.speedY;
          p.x += p.driftX + Math.sin(t + p.phase) * 0.14;

          if (p.y < -12) {
            particles[i] = createParticle(false);
            continue;
          }
          if (p.x < -12) p.x = width + 10;
          if (p.x > width + 12) p.x = -10;

          const px = p.x - state.currentNx * 8;
          const py = p.y - state.currentNy * 6;
          const pulse = 0.72 + Math.sin(t * 1.4 + p.phase) * 0.28;

          ctx.beginPath();
          ctx.arc(px, py, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.color}, ${(p.alpha * pulse).toFixed(3)})`;
          ctx.fill();
        }

        requestAnimationFrame(renderParticles);
      }

      requestAnimationFrame(renderParticles);
    }
  }
})();
