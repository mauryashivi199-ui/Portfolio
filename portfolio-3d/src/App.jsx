import React, { useEffect, useState } from "react";
import MoonlitWorld from "./scene/MoonlitWorld.jsx";
import { PROJECTS, JOURNEY, CERTIFICATES, ACADEMIC_RESULTS, RESULT_PIN } from "./data/portfolioData.js";
import { startLofi, stopLofi } from "./audio/lofi.js";

const TOASTS = [
  "kubectl get pods — all Running",
  "terraform apply — 0 failed",
  "argocd sync — Healthy",
  "docker push complete",
  "♪ dancing to nocturnal lo-fi"
];

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const [danceBoost, setDanceBoost] = useState(false);
  const [toast, setToast] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState(null); // null | "about" | "projects" | "skills" | "journey" | "certificates" | "contact"
  const [activeCert, setActiveCert] = useState(null);
  const [lockId, setLockId] = useState(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [formState, setFormState] = useState({ name: "", email: "", message: "" });
  const [formStatus, setFormStatus] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 900);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollRatio(Math.min(1, Math.max(0, window.scrollY / max)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Derive which project along the 3D glowing road is currently in focus
  const showEndContact = scrollRatio >= 0.9 && !panel;
  const roadIndex = Math.min(
    PROJECTS.length - 1,
    Math.max(0, Math.floor(((scrollRatio - 0.14) / 0.74) * PROJECTS.length))
  );
  const showProjectHud = scrollRatio >= 0.12 && scrollRatio < 0.9 && !panel;
  const currentProject = PROJECTS[roadIndex];

  const flashToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    if (next) {
      startLofi();
      flashToast("♪ playing nocturnal lo-fi beat");
    } else {
      stopLofi();
    }
  };

  const handleAvatarTap = () => {
    setDanceBoost(true);
    flashToast(TOASTS[Math.floor(Math.random() * TOASTS.length)]);
    setTimeout(() => setDanceBoost(false), 1800);
  };

  const scrollToProject = (idx) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = 0.18 + (idx / Math.max(1, PROJECTS.length - 1)) * 0.72;
    window.scrollTo({ top: max * ratio, behavior: "smooth" });
    setPanel(null);
  };

  const openLock = (id) => {
    setLockId(id);
    setPinInput("");
    setPinError("");
    setUnlocked(false);
  };

  const handleUnlock = (e) => {
    e.preventDefault();
    if (pinInput.trim() !== RESULT_PIN) {
      setPinError("Incorrect PIN. Please try again.");
      return;
    }
    setUnlocked(true);
  };

  const handleContact = async (e) => {
    e.preventDefault();
    setSending(true);
    setFormStatus("Delivering message to mauryashivi199@gmail.com...");
    try {
      const res = await fetch("https://formsubmit.co/ajax/mauryashivi199@gmail.com", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          ...formState,
          _subject: `3D Portfolio Inquiry from ${formState.name}`,
          _template: "table",
          _captcha: "false"
        })
      });
      const data = await res.json();
      if (res.ok || data.success === "true" || data.success === true) {
        setFormStatus(`Thank you, ${formState.name}. Your message was sent to mauryashivi199@gmail.com.`);
        setFormState({ name: "", email: "", message: "" });
      } else {
        throw new Error(data.message || "Failed");
      }
    } catch {
      setFormStatus("Please click mauryashivi199@gmail.com above to email directly.");
    } finally {
      setSending(false);
    }
  };

  const atEnd = scrollRatio > 0.94;
  const ringOffset = 169.65 * (1 - scrollRatio);

  const navItems = [
    ["about", "About"],
    ["projects", "Projects"],
    ["skills", "Skills"],
    ["journey", "Journey"],
    ["certificates", "Certificates"],
    ["contact", "Contact"]
  ];

  return (
    <>
      {!loaded && (
        <div className="loader" aria-hidden="true">
          <div className="loader-code mono">
            <span className="tok-k">const</span> <span className="tok-v">shivangi</span> = <span className="tok-f">build3D</span>().<span className="tok-f">then</span>(<span className="tok-s">deploy</span>);
          </div>
          <div className="loader-bar"><span /></div>
        </div>
      )}

      {/* PURE UNOBSTRUCTED 3D MOONLIT OCEAN + ROAD + MIXAMO DANCER */}
      <MoonlitWorld
        scrollRatio={scrollRatio}
        onAvatarTap={handleAvatarTap}
        danceBoost={danceBoost}
        onSelectProject={(idx) => scrollToProject(idx)}
        showAbout={panel === "about"}
      />

      {/* CLEAN FIXED HEADER — ALL SECTIONS OPEN AS GLASS OVERLAYS */}
      <header className="site-header scrolled">
        <button type="button" className="brand" onClick={() => { setPanel(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
          <img src="/images/PHOTO.jpeg" alt="Shivangi Maurya" className="brand-photo" />
          <span className="brand-name">Shivangi Maurya</span>
        </button>

        <nav className="chapters" aria-label="Chapters">
          {navItems.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chap-btn ${panel === key ? "active" : ""}`}
              onClick={() => setPanel(panel === key ? null : key)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="tools">
          <button type="button" className="tool-btn" aria-pressed={soundOn} onClick={toggleSound}>
            <span className="sound-dot" />
            <span>{soundOn ? "Sound on" : "Sound off"}</span>
          </button>
          <a href="/Shivangi_Maurya_Resume.pdf" download="Shivangi_Maurya_Resume.pdf" className="tool-link resume-top">Resume</a>
          <button type="button" className="burger" onClick={() => setMenuOpen(true)}>Menu</button>
        </div>
      </header>

      {/* MOBILE FULLSCREEN MENU */}
      {menuOpen && (
        <div className="mobile-menu">
          <button type="button" className="pill menu-close" onClick={() => setMenuOpen(false)}>Close</button>
          <nav>
            <button type="button" onClick={() => { setMenuOpen(false); setPanel(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Home (3D Road)</button>
            {navItems.map(([key, label]) => (
              <button key={key} type="button" onClick={() => { setMenuOpen(false); setPanel(key); }}>{label}</button>
            ))}
            <a href="/Shivangi_Maurya_Resume.pdf" download="Shivangi_Maurya_Resume.pdf" onClick={() => setMenuOpen(false)}>Resume</a>
          </nav>
        </div>
      )}

      {/* PURE LONG SCROLL TRACK — ONLY DRIVES THE 3D CAMERA ALONG THE GLOWING ROAD */}
      <div className="road-scroll-track" aria-hidden="true" />

      {/* MINIMAL BOTTOM-LEFT HERO TITLE (DISAPPEARS AS YOU SCROLL INTO THE ROAD) */}
      {scrollRatio < 0.14 && !panel && (
        <div className="hero-hud">
          <h1>I automate it,<br /><em>then I deploy it.</em></h1>
          <div className="who">
            <span className="who-name">Shivangi Maurya</span>
            <span className="who-role">DevOps engineer <span className="slash">/</span> Cloud &amp; AI developer</span>
          </div>
          <div className="hero-actions">
            <button type="button" className="pill solid" onClick={() => scrollToProject(0)}>Follow the road</button>
            <button type="button" className="pill" onClick={() => setPanel("projects")}>All projects</button>
          </div>
        </div>
      )}

      {/* LIVE PROJECT HUD ON THE GLOWING ROAD (VIEW LIVE + CODE RIGHT THERE!) */}
      {showProjectHud && (
        <div className="road-hud" style={{ "--accent": currentProject.accent }}>
          <div className="road-hud-tag">
            <span className="stop-num">{roadIndex + 1} of {PROJECTS.length}</span>
            <span className="stop-stack">{currentProject.stack}</span>
          </div>
          <h2>{currentProject.title}</h2>
          <p>{currentProject.desc}</p>
          <div className="hero-actions">
            {currentProject.live && <a href={currentProject.live} target="_blank" rel="noreferrer" className="pill solid">View live</a>}
            {currentProject.code && <a href={currentProject.code} target="_blank" rel="noreferrer" className={`pill ${currentProject.live ? "" : "solid"}`}>Code</a>}
            <button type="button" className="pill" onClick={() => setPanel("projects")}>All 7</button>
          </div>
        </div>
      )}

      {/* FINAL DALJIT-STYLE TRANSPARENT CONTACT & COLOPHON HUD AT END OF ROAD */}
      {showEndContact && (
        <div className="end-contact-hud">
          <h2>
            Let’s make<br />
            <em>something good.</em>
          </h2>
          <a href="mailto:mauryashivi199@gmail.com" className="end-mail">mauryashivi199@gmail.com</a>
          <div className="hero-actions">
            <a href="https://www.linkedin.com/in/shivangi-27s" target="_blank" rel="noreferrer" className="pill">LinkedIn</a>
            <a href="https://github.com/mauryashivi199-ui" target="_blank" rel="noreferrer" className="pill">GitHub</a>
            <button type="button" className="pill" onClick={() => setPanel("contact")}>Send message</button>
          </div>
          <small className="end-colophon">Designed and built by Shivangi Maurya, Lucknow, Uttar Pradesh</small>
        </div>
      )}

      {/* SUBTLE HINT NEAR AVATAR */}
      {scrollRatio < 0.1 && !panel && (
        <div className="stage-hint">Drag to turn &middot; Double-tap for slow dance</div>
      )}

      {/* BOTTOM-RIGHT SVG SCROLL PROGRESS RING */}
      <button
        type="button"
        className={`scroll-ring ${atEnd ? "complete" : ""}`}
        aria-label={atEnd ? "Back to top" : "Scroll forward"}
        onClick={() => window.scrollTo({ top: atEnd ? 0 : window.scrollY + window.innerHeight * 0.9, behavior: "smooth" })}
      >
        <svg viewBox="0 0 60 60" className="ring-svg">
          <circle cx="30" cy="30" r="27" className="ring-track" />
          <circle cx="30" cy="30" r="27" className="ring-progress" style={{ strokeDashoffset: ringOffset }} />
        </svg>
        <span className="ring-arrow">{atEnd ? "↑" : "↓"}</span>
      </button>

      {toast && <div className="wow-toast mono">{toast}</div>}

      {/* DALJIT-STYLE LEFT-SIDE ABOUT GLASS CARD (keeps dancer + SHIVANGI sky name wide open on the right!) */}
      {panel === "about" && (
        <aside className="about-side-drawer" aria-label="About Shivangi Maurya">
          <div className="about-card">
            <div className="about-card-inner">
              <div className="about-drawer-head">
                <h2>About me</h2>
                <button type="button" className="pill sm" onClick={() => setPanel(null)}>Close</button>
              </div>
              <p className="lead">I take a system from local code to a resilient, live cluster.</p>
              <p className="about-bio">
                I am Shivangi Maurya, a Cloud &amp; AI developer and DevOps engineer from Lucknow, Uttar Pradesh. I design the screens, write the APIs, containerize with Docker, provision AWS with Terraform, orchestrate on Kubernetes, and automate delivery with Jenkins &amp; ArgoCD.
              </p>
              <dl className="about-rows">
                <div><dt>Experience</dt><dd>mCarbon Tech Innovation (DevOps), Skill Nexis (AWS Cloud), PearlThoughts (Tech Writer)</dd></div>
                <div>
                  <dt>Studying</dt>
                  <dd>
                    B.Tech CSE (AI) &middot; MGIMT, Lucknow (AKTU) 2023–2027 &middot;{" "}
                    <button type="button" className="inline-lock" onClick={() => openLock("12th")}>Unlock XII</button> /{" "}
                    <button type="button" className="inline-lock" onClick={() => openLock("10th")}>Unlock X</button>
                  </dd>
                </div>
                <div><dt>Certificates</dt><dd>8 verified credentials across Cloud, DevOps, AI, Data &amp; Full-Stack</dd></div>
              </dl>
              <div className="hero-actions" style={{ marginTop: 18 }}>
                <a href="https://www.linkedin.com/in/shivangi-27s" target="_blank" rel="noreferrer" className="pill sm">LinkedIn</a>
                <a href="https://github.com/mauryashivi199-ui" target="_blank" rel="noreferrer" className="pill sm">GitHub</a>
                <a href="/Shivangi_Maurya_Resume.pdf" download="Shivangi_Maurya_Resume.pdf" className="pill solid sm">Resume</a>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* ===================== HEADER OVERLAY MODALS (SKILLS, PROJECTS, JOURNEY, CERTS, CONTACT) ===================== */}
      {panel && panel !== "about" && (
        <div className="overlay" onClick={(e) => e.target === e.currentTarget && setPanel(null)}>
          <div className="overlay-inner">
            <div className="overlay-head">
              <h2>
                {panel === "projects" && "All projects"}
                {panel === "skills" && "What I work with"}
                {panel === "journey" && "My journey"}
                {panel === "certificates" && "Certificates"}
                {panel === "contact" && <>Let’s make <em>something good.</em></>}
              </h2>
              <button type="button" className="pill" onClick={() => setPanel(null)}>Back to 3D road</button>
            </div>

            {panel === "projects" && (
              <div className="overlay-grid">
                {PROJECTS.map((p, i) => (
                  <div key={p.id} className="sheet-card" style={{ "--accent": p.accent }}>
                    <button type="button" className="sheet-img" onClick={() => scrollToProject(i)}>
                      <img src={p.img} alt={p.title} />
                    </button>
                    <b>{p.title}</b>
                    <span>{p.stack}</span>
                    <div className="hero-actions" style={{ marginTop: 6 }}>
                      {p.live && <a href={p.live} target="_blank" rel="noreferrer" className="pill solid sm">Live</a>}
                      {p.code && <a href={p.code} target="_blank" rel="noreferrer" className="pill sm">Code</a>}
                      <button type="button" className="pill sm" onClick={() => scrollToProject(i)}>Visit on road</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {panel === "skills" && (
              <dl className="skills-cols">
                <div><dt>Cloud &amp; DevOps</dt><dd>Kubernetes (kubeadm, Calico), Docker, AWS (EC2, S3, IAM), Terraform, Jenkins, ArgoCD, Helm, Harbor, GitHub Actions</dd></div>
                <div><dt>Languages</dt><dd>Python, Bash, JavaScript (ES6+), Java, C++, SQL, HTML5, CSS3</dd></div>
                <div><dt>AI &amp; Data</dt><dd>RAG Systems, ChromaDB, Ollama, Sentence-Transformers, OpenCV, Power BI, MySQL, MongoDB</dd></div>
                <div><dt>Systems &amp; Tools</dt><dd>Rocky Linux, Ubuntu, Git &amp; GitHub, Flask, Node.js, REST APIs, Postman, NFS, Vercel</dd></div>
              </dl>
            )}

            {panel === "journey" && (
              <ol className="journey-list">
                {JOURNEY.map((j) => (
                  <li key={j.title + j.time}>
                    <time>{j.time}</time>
                    <div><b>{j.title}</b><span>{j.detail}</span></div>
                  </li>
                ))}
              </ol>
            )}

            {panel === "certificates" && (
              <div className="certs-grid">
                {CERTIFICATES.map((c) => (
                  <button key={c.src} type="button" className="cert-tile" onClick={() => setActiveCert(c)}>
                    <div className="cert-thumb"><img src={c.src} alt={c.title} /></div>
                    <b>{c.title}</b>
                    <span>{c.issuer}</span>
                  </button>
                ))}
              </div>
            )}

            {panel === "contact" && (
              <div className="contact-layout">
                <div>
                  <a href="mailto:mauryashivi199@gmail.com" className="mail-link">mauryashivi199@gmail.com</a>
                  <p style={{ color: "var(--soft)", margin: "14px 0 22px" }}>Lucknow, Uttar Pradesh, India &middot; Open to DevOps, Cloud &amp; Full-Stack opportunities.</p>
                  <div className="hero-actions">
                    <a href="https://www.linkedin.com/in/shivangi-27s" target="_blank" rel="noreferrer" className="pill">LinkedIn</a>
                    <a href="https://github.com/mauryashivi199-ui" target="_blank" rel="noreferrer" className="pill">GitHub</a>
                    <a href="/Shivangi_Maurya_Resume.pdf" download="Shivangi_Maurya_Resume.pdf" className="pill solid">Resume</a>
                  </div>
                </div>
                <form className="contact-form" onSubmit={handleContact}>
                  <input type="text" required placeholder="Your name" value={formState.name} onChange={(e) => setFormState({ ...formState, name: e.target.value })} />
                  <input type="email" required placeholder="you@example.com" value={formState.email} onChange={(e) => setFormState({ ...formState, email: e.target.value })} />
                  <textarea rows="4" required placeholder="Write your message..." value={formState.message} onChange={(e) => setFormState({ ...formState, message: e.target.value })} />
                  <button type="submit" className="pill solid" disabled={sending}>{sending ? "Sending..." : "Send message"}</button>
                  {formStatus && <p className="form-feedback">{formStatus}</p>}
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CERTIFICATE LIGHTBOX */}
      {activeCert && (
        <div className="overlay" style={{ zIndex: 250 }} onClick={(e) => e.target === e.currentTarget && setActiveCert(null)}>
          <div className="modal-sheet">
            <div className="overlay-head">
              <h2 style={{ fontSize: 32 }}>{activeCert.title}</h2>
              <button type="button" className="pill" onClick={() => setActiveCert(null)}>Close</button>
            </div>
            <img src={activeCert.src} alt={activeCert.title} style={{ width: "100%", maxHeight: "74vh", objectFit: "contain", borderRadius: 10 }} />
          </div>
        </div>
      )}

      {/* PIN-LOCKED RESULT MODAL */}
      {lockId && (
        <div className="overlay" style={{ zIndex: 260 }} onClick={(e) => e.target === e.currentTarget && setLockId(null)}>
          <div className="modal-sheet" style={{ maxWidth: 520 }}>
            <div className="overlay-head">
              <h2 style={{ fontSize: 30 }}>{ACADEMIC_RESULTS[lockId].title}</h2>
              <button type="button" className="pill" onClick={() => setLockId(null)}>Close</button>
            </div>
            {!unlocked ? (
              <form onSubmit={handleUnlock} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <p style={{ color: "var(--soft)", fontSize: 14 }}>Enter PIN to unlock detailed marks (default: 2027).</p>
                <div style={{ display: "flex", gap: 10 }}>
                  <input className="pin-input" type="password" inputMode="numeric" placeholder="Enter PIN" value={pinInput} onChange={(e) => setPinInput(e.target.value)} />
                  <button type="submit" className="pill solid">Unlock</button>
                </div>
                {pinError && <p style={{ color: "#ff7ab0", fontSize: 13 }}>{pinError}</p>}
              </form>
            ) : (
              <>
                <p className="lead">{ACADEMIC_RESULTS[lockId].meta}</p>
                <table className="marks-table">
                  <thead><tr><th>Subject</th><th>Marks</th><th>Status</th></tr></thead>
                  <tbody>
                    {ACADEMIC_RESULTS[lockId].rows.map((r) => (
                      <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td></tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
