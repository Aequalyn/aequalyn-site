// The contact form: sent to /api/contact.php without leaving the page.
document.addEventListener("DOMContentLoaded", () => {
  const f = document.getElementById("contact"), s = document.getElementById("contact-state");
  f.addEventListener("submit", async e => {
    e.preventDefault(); s.textContent = "Sending…";
    try {
      const r = await fetch(f.action, { method: "POST", body: new FormData(f), headers: { Accept: "application/json" } });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { f.reset(); s.textContent = "Thank you, your message is on its way."; }
      else s.textContent = j.error || "It could not be sent. Please try again later, or open an issue on GitHub.";
    } catch { s.textContent = "It could not be sent. Please try again later, or open an issue on GitHub."; }
  });
});
