// Shared PIN lock screen, included on every public page.
// The PIN itself is never stored here - only its SHA-256 hash.
// To change the PIN: generate a new hash and replace PIN_HASH below.
//   node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" 123456
const PIN_HASH = "89098ac1e86512db9940ffb9366e17fbd62b20ec492a245450f94bc01d5f70fe";

const STORAGE_KEY = "hrbPinUnlockedHash";
const ATTEMPTS_KEY = "hrbPinAttempts";
const LOCKOUT_KEY = "hrbPinLockoutUntil";
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60 * 1000;

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function unlockPage() {
  document.documentElement.classList.remove("pin-locked");
  const overlay = document.getElementById("pin-overlay");
  if (overlay) overlay.remove();
}

function getLockoutRemaining() {
  const until = parseInt(localStorage.getItem(LOCKOUT_KEY) || "0", 10);
  return Math.max(0, until - Date.now());
}

function setupPinGate() {
  // Storing the hash (not just a flag) means rotating PIN_HASH re-locks
  // every browser automatically, even ones that were previously unlocked.
  if (localStorage.getItem(STORAGE_KEY) === PIN_HASH) {
    unlockPage();
    return;
  }

  const form = document.getElementById("pin-form");
  const input = document.getElementById("pin-input");
  const error = document.getElementById("pin-error");
  const submitBtn = document.getElementById("pin-submit");

  function showLockoutState() {
    const remaining = getLockoutRemaining();
    if (remaining <= 0) return false;

    input.disabled = true;
    submitBtn.disabled = true;
    const seconds = Math.ceil(remaining / 1000);
    error.textContent = `Too many attempts. Try again in ${seconds}s.`;

    setTimeout(() => {
      if (getLockoutRemaining() <= 0) {
        input.disabled = false;
        submitBtn.disabled = false;
        error.textContent = "";
        localStorage.removeItem(ATTEMPTS_KEY);
      } else {
        showLockoutState();
      }
    }, 1000);

    return true;
  }

  if (showLockoutState()) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (showLockoutState()) return;

    const entered = input.value.trim();
    const hash = await sha256Hex(entered);

    if (hash === PIN_HASH) {
      localStorage.setItem(STORAGE_KEY, PIN_HASH);
      localStorage.removeItem(ATTEMPTS_KEY);
      localStorage.removeItem(LOCKOUT_KEY);
      unlockPage();
    } else {
      const attempts = parseInt(localStorage.getItem(ATTEMPTS_KEY) || "0", 10) + 1;
      localStorage.setItem(ATTEMPTS_KEY, String(attempts));
      input.value = "";

      if (attempts >= MAX_ATTEMPTS) {
        localStorage.setItem(LOCKOUT_KEY, String(Date.now() + LOCKOUT_MS));
        showLockoutState();
      } else {
        error.textContent = `Incorrect PIN. ${MAX_ATTEMPTS - attempts} attempt(s) left.`;
      }
    }
  });
}

setupPinGate();
