/* ─────────────────────────────────────────────────
   MovieMania — Movie Discovery App
   Powered by TMDB API (themoviedb.org)
───────────────────────────────────────────────── */

const IMG = "https://image.tmdb.org/t/p/";
const API = "https://api.themoviedb.org/3";
const DEFAULT_API_KEY = "dc38f2f083f7834c92e2587481fa1bb5";

const MODES = {
  trending: { label: "Trending", path: "/trending/movie/week" },
  top_rated: { label: "Top Rated", path: "/movie/top_rated" },
  now_playing: { label: "Now Playing", path: "/movie/now_playing" },
  upcoming: { label: "Upcoming", path: "/movie/upcoming" },
};

const GENRE_NAMES = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

// ─── State ──────────────────────────────────────
let state = {
  apiKey: localStorage.getItem("frame_key") || DEFAULT_API_KEY,
  watchlist: JSON.parse(localStorage.getItem("frame_wl") || "[]"),
  mode: "trending",
  genre: null,
  query: "",
  searchTimer: null,
  currentPage: 1,
  totalPages: 1,
  darkMode: localStorage.getItem("frame_dark") === "true" || false,
};

// ─── Init ────────────────────────────────────────
(function init() {
  // Apply dark mode if enabled
  if (state.darkMode) {
    document.documentElement.classList.add("dark-mode");
    const toggle = document.getElementById("darkModeToggle");
    if (toggle) toggle.classList.add("active");
  }

  // Pre-fill the API key input
  const keyInput = document.getElementById("gateKeyInput");
  if (keyInput) {
    keyInput.value = state.apiKey;
  }

  // Auto-load app if API key exists
  if (state.apiKey) {
    showApp();
  }
  updateWLBadge();
  bindSearch();
  setupDarkModeToggle();
})();

// ─── API Key Gate ────────────────────────────────
function saveKey() {
  const input = document.getElementById("gateKeyInput");
  const key = input.value.trim();
  if (!key) return;
  const errEl = document.getElementById("gateError");
  errEl.textContent = "";

  // Quick validation ping
  fetch(`${API}/movie/popular?api_key=${key}&page=1`)
    .then((r) => r.json())
    .then((data) => {
      if (data.status_code === 7) {
        errEl.textContent = "Invalid API key — please check and try again.";
        return;
      }
      state.apiKey = key;
      localStorage.setItem("frame_key", key);
      showApp();
    })
    .catch(() => {
      errEl.textContent = "Network error — check your connection.";
    });
}

function showApp() {
  document.getElementById("gate").classList.add("hidden");
  document.getElementById("app").classList.add("visible");

  // Show truncated key in topbar
  const k = state.apiKey;
  document.getElementById("keyTag").textContent =
    k.length > 8 ? k.slice(0, 4) + "…" + k.slice(-4) : k;

  loadMovies();
}

function disconnect() {
  localStorage.removeItem("frame_key");
  state.apiKey = "";
  state.currentPage = 1;
  state.totalPages = 1;
  document.getElementById("gate").classList.remove("hidden");
  document.getElementById("app").classList.remove("visible");
  document.getElementById("gateKeyInput").value = "";
}

// ─── Change API Key ──────────────────────────────
function changeAPIKey() {
  const newKey = prompt(
    "Enter your TMDB API key (or leave blank for default):",
    state.apiKey,
  );
  if (newKey === null) return; // User cancelled

  const keyToUse = newKey.trim() || DEFAULT_API_KEY;

  // Validate the key
  fetch(`${API}/movie/popular?api_key=${keyToUse}&page=1`)
    .then((r) => r.json())
    .then((data) => {
      if (data.status_code === 7) {
        alert("Invalid API key. Your current key remains unchanged.");
        return;
      }
      state.apiKey = keyToUse;
      localStorage.setItem("frame_key", keyToUse);

      // Update topbar display
      const k = state.apiKey;
      document.getElementById("keyTag").textContent =
        k.length > 8 ? k.slice(0, 4) + "…" + k.slice(-4) : k;

      // Show confirmation
      alert("✓ API key updated successfully!");
      loadMovies();
    })
    .catch(() => {
      alert(
        "Network error while validating the key. Please check your connection.",
      );
    });
}

// ─── Navigation ──────────────────────────────────
function setMode(el) {
  state.mode = el.dataset.mode;
  state.genre = null;
  state.query = "";
  document.getElementById("searchInput").value = "";
  hideClear();
  setActiveNav(el);
  document.getElementById("pageTitle").textContent = MODES[state.mode].label;
  loadMovies();
}

