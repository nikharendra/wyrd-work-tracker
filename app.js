/* =========================================================
   WORK LEDGER
   Part 1 — Data loading and application initialization
========================================================= */

const STATUS_LABELS = {
  todo: "To do",
  in_progress: "In progress",
  client_review: "Client review",
  blocked: "Blocked",
  done: "Done",
};

const PRIORITY_ORDER = {
  urgent: 4,
  high: 3,
  normal: 2,
  low: 1,
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/* =========================================================
   APPLICATION STATE
========================================================= */

const state = {
  today: null,

  originalItems: [],
  items: [],
  people: [],
  clients: [],

  filteredItems: [],

  filters: {
    search: "",
    client: "",
    status: "",
    priority: "",
    owner: "",
  },

  datasetMode: "normal",
};

/* =========================================================
   DOM REFERENCES
========================================================= */

const elements = {
  subtitle: document.getElementById("subtitle"),
  referenceDate: document.getElementById("reference-date"),

  overdueCount: document.getElementById("overdue-count"),
  blockedCount: document.getElementById("blocked-count"),
  todayCount: document.getElementById("today-count"),

  priorityList: document.getElementById("priority-list"),
  prioritySummary: document.getElementById("priority-summary"),

  registerCount: document.getElementById("register-count"),
  datasetMode: document.getElementById("dataset-mode"),
  rows: document.getElementById("rows"),

  searchInput: document.getElementById("search-input"),
  clientFilter: document.getElementById("client-filter"),
  statusFilter: document.getElementById("status-filter"),
  priorityFilter: document.getElementById("priority-filter"),
  ownerFilter: document.getElementById("owner-filter"),

  resetFilters: document.getElementById("reset-filters"),
  emptyState: document.getElementById("empty-state"),
  emptyReset: document.getElementById("empty-reset"),

  themeToggle: document.getElementById("theme-toggle"),
  themeLabel: document.getElementById("theme-label"),
};

/* =========================================================
   DATA LOADING
========================================================= */

async function loadData() {
  try {
    const [workResponse, peopleResponse] = await Promise.all([
      fetch("./data/work-items.json"),
      fetch("./data/people-and-clients.json"),
    ]);

    if (!workResponse.ok || !peopleResponse.ok) {
      throw new Error("Unable to load workspace data.");
    }

    const [workData, peopleData] = await Promise.all([
      workResponse.json(),
      peopleResponse.json(),
    ]);

    if (
      !Array.isArray(workData.items) ||
      !Array.isArray(peopleData.people) ||
      !Array.isArray(peopleData.clients)
    ) {
      throw new Error("The workspace data has an invalid structure.");
    }

    state.today = workData.today;
    state.originalItems = workData.items;
    state.items = [...state.originalItems];
    state.people = peopleData.people;
    state.clients = peopleData.clients;
    initializeWorkspace();
  } catch (error) {
    console.error("Work Ledger initialization failed:", error);

    elements.subtitle.textContent = "Unable to load production records.";

    elements.rows.innerHTML = `
      <tr>
        <td colspan="7" class="loading-cell">
          Workspace data could not be loaded.
          Please check the local server and JSON files.
        </td>
      </tr>
    `;

    elements.priorityList.innerHTML = `
      <p class="loading-message">
        Priority information is unavailable.
      </p>
    `;
  }
}

/* =========================================================
   INITIALIZATION
========================================================= */

function createOverloadedDataset() {
  const additionalCopies = [2, 3, 4, 5];

  const duplicatedItems = additionalCopies.flatMap((copyNumber) => {
    return state.originalItems.map((item) => ({
      ...item,
      id: `${item.id}-${copyNumber}`,
    }));
  });

  return [...state.originalItems, ...duplicatedItems];
}

function initializeWorkspace() {
  const clientCount = state.clients.length;

  elements.subtitle.textContent = `${state.items.length} items across ${clientCount} clients`;

  elements.referenceDate.textContent = formatDate(state.today);

  state.filteredItems = [...state.items];

  populateFilterOptions();
  initializeFilters();

  renderMetrics();
  renderPriorityQueue();
  renderWorkRegister();

  console.log("Work Ledger initialized successfully.");

  console.log({
    referenceDate: state.today,
    totalItems: state.items.length,
    totalPeople: state.people.length,
    totalClients: clientCount,
    items: state.items,
    people: state.people,
    clients: state.clients,
  });
}

/* =========================================================
   DATE UTILITIES
========================================================= */

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);

  return `${String(day).padStart(2, "0")} ${MONTHS[month - 1]} ${year}`;
}
function getOwnerNames(ownerInitials) {
  return ownerInitials
    .map((initials) => {
      const person = state.people.find(
        (member) => member.initials === initials,
      );

      return person ? person.name : initials;
    })
    .join(", ");
}

