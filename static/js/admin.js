const API_BASE = "";
const STORAGE_KEY = "portfolio_admin_password";

const loginView = document.getElementById("login-view");
const adminView = document.getElementById("admin-view");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const logoutBtn = document.getElementById("logout-btn");

const form = document.getElementById("project-form");
const formHeading = document.getElementById("form-heading");
const formMessage = document.getElementById("form-message");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const listEl = document.getElementById("admin-list");

function getPassword() {
  return sessionStorage.getItem(STORAGE_KEY);
}

function authHeaders() {
  return { "X-Admin-Password": getPassword() || "" };
}

// ---------- Login ----------

async function tryEnterAdmin() {
  const pw = getPassword();
  if (!pw) return showLogin();

  const res = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: pw }),
  });

  if (res.ok) {
    showAdmin();
    loadProjects();
  } else {
    sessionStorage.removeItem(STORAGE_KEY);
    showLogin();
  }
}

function showLogin() {
  loginView.classList.remove("hidden");
  adminView.classList.add("hidden");
}

function showAdmin() {
  loginView.classList.add("hidden");
  adminView.classList.remove("hidden");
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = document.getElementById("login-password").value;

  const res = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: pw }),
  });

  if (res.ok) {
    sessionStorage.setItem(STORAGE_KEY, pw);
    loginError.classList.add("hidden");
    showAdmin();
    loadProjects();
  } else {
    loginError.classList.remove("hidden");
  }
});

logoutBtn.addEventListener("click", () => {
  sessionStorage.removeItem(STORAGE_KEY);
  showLogin();
});

// ---------- Project list ----------

async function loadProjects() {
  const res = await fetch(`${API_BASE}/api/projects`);
  const projects = await res.json();
  listEl.innerHTML = projects.length
    ? projects.map(renderRow).join("")
    : `<p class="text-ink-soft text-sm">No projects yet — add your first one above.</p>`;

  listEl.querySelectorAll("[data-edit]").forEach((btn) =>
    btn.addEventListener("click", () => startEdit(JSON.parse(btn.dataset.edit)))
  );
  listEl.querySelectorAll("[data-delete]").forEach((btn) =>
    btn.addEventListener("click", () => deleteProject(btn.dataset.delete))
  );
}

function renderRow(p) {
  return `
    <div class="border border-line rounded-xl p-4 flex items-start justify-between gap-4 bg-[color:var(--surface)]">
      <div>
        <p class="font-display font-semibold">${escapeHtml(p.title)} ${p.featured ? '<span class="chip border-accent text-accent ml-1">featured</span>' : ""}</p>
        <p class="text-ink-soft text-sm mt-1">${escapeHtml(p.description).slice(0, 140)}${p.description.length > 140 ? "…" : ""}</p>
      </div>
      <div class="flex gap-2 shrink-0 font-mono text-sm">
        <button data-edit='${JSON.stringify(p).replace(/'/g, "&#39;")}' class="text-accent hover:underline">edit</button>
        <button data-delete="${p.id}" class="text-red-600 hover:underline">delete</button>
      </div>
    </div>
  `;
}

// ---------- Create / update ----------

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  formMessage.classList.add("hidden");

  const id = document.getElementById("project-id").value;
  const payload = {
    title: document.getElementById("title").value,
    description: document.getElementById("description").value,
    tech_stack: document.getElementById("tech_stack").value,
    project_link: document.getElementById("project_link").value,
    github_link: document.getElementById("github_link").value,
    image_url: document.getElementById("image_url").value,
    featured: document.getElementById("featured").checked,
    sort_order: parseInt(document.getElementById("sort_order").value || "0", 10),
  };

  const url = id ? `${API_BASE}/api/projects/${id}` : `${API_BASE}/api/projects`;
  const method = id ? "PUT" : "POST";

  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });

  if (res.ok) {
    showMessage(id ? "Project updated." : "Project published.", false);
    resetForm();
    loadProjects();
  } else if (res.status === 401) {
    sessionStorage.removeItem(STORAGE_KEY);
    showLogin();
  } else {
    const err = await res.json().catch(() => ({}));
    showMessage(err.detail || "Something went wrong. Please try again.", true);
  }
});

function startEdit(p) {
  document.getElementById("project-id").value = p.id;
  document.getElementById("title").value = p.title;
  document.getElementById("description").value = p.description;
  document.getElementById("tech_stack").value = p.tech_stack;
  document.getElementById("project_link").value = p.project_link;
  document.getElementById("github_link").value = p.github_link;
  document.getElementById("image_url").value = p.image_url;
  document.getElementById("featured").checked = !!p.featured;
  document.getElementById("sort_order").value = p.sort_order;

  formHeading.textContent = `Edit “${p.title}”`;
  cancelEditBtn.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth" });
}

cancelEditBtn.addEventListener("click", resetForm);

function resetForm() {
  form.reset();
  document.getElementById("project-id").value = "";
  formHeading.textContent = "Add a new project";
  cancelEditBtn.classList.add("hidden");
}

async function deleteProject(id) {
  if (!confirm("Delete this project? This can't be undone.")) return;
  const res = await fetch(`${API_BASE}/api/projects/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (res.ok) {
    loadProjects();
  } else if (res.status === 401) {
    sessionStorage.removeItem(STORAGE_KEY);
    showLogin();
  }
}

function showMessage(text, isError) {
  formMessage.textContent = text;
  formMessage.className = `text-sm mt-2 ${isError ? "text-red-600" : "text-accent"}`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

tryEnterAdmin();