function setGenre(el) {
  state.genre = el.dataset.genre;
  state.mode = null;
  state.query = "";
  document.getElementById("searchInput").value = "";
  hideClear();
  setActiveNav(el);
  document.getElementById("pageTitle").textContent =
    GENRE_NAMES[state.genre] || "Genre";
  loadMovies();
}

function setActiveNav(el) {
  document
    .querySelectorAll(".nav-item")
    .forEach((n) => n.classList.remove("active"));
  el.classList.add("active");
}

// ─── Search ──────────────────────────────────────
function bindSearch() {
  const input = document.getElementById("searchInput");
  input.addEventListener("input", () => {
    const q = input.value.trim();
    if (q) {
      document.getElementById("searchClear").classList.add("visible");
    } else {
      hideClear();
    }
    clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(() => {
      if (q) {
        state.query = q;
        document.getElementById("pageTitle").textContent = `Results for "${q}"`;
        document
          .querySelectorAll(".nav-item")
          .forEach((n) => n.classList.remove("active"));
        loadMovies();
      } else {
        state.query = "";
        state.mode = "trending";
        document.getElementById("pageTitle").textContent = "Trending";
        document
          .querySelector('[data-mode="trending"]')
          .classList.add("active");
        loadMovies();
      }
    }, 400);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      clearSearch();
      input.blur();
    }
  });
}

function clearSearch() {
  document.getElementById("searchInput").value = "";
  hideClear();
  state.query = "";
  state.mode = "trending";
  document.getElementById("pageTitle").textContent = "Trending";
  document.querySelector('[data-mode="trending"]').classList.add("active");
  loadMovies();
}

function hideClear() {
  document.getElementById("searchClear").classList.remove("visible");
}

// ─── Fetch & Render ──────────────────────────────
async function loadMovies(page = 1) {
  state.currentPage = page;
  showSkeletons();

  let url;
  if (state.query) {
    url = `${API}/search/movie?api_key=${state.apiKey}&query=${encodeURIComponent(state.query)}&page=${page}&language=en-US`;
  } else if (state.genre) {
    url = `${API}/discover/movie?api_key=${state.apiKey}&with_genres=${state.genre}&sort_by=popularity.desc&vote_count.gte=100&page=${page}&language=en-US`;
  } else {
    const path = MODES[state.mode]?.path || "/trending/movie/week";
    url = `${API}${path}?api_key=${state.apiKey}&language=en-US&page=${page}`;
  }

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.status_code === 7) {
      disconnect();
      return;
    }

    state.totalPages = data.total_pages || 1;
    const movies = data.results || [];
    renderMovies(movies);
  } catch {
    showError();
  }
}

function renderMovies(movies) {
  const grid = document.getElementById("movieGrid");
  const state_ = document.getElementById("stateBox");
  const count = document.getElementById("pageCount");

  state_.innerHTML = "";

  if (!movies.length) {
    grid.innerHTML = "";
    count.textContent = "";
    state_.innerHTML = `
      <div class="state-box">
        <div class="state-icon">◎</div>
        <div class="state-title">Nothing found</div>
        <div class="state-sub">Try a different search or browse a genre.</div>
      </div>`;
    return;
  }

  count.textContent = `${movies.length} titles`;

  grid.innerHTML = movies
    .map((m, i) => {
      const poster = m.poster_path
        ? `<img class="card-poster" src="${IMG}w342${m.poster_path}" alt="${esc(m.title)}" loading="lazy" />`
        : `<div class="card-no-poster">
           <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2" y="2" width="20" height="20" rx="3"/><path d="M8 10l2.5 2.5L14 8l4 6H6l2-4z"/></svg>
           No image
         </div>`;

      const rating = m.vote_average
        ? `<div class="card-rating">
           <svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
           ${m.vote_average.toFixed(1)}
         </div>`
        : "";

      const year = m.release_date ? m.release_date.slice(0, 4) : "—";
      const saved = isInWL(m.id);

      return `
      <div class="movie-card" style="animation-delay:${Math.min(i * 0.035, 0.5)}s"
           onclick="openDetail(${m.id})">
        <div class="card-poster-wrap">
          ${poster}
          ${rating}
          <button class="card-save ${saved ? "saved" : ""}"
                  title="${saved ? "Remove from Watchlist" : "Add to Watchlist"}"
                  onclick="event.stopPropagation(); toggleWL(${m.id}, '${esc(m.title)}', '${m.poster_path || ""}')">
            ${saved ? "★" : "☆"}
          </button>
        </div>
        <div class="card-body">
          <div class="card-title">${esc(m.title)}</div>
          <div class="card-year">${year}</div>
        </div>
      </div>`;
    })
    .join("");
}