/* =========================================================
   PART 4 — POPULATE FILTER OPTIONS
========================================================= */

function populateFilterOptions() {
  // Populate client dropdown
  elements.clientFilter.innerHTML = `
    <option value="">All clients</option>
    ${state.clients
      .map(
        (client) => `
        <option value="${escapeHtml(client.name)}">
          ${escapeHtml(client.name)}
        </option>
      `,
      )
      .join("")}
  `;

  // Populate owner dropdown
  elements.ownerFilter.innerHTML = `
    <option value="">All owners</option>
    ${state.people
      .map(
        (person) => `
        <option value="${escapeHtml(person.initials)}">
          ${escapeHtml(person.name)}
        </option>
      `,
      )
      .join("")}
  `;
}

/* =========================================================
   PART 4 — APPLY WORK FILTERS
========================================================= */

function applyFilters() {
  const { search, client, status, priority, owner } = state.filters;

  state.filteredItems = state.items.filter((item) => {
    const searchText = [
      item.id,
      item.title,
      item.client,
      item.brand,
      item.type,
      item.owners.join(" "),
      getOwnerNames(item.owners),
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchText.includes(search.toLowerCase());

    const matchesClient = !client || item.client === client;

    const matchesStatus = !status || item.status === status;

    const matchesPriority = !priority || item.priority === priority;

    const matchesOwner = !owner || item.owners.includes(owner);

    return (
      matchesSearch &&
      matchesClient &&
      matchesStatus &&
      matchesPriority &&
      matchesOwner
    );
  });

  renderWorkRegister();
}

/* =========================================================
   PART 4 — FILTER EVENT LISTENERS
========================================================= */

function initializeFilters() {
  elements.searchInput.addEventListener("input", (event) => {
    state.filters.search = event.target.value.trim();
    applyFilters();
  });

  elements.clientFilter.addEventListener("change", (event) => {
    state.filters.client = event.target.value;
    applyFilters();
  });

  elements.statusFilter.addEventListener("change", (event) => {
    state.filters.status = event.target.value;
    applyFilters();
  });

  elements.priorityFilter.addEventListener("change", (event) => {
    state.filters.priority = event.target.value;
    applyFilters();
  });

  elements.ownerFilter.addEventListener("change", (event) => {
    state.filters.owner = event.target.value;
    applyFilters();
  });

  elements.resetFilters.addEventListener("click", () => {
    state.filters = {
      search: "",
      client: "",
      status: "",
      priority: "",
      owner: "",
    };

    elements.searchInput.value = "";
    elements.clientFilter.value = "";
    elements.statusFilter.value = "";
    elements.priorityFilter.value = "";
    elements.ownerFilter.value = "";

    applyFilters();
  });

  elements.emptyReset.addEventListener("click", () => {
    elements.resetFilters.click();
  });

  elements.datasetMode.addEventListener("change", (event) => {
    state.datasetMode = event.target.value;

    if (state.datasetMode === "normal") {
      state.items = [...state.originalItems];
    } else if (state.datasetMode === "empty") {
      state.items = [];
    } else if (state.datasetMode === "overloaded") {
      state.items = createOverloadedDataset();
    }

    elements.subtitle.textContent =
      `${state.items.length} items across ${state.clients.length} clients`;

    elements.resetFilters.click();

    renderMetrics();
    renderPriorityQueue();
  });
}

function escapeHtml(value) {
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return String(value).replace(/[&<>"']/g, (character) => {
    return entities[character];
  });
}

/* =========================================================
   START APPLICATION
========================================================= */

/* =========================================================
   PART 2 — OPERATIONAL METRICS
========================================================= */

function isUnfinished(item) {
  return item.status !== "done";
}

function isOverdue(item) {
  return isUnfinished(item) && item.due < state.today;
}

function isDueToday(item) {
  return isUnfinished(item) && item.due === state.today;
}

function getOperationalMetrics() {
  const unfinishedItems = state.items.filter(isUnfinished);

  return {
    overdue: unfinishedItems.filter(isOverdue).length,

    blocked: unfinishedItems.filter((item) => item.status === "blocked").length,

    dueToday: unfinishedItems.filter(isDueToday).length,
  };
}

/* =========================================================
   PART 2 — PRIORITY QUEUE
========================================================= */

function getPriorityScore(item) {
  let score = 0;

  // Deadline urgency
  if (isOverdue(item)) {
    score += 100;
  } else if (isDueToday(item)) {
    score += 70;
  }

  // Blocked work needs intervention
  if (item.status === "blocked") {
    score += 60;
  }

  // Business priority
  score += (PRIORITY_ORDER[item.priority] || 0) * 10;

  return score;
}

function getPriorityItems(limit = 5) {
  return state.items
    .filter(isUnfinished)
    .filter((item) => getPriorityScore(item) >= 40)
    .sort((a, b) => {
      const scoreDifference = getPriorityScore(b) - getPriorityScore(a);

      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      return a.due.localeCompare(b.due);
    })
    .slice(0, limit);
}

/* =========================================================
   PART 2 — RENDER OPERATIONAL METRICS
========================================================= */

function renderMetrics() {
  const metrics = getOperationalMetrics();

  elements.overdueCount.textContent = metrics.overdue;
  elements.blockedCount.textContent = metrics.blocked;
  elements.todayCount.textContent = metrics.dueToday;
}

/* =========================================================
   PART 2 — RENDER PRIORITY QUEUE
========================================================= */

function renderPriorityQueue() {
  const priorityItems = getPriorityItems();

  elements.prioritySummary.textContent = `${priorityItems.length} ITEMS TO REVIEW`;

  if (priorityItems.length === 0) {
    elements.priorityList.innerHTML = `
      <p class="loading-message">
        No outstanding priority work.
      </p>
    `;

    return;
  }

  elements.priorityList.innerHTML = priorityItems
    .map((item) => {
      const overdue = isOverdue(item);
      const blocked = item.status === "blocked";

      const statusText = overdue
        ? "OVERDUE"
        : blocked
          ? "BLOCKED"
          : isDueToday(item)
            ? "DUE TODAY"
            : item.priority.toUpperCase();

      const statusClass = overdue ? "is-overdue" : blocked ? "is-blocked" : "";

      return `
        <article class="priority-row">
          <div class="priority-main">
            <span class="priority-title">
              ${escapeHtml(item.title)}
            </span>

            <div class="priority-meta">
              ${escapeHtml(item.id)} ·
              ${escapeHtml(item.client)} ·
              ${escapeHtml(item.owners.join(", "))}
            </div>
          </div>

          <span class="priority-status ${statusClass}">
            ${statusText}
          </span>

          <time class="priority-deadline">
            ${formatDate(item.due)}
           
          </time>
        </article>
      `;
    })
    .join("");
}

/* =========================================================
   PART 3 — RENDER WORK REGISTER
========================================================= */

function renderWorkRegister() {
  const items = state.filteredItems;

  elements.registerCount.textContent = `${items.length} ITEMS`;

  if (items.length === 0) {
    elements.rows.innerHTML = "";
    elements.emptyState.hidden = false;
    return;
  }

  elements.emptyState.hidden = true;

  elements.rows.innerHTML = items
    .map((item) => {
      const overdue = isOverdue(item);

      return `
        <tr class="${item.status === "done" ? "is-done" : ""}">
          <td>${escapeHtml(item.id)}</td>

          <td>
            ${escapeHtml(item.title)}
          </td>

          <td>
            ${escapeHtml(item.client)}
            <br>
            <small>${escapeHtml(item.brand)}</small>
          </td>

          <td>
            <span class="status ${escapeHtml(item.status)}">
              ${escapeHtml(STATUS_LABELS[item.status] || item.status)}
            </span>
          </td>

          <td>
            <span class="priority ${escapeHtml(item.priority)}">
              ${escapeHtml(item.priority)}
            </span>
          </td>

          <td>${escapeHtml(getOwnerNames(item.owners))}</td>

          <td>
            <time class="due ${overdue ? "is-overdue" : ""}"
                  datetime="${escapeHtml(item.due)}">
              ${formatDate(item.due)}
            </time>
          </td>
        </tr>
      `;
    })
    .join("");
}

/* =========================================================
   THEME — LIGHT / DARK MODE
========================================================= */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;

  const isDark = theme === "dark";

  elements.themeLabel.textContent = isDark ? "LIGHT MODE" : "DARK MODE";

  elements.themeToggle.setAttribute(
    "aria-label",
    isDark ? "Switch to light theme" : "Switch to dark theme",
  );
}

function initializeTheme() {
  const savedTheme = localStorage.getItem("work-ledger-theme");
  const initialTheme = savedTheme === "dark" ? "dark" : "light";

  applyTheme(initialTheme);

  elements.themeToggle.addEventListener("click", () => {
    const currentTheme = document.documentElement.dataset.theme;
    const nextTheme = currentTheme === "dark" ? "light" : "dark";

    applyTheme(nextTheme);
    localStorage.setItem("work-ledger-theme", nextTheme);
  });
}

initializeTheme();
loadData();
