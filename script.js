/* ==========================================================================
   SHIVANGI MAURYA — DALJIT-STYLE INTERACTIVE ENGINE
   Moonlit ocean canvas + stars + moon reflection + floating glyphs, scroll
   progress ring, lo-fi Web Audio pad, PIN-locked marks & real email form.
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  initLoader();
  initMoonlitOcean();
  initScrollReveal();
  initChaptersAndRing();
  initHeroOrbit();
  initAboutTabs();
  initMobileMenu();
  initAmbientSound();
});

function initLoader() {
  const loader = document.getElementById("loader");
  if (!loader) return;
  window.setTimeout(() => loader.classList.add("hide"), 1100);
}

/* MOONLIT OCEAN & STARFIELD CANVAS */
function initMoonlitOcean() {
  const canvas = document.getElementById("worldCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let w = 0, h = 0, stars = [], floats = [], birds = [], scrollRatio = 0;
  const glyphs = ["{}", "[]", "()", "<>", "=>", ";", "&&", "</>", "::", "//"];

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;

    const starCount = Math.min(180, Math.floor((w * h) / 6800));
    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.56,
      r: Math.random() * 1.4 + 0.35,
      phase: Math.random() * Math.PI * 2
    }));

    const floatCount = Math.min(14, Math.max(7, Math.floor(w / 110)));
    floats = Array.from({ length: floatCount }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.6,
      g: glyphs[Math.floor(Math.random() * glyphs.length)],
      vx: (Math.random() - 0.5) * 0.16,
      vy: (Math.random() - 0.5) * 0.12,
      alpha: Math.random() * 0.14 + 0.05,
      size: Math.random() * 10 + 12
    }));

    birds = Array.from({ length: 5 }, (_, i) => ({
      x: (w * 0.18 * i) + Math.random() * 100,
      y: h * (0.14 + Math.random() * 0.16),
      vx: 0.25 + Math.random() * 0.2,
      flap: Math.random() * Math.PI * 2
    }));
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollRatio = Math.min(1, Math.max(0, window.scrollY / max));
  }, { passive: true });

  let t = 0;
  function frame() {
    t += 0.012;
    ctx.clearRect(0, 0, w, h);
    const horizonY = h * (0.57 + scrollRatio * 0.04);

    // Night sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, "#050713");
    sky.addColorStop(0.58, "#090f28");
    sky.addColorStop(1, "#101b3d");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY);

    // Stars
    for (const s of stars) {
      const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2 + s.phase));
      ctx.fillStyle = `rgba(232, 240, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moon
    const moonX = w * 0.74 - scrollRatio * w * 0.18;
    const moonY = h * 0.22 + Math.sin(t * 0.3) * 6;
    const moonR = Math.min(w, h) * 0.068;

    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.4);
    halo.addColorStop(0, "rgba(180, 224, 255, 0.24)");
    halo.addColorStop(0.45, "rgba(127, 233, 210, 0.08)");
    halo.addColorStop(1, "rgba(6, 8, 20, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 4.4, 0, Math.PI * 2);
    ctx.fill();

    const moonGrad = ctx.createRadialGradient(moonX - moonR * 0.25, moonY - moonR * 0.25, moonR * 0.1, moonX, moonY, moonR);
    moonGrad.addColorStop(0, "#f5f9ff");
    moonGrad.addColorStop(0.75, "#c9e2ff");
    moonGrad.addColorStop(1, "#8bb9e8");
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Minimal origami birds near the moon
    ctx.strokeStyle = "rgba(210, 232, 255, 0.45)";
    ctx.lineWidth = 1.2;
    for (const b of birds) {
      b.x += b.vx;
      if (b.x > w + 40) b.x = -40;
      const wing = Math.sin(t * 3.8 + b.flap) * 4;
      ctx.beginPath();
      ctx.moveTo(b.x - 8, b.y + wing);
      ctx.quadraticCurveTo(b.x - 3, b.y - 3, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 3, b.y - 3, b.x + 8, b.y + wing);
      ctx.stroke();
    }

    // Floating code glyphs
    for (const f of floats) {
      f.x += f.vx; f.y += f.vy;
      if (f.x < -30) f.x = w + 30;
      if (f.x > w + 30) f.x = -30;
      if (f.y < 20) f.y = horizonY - 20;
      if (f.y > horizonY - 12) f.y = 20;
      ctx.font = `500 ${f.size}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = `rgba(159, 214, 255, ${f.alpha})`;
      ctx.fillText(f.g, f.x, f.y);
    }

    // Ocean base
    const sea = ctx.createLinearGradient(0, horizonY, 0, h);
    sea.addColorStop(0, "#0b1533");
    sea.addColorStop(0.5, "#060b1d");
    sea.addColorStop(1, "#040611");
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Horizon mist
    const mist = ctx.createLinearGradient(0, horizonY - 14, 0, horizonY + 18);
    mist.addColorStop(0, "rgba(159,214,255,0)");
    mist.addColorStop(0.5, "rgba(159,214,255,0.14)");
    mist.addColorStop(1, "rgba(159,214,255,0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizonY - 14, w, 32);

    // Moonlight ripples
    const strips = 42;
    for (let i = 0; i < strips; i++) {
      const p = i / strips;
      const y = horizonY + p * p * (h - horizonY);
      const spread = moonR * (0.45 + p * 3.1);
      const sway = Math.sin(t * 2.2 + i * 0.7) * (8 + p * 22);
      const rw = Math.max(12, spread * (0.55 + 0.45 * Math.sin(t * 1.7 + i * 1.3)));
      ctx.fillStyle = `rgba(182, 224, 255, ${(1 - p * 0.75) * 0.2})`;
      ctx.fillRect(moonX + sway - rw / 2, y, rw, 1.5 + p * 2);
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* SCROLL REVEAL */
function initScrollReveal() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("in"); });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
}

