// The page an assistant opens to connect to Mahir: sign in, then allow or refuse.
const AUTH_URL = "https://uzycirqetocvkqgarefo.supabase.co/auth/v1";
const PUBLISHABLE_KEY = "sb_publishable_eYpKCR0OUIkcUXY0u1qBJQ_uA1Pbh_L";

const $ = (id) => document.getElementById(id);
const authorizationId = new URLSearchParams(location.search).get("authorization_id");
const authorizationPath = `/oauth/authorizations/${encodeURIComponent(authorizationId)}`;
let accessToken; // Kept only in memory, so closing the page signs out.

async function call(path, body) {
  const response = await fetch(AUTH_URL + path, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: PUBLISHABLE_KEY,
      "Content-Type": "application/json",
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: body && JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.msg), { code: result.error_code });
  return result;
}

/** Runs one step at a time, with its buttons off, and shows what went wrong. */
async function run(step) {
  const buttons = document.querySelectorAll("button");
  buttons.forEach((button) => (button.disabled = true));
  $("error").textContent = "";
  try {
    await step();
  } catch (error) {
    $("error").textContent = error.code === "invalid_credentials"
      ? "Wrong email or password."
      : "That didn't work. Go back to your assistant and connect Mahir again.";
  }
  buttons.forEach((button) => (button.disabled = false));
}

async function signIn() {
  const session = await call("/token?grant_type=password", {
    email: $("email").value.trim(),
    password: $("password").value,
  });
  accessToken = session.access_token;

  const request = await call(authorizationPath);
  if (request.redirect_url) return location.assign(request.redirect_url); // Already allowed before.

  $("client").textContent = request.client.name;
  $("account").textContent = request.user.email;
  $("destination").textContent = new URL(request.redirect_uri).host;
  $("sign-in").hidden = true;
  $("consent").hidden = false;
}

async function decide(action) {
  const { redirect_url } = await call(`${authorizationPath}/consent`, { action });
  location.assign(redirect_url);
}

if (window.top !== window.self || !authorizationId) {
  // Inside another site's frame, a click could be tricked. Without an ID, there is nothing to allow.
  $("sign-in").hidden = true;
  $("error").textContent = "Open this page by connecting Mahir in your assistant.";
}
$("sign-in").addEventListener("submit", (event) => {
  event.preventDefault();
  run(signIn);
});
$("approve").addEventListener("click", () => run(() => decide("approve")));
$("deny").addEventListener("click", () => run(() => decide("deny")));
