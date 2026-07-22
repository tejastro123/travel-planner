import { $, showToast, navigateTo } from "../app.js";
import { register, isLoggedIn } from "../auth.js";

let _emailAvailable = true;
let _emailCheckTimer = null;

export async function init(container) {
  if (isLoggedIn()) {
    window.location.href = "/home";
    return;
  }
  document.body.classList.add("navbar-hidden");

  container.innerHTML = `
    <div class="auth-page">
      <div class="auth-particle"></div>
      <div class="auth-particle"></div>
      <div class="auth-particle"></div>
      <div class="auth-particle"></div>
      <div class="auth-particle"></div>
      <div class="auth-card-wrap" id="authCardWrap">
        <div class="auth-card" id="authCard">
          <div class="auth-glow"></div>
          <span class="auth-corner">◆</span>
          <div class="auth-header">
            <div class="auth-logo">✈</div>
            <h1>Join GetReady</h1>
            <p class="auth-sub">Start your travel journey</p>
            <span class="auth-stamp">✦ free forever</span>
          </div>
          <form id="registerForm" class="auth-form" autocomplete="off">
            <div class="field">
              <label for="regName">Full Name</label>
              <input class="input" id="regName" placeholder="Your name" required autocomplete="name" />
            </div>
            <div class="field">
              <label for="regEmail">Email</label>
              <input class="input" type="email" id="regEmail" placeholder="you@example.com" required autocomplete="email" />
              <span class="field-hint" id="emailHint"></span>
            </div>
            <div class="field">
              <label for="regPassword">Password</label>
              <input class="input" type="password" id="regPassword" placeholder="At least 6 characters" required minlength="6" autocomplete="new-password" />
            </div>
            <button type="submit" class="btn btn-primary btn-auth btn-magnetic" id="registerBtn">Create Account</button>
          </form>
          <p class="auth-alt">Already have an account? <a href="/login" data-nav="/login">Sign in</a></p>
        </div>
      </div>
    </div>
  `;

  const card = document.getElementById("authCard");
  const glow = card.querySelector(".auth-glow");
  card.addEventListener("mousemove", (e) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    card.style.transform = `perspective(1000px) rotateX(${(y - 0.5) * -6}deg) rotateY(${(x - 0.5) * 6}deg) translateZ(10px)`;
    glow.style.background = `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(212,165,116,0.08), transparent 60%)`;
    glow.style.opacity = "1";
  });
  card.addEventListener("mouseleave", () => {
    card.style.transform = "";
    glow.style.opacity = "0";
  });

  const emailInput = document.getElementById("regEmail");
  const hint = document.getElementById("emailHint");
  emailInput.addEventListener("input", () => {
    clearTimeout(_emailCheckTimer);
    const val = emailInput.value.trim();
    if (!val || !val.includes("@")) { hint.textContent = ""; _emailAvailable = true; return; }
    hint.textContent = "Checking...";
    hint.style.color = "var(--text-muted)";
    _emailCheckTimer = setTimeout(async () => {
      try {
        const r = await fetch(`/api/auth/check-email?email=${encodeURIComponent(val)}`);
        const d = await r.json();
        _emailAvailable = d.available;
        hint.textContent = d.available ? "" : "This email is already registered";
        hint.style.color = d.available ? "var(--olive)" : "var(--danger)";
      } catch { hint.textContent = ""; _emailAvailable = true; }
    }, 400);
  });

  document.getElementById("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!_emailAvailable) { showToast("This email is already registered", "error"); return; }
    const btn = document.getElementById("registerBtn");
    const name = document.getElementById("regName").value.trim();
    const email = emailInput.value.trim();
    const password = document.getElementById("regPassword").value;

    if (password.length < 6) { showToast("Password must be at least 6 characters", "error"); return; }

    btn.textContent = "Creating account..."; btn.disabled = true;
    try {
      await register(email, password, name);
      showToast("Account created! Welcome to GetReady.");
      navigateTo("/home");
    } catch(err) {
      showToast(err.message, "error");
    } finally {
      btn.textContent = "Create Account"; btn.disabled = false;
    }
  });

  return () => document.body.classList.remove("navbar-hidden");
}