/* CHAPTERS & SCROLL RING */
function initChaptersAndRing() {
  const header = document.getElementById("siteHeader");
  const shade = document.getElementById("shade");
  const ring = document.getElementById("scrollRing");
  const progress = document.getElementById("ringProgress");
  const ringLabel = document.getElementById("ringLabel");
  const links = document.querySelectorAll(".chapters a.chap-link");
  const sections = Array.from(document.querySelectorAll("section[data-chapter]"));
  const circumference = 169.65;

  function onScroll() {
    const y = window.scrollY;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, y / max));

    if (header) header.classList.toggle("scrolled", y > 40);
    if (progress) progress.style.strokeDashoffset = String(circumference * (1 - ratio));
    const atEnd = ratio > 0.94;
    if (ring) ring.classList.toggle("complete", atEnd);
    if (ringLabel) ringLabel.textContent = atEnd ? "Back to top" : "Scroll down";

    let current = "hero";
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= window.innerHeight * 0.42) current = sec.dataset.chapter;
    }
    links.forEach((l) => l.setAttribute("aria-current", l.getAttribute("href") === `#${current}` ? "true" : "false"));
    if (shade) shade.classList.toggle("deep", ["skills", "journey", "certificates"].includes(current));
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (ring) {
    ring.addEventListener("click", () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (window.scrollY / max > 0.94) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      const next = sections.find((s) => s.getBoundingClientRect().top > 80);
      (next || sections[0]).scrollIntoView({ behavior: "smooth" });
    });
  }
}

/* HERO ORBIT TOAST */
const toastLines = [
  "kubectl get pods — all Running",
  "terraform apply — 0 failed",
  "argocd sync — Healthy",
  "docker push complete"
];
let toastIdx = 0, toastTimer = null;

function initHeroOrbit() {
  const stage = document.getElementById("heroStage");
  const wrap = document.getElementById("orbitWrap");
  if (!stage || !wrap) return;
  stage.addEventListener("click", () => {
    wrap.classList.add("boost");
    showToast(toastLines[toastIdx++ % toastLines.length]);
    window.setTimeout(() => wrap.classList.remove("boost"), 1400);
  });
}

function showToast(msg) {
  const toast = document.getElementById("wowToast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2500);
}

/* MOBILE ABOUT TABS */
function initAboutTabs() {
  const tabs = document.querySelectorAll(".about-tab");
  const bioPane = document.querySelector(".about-pane[data-pane='me']");
  const rows = document.querySelectorAll(".about-row[data-pane]");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      tabs.forEach((t) => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", String(t === tab));
      });
      if (bioPane) bioPane.classList.toggle("active", target === "me");
      rows.forEach((r) => r.classList.toggle("tab-active", r.dataset.pane === target));
    });
  });
}

/* MOBILE MENU */
function initMobileMenu() {
  const btn = document.getElementById("burgerBtn");
  const close = document.getElementById("menuClose");
  const menu = document.getElementById("mobileMenu");
  if (!btn || !menu) return;
  btn.addEventListener("click", () => {
    menu.classList.add("open"); menu.setAttribute("aria-hidden", "false");
    btn.setAttribute("aria-expanded", "true"); document.body.style.overflow = "hidden";
  });
  if (close) close.addEventListener("click", closeMobileMenu);
}

function closeMobileMenu() {
  const btn = document.getElementById("burgerBtn");
  const menu = document.getElementById("mobileMenu");
  if (!menu) return;
  menu.classList.remove("open"); menu.setAttribute("aria-hidden", "true");
  if (btn) btn.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
}

/* AMBIENT LO-FI WEB AUDIO PAD */
let audioCtx = null, masterGain = null, soundOn = false;
function initAmbientSound() {
  const btn = document.getElementById("soundToggle");
  const label = document.getElementById("soundLabel");
  if (!btn) return;
  btn.addEventListener("click", () => {
    soundOn = !soundOn;
    btn.setAttribute("aria-pressed", String(soundOn));
    if (label) label.textContent = soundOn ? "Sound on" : "Sound off";
    if (soundOn) {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0;
        masterGain.connect(audioCtx.destination);
        [65.41, 98.0, 146.83, 196.0].forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const filter = audioCtx.createBiquadFilter();
          osc.type = "sine"; osc.frequency.value = freq;
          filter.type = "lowpass"; filter.frequency.value = 320 + i * 60;
          osc.connect(filter); filter.connect(masterGain); osc.start();
        });
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      masterGain.gain.setTargetAtTime(0.035, audioCtx.currentTime, 0.4);
    } else if (masterGain && audioCtx) {
      masterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.25);
    }
  });
}