function showSkeletons(count = 18) {
  const grid = document.getElementById("movieGrid");
  document.getElementById("stateBox").innerHTML = "";
  document.getElementById("pageCount").textContent = "";
  grid.innerHTML = Array(count)
    .fill(
      `
    <div class="skeleton">
      <div class="skeleton-poster"></div>
      <div class="skeleton-body">
        <div class="skeleton-line w60"></div>
        <div class="skeleton-line w40"></div>
      </div>
    </div>`,
    )
    .join("");
}

function showError() {
  document.getElementById("movieGrid").innerHTML = "";
  document.getElementById("stateBox").innerHTML = `
    <div class="state-box">
      <div class="state-icon">⚠</div>
      <div class="state-title">Something went wrong</div>
      <div class="state-sub">Check your connection and try again.</div>
    </div>`;
}

// ─── Detail Modal ────────────────────────────────
async function openDetail(id) {
  const overlay = document.getElementById("overlay");
  const content = document.getElementById("detailContent");
  content.innerHTML = `<div style="padding:3rem;text-align:center;color:#8A8A96;font-size:0.875rem">Loading…</div>`;
  overlay.classList.add("open");
  document.body.style.overflow = "hidden";

  try {
    const res = await fetch(
      `${API}/movie/${id}?api_key=${state.apiKey}&language=en-US`,
    );
    const m = await res.json();
    const saved = isInWL(m.id);

    const backdrop = m.backdrop_path
      ? `<img class="detail-backdrop" src="${IMG}w780${m.backdrop_path}" alt="" />`
      : `<div class="detail-backdrop-placeholder">◎</div>`;

    const poster = m.poster_path
      ? `<img class="detail-poster" src="${IMG}w185${m.poster_path}" alt="${esc(m.title)}" />`
      : `<div class="detail-poster-placeholder">◎</div>`;

    const genres = (m.genres || [])
      .map((g) => `<span class="genre-pill">${g.name}</span>`)
      .join("");

    const runtime = m.runtime
      ? `${Math.floor(m.runtime / 60)}h ${m.runtime % 60}m`
      : "—";

    const votes = m.vote_count
      ? m.vote_count >= 1000
        ? (m.vote_count / 1000).toFixed(1) + "k"
        : m.vote_count
      : "—";

    const year = m.release_date ? m.release_date.slice(0, 4) : "—";

    content.innerHTML = `
      ${backdrop}
      <div class="detail-body">
        <div class="detail-top">
          ${poster}
          <div class="detail-title-block">
            <div class="detail-title">${esc(m.title)}</div>
            ${m.tagline ? `<div class="detail-tagline">${esc(m.tagline)}</div>` : ""}
            <div class="detail-genres">${genres}</div>
          </div>
        </div>

        <div class="detail-stats">
          <div class="stat">
            <span class="stat-val">${m.vote_average ? m.vote_average.toFixed(1) : "—"}</span>
            <span class="stat-lbl">Rating</span>
          </div>
          <div class="stat">
            <span class="stat-val">${year}</span>
            <span class="stat-lbl">Year</span>
          </div>
          <div class="stat">
            <span class="stat-val">${runtime}</span>
            <span class="stat-lbl">Runtime</span>
          </div>
          <div class="stat">
            <span class="stat-val">${votes}</span>
            <span class="stat-lbl">Votes</span>
          </div>
        </div>

        ${
          m.overview
            ? `
        <div class="detail-divider"></div>
        <div class="detail-section-title">Overview</div>
        <p class="detail-overview">${esc(m.overview)}</p>`
            : ""
        }

        <div class="detail-actions">
          <button class="btn-primary ${saved ? "saved" : ""}"
                  id="detailWLBtn"
                  onclick="toggleWLFromDetail(${m.id}, '${esc(m.title)}', '${m.poster_path || ""}')">
            ${saved ? "★ In Watchlist" : "☆ Add to Watchlist"}
          </button>
          <a href="https://www.themoviedb.org/movie/${m.id}" target="_blank" rel="noopener"
             style="flex:1;text-decoration:none">
            <button class="btn-outline" style="width:100%">
              View on TMDB ↗
            </button>
          </a>
        </div>
      </div>`;
  } catch {
    content.innerHTML = `<div style="padding:3rem;text-align:center;color:#8A8A96">Failed to load details.</div>`;
  }
}

function closeOverlay(e) {
  if (e.target === document.getElementById("overlay")) closeDetail();
}

function closeDetail() {
  document.getElementById("overlay").classList.remove("open");
  document.body.style.overflow = "";
}

