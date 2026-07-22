import { $, showToast, navigateTo } from "../app.js";
import { login, isLoggedIn } from "../auth.js";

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
            <h1>Welcome Back</h1>
            <p class="auth-sub">Good to see you again</p>
            <span class="auth-stamp">✦ verified traveler</span>
          </div>
          <form id="loginForm" class="auth-form" autocomplete="off">
            <div class="field">
              <label for="loginEmail">Email</label>
              <input class="input" type="email" id="loginEmail" placeholder="you@example.com" required autocomplete="email" />
            </div>
            <div class="field">
              <label for="loginPassword">Password</label>
              <input class="input" type="password" id="loginPassword" placeholder="Enter your password" required autocomplete="current-password" />
            </div>
            <div class="field" style="margin-top:-8px;">
              <a href="/forgot-password" data-nav="/forgot-password" style="font-size:12px;color:var(--text-muted);float:right;">Forgot password?</a>
            </div>
            <button type="submit" class="btn btn-primary btn-auth btn-magnetic" id="loginBtn">Sign In</button>
          </form>
          <p class="auth-alt">Don't have an account? <a href="/register" data-nav="/register">Create one</a></p>
        </div>
      </div>
    </div>
  `;

  // 3D tilt on auth card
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

  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("loginBtn");
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    btn.textContent = "Signing in..."; btn.disabled = true;
    try {
      await login(email, password);
      showToast("Welcome back!");
      navigateTo("/home");
    } catch(err) {
      showToast(err.message, "error");
    } finally {
      btn.textContent = "Sign In"; btn.disabled = false;
    }
  });

  return () => document.body.classList.remove("navbar-hidden");
}