/* OVERLAYS & MODALS */
function openAllProjects() { const d = document.getElementById("allProjectsDialog"); if (d && !d.open) d.showModal(); }
function closeAllProjects() { const d = document.getElementById("allProjectsDialog"); if (d && d.open) d.close(); }
function jumpToProject(id) { closeAllProjects(); const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }
function openResumeModal() { const d = document.getElementById("resumeModal"); if (d && !d.open) d.showModal(); }
function closeModal(id) { const d = document.getElementById(id); if (d && d.open) d.close(); }

function openCertImageModal(src, title) {
  const d = document.getElementById("certImageModal");
  const img = document.getElementById("enlargedCertImage");
  const h = document.getElementById("certImageModalTitle");
  if (!d || !img) return;
  img.src = src; if (h) h.textContent = title;
  if (!d.open) d.showModal();
}

/* PIN-PROTECTED ACADEMIC RESULTS (PIN: 2027) */
const RESULT_PIN = "2027";
const ACADEMIC_RESULTS = {
  "12th": {
    title: "Class XII — Intermediate (2023)",
    meta: "UP Board · M Islamia Girls Inter College, Ayodhya · 320 / 500 (First Division)",
    rows: [
      ["General Hindi", "83 / 100", "Distinction"],
      ["English", "80 / 100", "Distinction"],
      ["Mathematics", "33 / 100", "Passed"],
      ["Physics", "53 / 100", "Passed"],
      ["Chemistry", "71 / 100", "Passed"],
      ["Moral, Yoga, Sports & P.Ed.", "95 / 100", "Grade A"]
    ]
  },
  "10th": {
    title: "Class X — High School (2021)",
    meta: "UP Board · M Islamia Girls Inter College, Ayodhya · 431 / 600 (71.8%)",
    rows: [
      ["Hindi", "66 / 100", "B2"],
      ["English", "64 / 100", "B2"],
      ["Mathematics", "66 / 100", "B2"],
      ["Science", "63 / 100", "B2"],
      ["Social Science", "78 / 100", "B1"],
      ["Drawing", "94 / 100", "A1"]
    ]
  }
};
let activeResultId = null;

function openLockModal(id) {
  activeResultId = id;
  const d = document.getElementById("resultLockModal");
  if (!d) return;
  document.getElementById("lockGate").hidden = false;
  document.getElementById("lockUnlockedView").hidden = true;
  document.getElementById("lockError").textContent = "";
  document.getElementById("lockPinInput").value = "";
  document.getElementById("lockTitle").textContent = ACADEMIC_RESULTS[id].title;
  if (!d.open) d.showModal();
}

function handleUnlock(e) {
  e.preventDefault();
  const pin = document.getElementById("lockPinInput").value.trim();
  const err = document.getElementById("lockError");
  if (pin !== RESULT_PIN) { err.textContent = "Incorrect PIN. Please try again."; return; }
  const data = ACADEMIC_RESULTS[activeResultId];
  document.getElementById("unlockedMeta").textContent = data.meta;
  const tbody = document.getElementById("unlockedRows");
  tbody.innerHTML = data.rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("");
  document.getElementById("lockGate").hidden = true;
  document.getElementById("lockUnlockedView").hidden = false;
}

document.querySelectorAll("dialog.overlay").forEach((d) => {
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
});

/* REAL EMAIL CONTACT FORM (FORMSUBMIT AJAX -> mauryashivi199@gmail.com) */
async function handleFormSubmit(e) {
  e.preventDefault();
  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const subject = document.getElementById("subject").value.trim();
  const message = document.getElementById("message").value.trim();
  const feedback = document.getElementById("formFeedback");
  const submitBtn = document.getElementById("submitBtn");

  submitBtn.disabled = true; submitBtn.textContent = "Sending...";
  feedback.textContent = "Delivering message to mauryashivi199@gmail.com...";

  try {
    const res = await fetch("https://formsubmit.co/ajax/mauryashivi199@gmail.com", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        name, email, subject, message,
        _subject: `Portfolio Inquiry from ${name}: ${subject}`,
        _template: "table", _captcha: "false"
      })
    });
    const data = await res.json();
    if (res.ok || data.success === "true" || data.success === true) {
      feedback.textContent = `Thank you, ${name}. Your message was sent to mauryashivi199@gmail.com.`;
      document.getElementById("contactForm").reset();
    } else { throw new Error(data.message || "Failed"); }
  } catch (err) {
    const mailto = `mailto:mauryashivi199@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent("Name: " + name + "\nEmail: " + email + "\n\n" + message)}`;
    feedback.innerHTML = `<a href="${mailto}" style="color: var(--mint); text-decoration: underline;">Open email app to send directly to mauryashivi199@gmail.com</a>`;
  } finally {
    submitBtn.disabled = false; submitBtn.textContent = "Send message";
  }
}
