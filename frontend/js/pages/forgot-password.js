import { $, showToast, navigateTo } from "../app.js";
import { isLoggedIn } from "../auth.js";

let _step = 1;
let _resetToken = null;

export async function init(container) {
  if (isLoggedIn()) {
    navigateTo("/home");
    return;
  }
  document.body.classList.add("navbar-hidden");
  _step = 1;
  _resetToken = null;
  render(container);
  return () => document.body.classList.remove("navbar-hidden");
}

function render(container) {
  container.innerHTML = `
    <div class="auth-page">
      <div class="auth-particle"></div>
      <div class="auth-particle"></div>
      <div class="auth-particle"></div>
      <div class="auth-particle"></div>
      <div class="auth-particle"></div>
      <div class="auth-card-wrap">
        <div class="auth-card">
          <div class="auth-glow"></div>
          <span class="auth-corner">◆</span>
          <div class="auth-header">
            <div class="auth-logo">🔑</div>
            <h1>${_step === 1 ? "Reset Password" : "Check Your Email"}</h1>
            <p class="auth-sub">${_step === 1 ? "Enter your email to get a reset link" : "Enter the token and new password"}</p>
          </div>
          <form id="resetForm" class="auth-form" autocomplete="off">
            ${_step === 1 ? `
            <div class="field">
              <label for="resetEmail">Email</label>
              <input class="input" type="email" id="resetEmail" placeholder="you@example.com" required autocomplete="email" />
            </div>
            <button type="submit" class="btn btn-primary btn-auth btn-magnetic">Send Reset Link</button>
            ` : `
            <div class="field">
              <label for="resetToken">Reset Token</label>
              <input class="input" id="resetToken" placeholder="Paste the token from your email" required />
            </div>
            <div class="field">
              <label for="resetPassword">New Password</label>
              <input class="input" type="password" id="resetPassword" placeholder="At least 6 characters" required minlength="6" autocomplete="new-password" />
            </div>
            <button type="submit" class="btn btn-primary btn-auth btn-magnetic">Reset Password</button>
            `}
          </form>
          <p class="auth-alt"><a href="/login" data-nav="/login">Back to sign in</a></p>
        </div>
      </div>
    </div>
  `;

  const card = container.querySelector(".auth-card");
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

  container.querySelector("#resetForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");

    if (_step === 1) {
      const email = document.getElementById("resetEmail").value.trim();
      if (!email) { showToast("Enter your email", "error"); return; }
      btn.textContent = "Sending..."; btn.disabled = true;
      try {
        const r = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email })
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.detail || "Request failed");
        _resetToken = d.token;
        _step = 2;
        render(container);
        if (_resetToken) {
          setTimeout(() => {
            const inp = document.getElementById("resetToken");
            if (inp) { inp.value = _resetToken; }
          }, 100);
        }
      } catch(err) {
        showToast(err.message, "error");
        btn.textContent = "Send Reset Link"; btn.disabled = false;
      }
    } else {
      const token = document.getElementById("resetToken").value.trim();
      const password = document.getElementById("resetPassword").value;
      if (!token) { showToast("Enter the reset token", "error"); return; }
      if (password.length < 6) { showToast("Password must be at least 6 characters", "error"); return; }
      btn.textContent = "Resetting..."; btn.disabled = true;
      try {
        const r = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, password })
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.detail || "Reset failed");
        showToast("Password updated! Sign in with your new password.");
        navigateTo("/login");
      } catch(err) {
        showToast(err.message, "error");
        btn.textContent = "Reset Password"; btn.disabled = false;
      }
    }
  });
}
