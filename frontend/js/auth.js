/**
 * Auth module — handles user registration, login, token storage, and auth state.
 */
const AUTH_KEY = "getready-auth-token";
const USER_KEY = "getready-auth-user";

export let currentUser = null;

export function loadAuth() {
  try {
    const token = localStorage.getItem(AUTH_KEY);
    const user = localStorage.getItem(USER_KEY);
    if (token && user) {
      currentUser = JSON.parse(user);
      return { token, user: currentUser };
    }
  } catch(e) {}
  return null;
}

export function saveAuth(token, user) {
  localStorage.setItem(AUTH_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  currentUser = user;
}

export function clearAuth() {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(USER_KEY);
  currentUser = null;
}

export function isLoggedIn() {
  return !!currentUser && !!localStorage.getItem(AUTH_KEY);
}

export async function register(email, password, name) {
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Registration failed");
  saveAuth(data.token, data.user);
  return data.user;
}

export async function login(email, password) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Login failed");
  saveAuth(data.token, data.user);
  return data.user;
}

export function logout() {
  clearAuth();
  window.location.href = "/landing";
}

export async function fetchProfile() {
  const token = localStorage.getItem(AUTH_KEY);
  if (!token) throw new Error("Not authenticated");
  const res = await fetch("/api/auth/me", {
    headers: { "Authorization": `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to fetch profile");
  currentUser = data;
  localStorage.setItem(USER_KEY, JSON.stringify(data));
  return data;
}
