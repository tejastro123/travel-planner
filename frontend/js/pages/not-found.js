import { $, navigateTo } from "../app.js";

export async function init(container) {
  container.innerHTML = `
    <div class="page-404">
      <div class="page-404-card">
        <div class="page-404-code">404</div>
        <div class="page-404-icon">🗺️</div>
        <h2 class="page-404-title">Lost Your Way?</h2>
        <p class="page-404-desc">This route doesn't exist. The map only shows places we know.</p>
        <div class="page-404-actions">
          <button class="btn btn-primary" data-nav-home>Dashboard</button>
          <button class="btn btn-outline" data-nav-back>← Go Back</button>
        </div>
      </div>
    </div>
  `;

  container.querySelector("[data-nav-home]").addEventListener("click", () => navigateTo("/home"));
  container.querySelector("[data-nav-back]").addEventListener("click", () => window.history.back());
}