// ─── Watchlist ───────────────────────────────────
function isInWL(id) {
  return state.watchlist.some((w) => w.id === id);
}

function toggleWL(id, title, poster) {
  const idx = state.watchlist.findIndex((w) => w.id === id);
  if (idx > -1) {
    state.watchlist.splice(idx, 1);
  } else {
    state.watchlist.push({ id, title, poster });
  }
  saveWL();
  // Update all card save buttons
  document.querySelectorAll(".movie-card").forEach((card) => {
    const btn = card.querySelector(".card-save");
    if (!btn) return;
    const cardId = parseInt(card.getAttribute("onclick")?.match(/\d+/)?.[0]);
    if (cardId === id) {
      const saved = isInWL(id);
      btn.classList.toggle("saved", saved);
      btn.textContent = saved ? "★" : "☆";
    }
  });
}

function toggleWLFromDetail(id, title, poster) {
  toggleWL(id, title, poster);
  const saved = isInWL(id);
  const btn = document.getElementById("detailWLBtn");
  if (btn) {
    btn.textContent = saved ? "★ In Watchlist" : "☆ Add to Watchlist";
    btn.classList.toggle("saved", saved);
  }
  refreshWLPanel();
}

function saveWL() {
  localStorage.setItem("frame_wl", JSON.stringify(state.watchlist));
  updateWLBadge();
  refreshWLPanel();
}

function updateWLBadge() {
  document.getElementById("wlBadge").textContent = state.watchlist.length;
  document.getElementById("wlCount").textContent =
    `${state.watchlist.length} film${state.watchlist.length !== 1 ? "s" : ""}`;
}

function toggleWatchlist() {
  const panel = document.getElementById("watchlistPanel");
  const isOpen = panel.classList.toggle("open");
  if (isOpen) refreshWLPanel();
}

function refreshWLPanel() {
  const scroll = document.getElementById("watchlistScroll");
  updateWLBadge();

  if (!state.watchlist.length) {
    scroll.innerHTML = `<span style="font-size:0.8rem;color:#8A8A96;align-self:center">Your watchlist is empty.</span>`;
    return;
  }

  scroll.innerHTML = state.watchlist
    .map((w) => {
      const thumb = w.poster
        ? `<img src="${IMG}w92${w.poster}" alt="" />`
        : `<div class="wl-chip-no-poster">◎</div>`;
      return `
      <div class="wl-chip">
        ${thumb}
        <span class="wl-chip-title" title="${esc(w.title)}">${esc(w.title)}</span>
        <button class="wl-chip-remove" onclick="removeFromWL(${w.id})" title="Remove">✕</button>
      </div>`;
    })
    .join("");
}

function removeFromWL(id) {
  state.watchlist = state.watchlist.filter((w) => w.id !== id);
  saveWL();
}

function clearWatchlist() {
  state.watchlist = [];
  saveWL();
}

// ─── Sidebar toggle (mobile) ─────────────────────
function toggleSidebar() {
  document.getElementById("sidebar").classList.toggle("open");
}

// Close sidebar on outside click (mobile)
document.addEventListener("click", (e) => {
  const sidebar = document.getElementById("sidebar");
  const toggle = document.getElementById("menuToggle");
  if (
    window.innerWidth <= 768 &&
    sidebar.classList.contains("open") &&
    !sidebar.contains(e.target) &&
    !toggle.contains(e.target)
  ) {
    sidebar.classList.remove("open");
  }
});

// ─── Keyboard shortcuts ──────────────────────────
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeDetail();
  if (e.key === "/" && e.target.tagName !== "INPUT") {
    e.preventDefault();
    document.getElementById("searchInput").focus();
  }
});

// Gate: Enter key
document.addEventListener("DOMContentLoaded", () => {
  const gateInput = document.getElementById("gateKeyInput");
  if (gateInput) {
    gateInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") saveKey();
    });
  }

  // Setup dark mode toggle if it exists
  setTimeout(() => setupDarkModeToggle(), 100);
});

// ─── Utility ─────────────────────────────────────
function esc(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ─── Dark Mode ───────────────────────────────────
function setupDarkModeToggle() {
  const toggle = document.getElementById("darkModeToggle");
  if (!toggle) return;
  toggle.addEventListener("click", toggleDarkMode);
}

function toggleDarkMode() {
  state.darkMode = !state.darkMode;
  localStorage.setItem("frame_dark", state.darkMode);

  if (state.darkMode) {
    document.documentElement.classList.add("dark-mode");
  } else {
    document.documentElement.classList.remove("dark-mode");
  }

  const toggle = document.getElementById("darkModeToggle");
  if (toggle) toggle.classList.toggle("active", state.darkMode);
}
