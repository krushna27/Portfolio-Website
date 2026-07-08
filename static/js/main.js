// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

const API_BASE = ""; // same-origin; change if the API is hosted elsewhere

async function loadProjects() {
  const loadingEl = document.getElementById("projects-loading");
  const emptyEl = document.getElementById("projects-empty");
  const gridEl = document.getElementById("projects-grid");

  try {
    const res = await fetch(`${API_BASE}/api/projects`);
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    const projects = await res.json();

    loadingEl.classList.add("hidden");

    if (!projects.length) {
      emptyEl.classList.remove("hidden");
      return;
    }

    gridEl.innerHTML = projects.map(renderCard).join("");
  } catch (err) {
    loadingEl.textContent = "Couldn't load projects right now — please refresh.";
    console.error(err);
  }
}

function renderCard(p) {
  const tech = (p.tech_stack || "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => `<span class="chip">${escapeHtml(t)}</span>`)
    .join("");

  const links = [
    p.project_link ? linkPill(p.project_link, "Live") : "",
    p.github_link ? linkPill(p.github_link, "Code") : "",
  ].join("");

  const featuredBadge = p.featured
    ? `<span class="chip border-accent text-accent">featured</span>`
    : "";

  const image = p.image_url
    ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.title)} preview" class="w-full h-40 object-cover rounded-lg border border-line mb-4" />`
    : "";

  return `
    <article class="project-card bg-[color:var(--surface)] border border-line rounded-2xl p-6 flex flex-col">
      ${image}
      <div class="flex items-start justify-between gap-2 mb-2">
        <h3 class="font-display font-semibold text-lg">${escapeHtml(p.title)}</h3>
        ${featuredBadge}
      </div>
      <p class="text-ink-soft text-sm leading-relaxed flex-1">${escapeHtml(p.description)}</p>
      ${tech ? `<div class="flex flex-wrap gap-2 mt-4">${tech}</div>` : ""}
      ${links ? `<div class="flex gap-4 mt-4 font-mono text-sm">${links}</div>` : ""}
    </article>
  `;
}

function linkPill(href, label) {
  return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener" class="text-accent hover:underline">${label} →</a>`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

loadProjects();
