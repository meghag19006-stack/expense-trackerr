/* ==========================================================
   Personal Expense & Budget Tracker - Frontend JavaScript
   Each entered name gets its own budget and expenses in SQLite.
   ========================================================== */

const ACTIVE_USER_KEY = "expense_tracker_active_user_id";

const CATEGORY_COLORS = {
    food: "#f97316",
    travel: "#3b82f6",
    bills: "#8b5cf6",
    default: "#10b981",
};

const DONUT_RADIUS = 46;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

let activeUser = null;
let currentMonthlyBudget = 0;

// Indian Rupee formatter (e.g., ₹1,250.00)
const inrFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
});

function formatINR(amount) {
    return inrFormatter.format(Number(amount) || 0);
}

function formatINRCompact(amount) {
    return inrCompactFormatter.format(Math.round(Number(amount) || 0));
}

function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function getDaysLeftInCurrentMonth() {
    const now = new Date();
    const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Math.max(totalDays - now.getDate() + 1, 1);
}

function formatDisplayDate(isoDate) {
    const [year, month, day] = isoDate.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

function categoryStyleClass(categoryName) {
    const name = (categoryName || "").toLowerCase();
    if (name === "food") return "food";
    if (name === "travel") return "travel";
    if (name === "bills") return "bills";
    return "default";
}

function showMessage(message, type = "success") {
    const banner = document.getElementById("statusMessage");
    banner.textContent = message;
    banner.className = `status-message ${type}`;
    window.clearTimeout(showMessage.timer);
    showMessage.timer = window.setTimeout(() => {
        banner.classList.add("hidden");
    }, 3500);
}

function showWelcomeScreen() {
    activeUser = null;
    currentMonthlyBudget = 0;
    localStorage.removeItem(ACTIVE_USER_KEY);

    document.getElementById("dashboardView").classList.add("hidden");
    document.getElementById("welcomeScreen").classList.remove("hidden");
    document.getElementById("welcomeError").classList.add("hidden");
    document.getElementById("inlineBudgetForm").classList.add("hidden");

    const nameInput = document.getElementById("welcomeNameInput");
    nameInput.value = "";
    nameInput.focus();
}

function showDashboardForUser(user) {
    activeUser = user;
    localStorage.setItem(ACTIVE_USER_KEY, String(user.user_id));

    // Show name and its first letter in top right
    document.getElementById("userName").textContent = user.name;
    document.getElementById("userAvatar").textContent = (user.name || "?").trim().charAt(0).toUpperCase();

    // Clear previous filters & forms when switching users
    document.getElementById("filterCategory").value = "";
    document.getElementById("filterMonth").value = "";
    document.getElementById("filterStartDate").value = "";
    document.getElementById("filterEndDate").value = "";
    document.getElementById("amountInput").value = "";
    document.getElementById("noteInput").value = "";
    document.getElementById("setupBudgetInput").value = "";
    document.getElementById("inlineBudgetForm").classList.add("hidden");
    document.getElementById("statusMessage").classList.add("hidden");

    document.getElementById("welcomeScreen").classList.add("hidden");
    document.getElementById("dashboardView").classList.remove("hidden");
}

function getActiveFilterParams() {
    const params = new URLSearchParams();
    params.set("user_id", String(activeUser.user_id));

    const categoryId = document.getElementById("filterCategory").value;
    const month = document.getElementById("filterMonth").value;
    const startDate = document.getElementById("filterStartDate").value;
    const endDate = document.getElementById("filterEndDate").value;

    if (categoryId) params.set("category_id", categoryId);
    if (month) params.set("month", month);
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);

    return `?${params.toString()}`;
}

function hasActiveFilters() {
    return Boolean(
        document.getElementById("filterCategory").value ||
        document.getElementById("filterMonth").value ||
        document.getElementById("filterStartDate").value ||
        document.getElementById("filterEndDate").value
    );
}

function describeActiveFilters() {
    const parts = [];
    const catSelect = document.getElementById("filterCategory");
    const month = document.getElementById("filterMonth").value;
    const startDate = document.getElementById("filterStartDate").value;
    const endDate = document.getElementById("filterEndDate").value;

    if (catSelect.value) {
        parts.push(catSelect.options[catSelect.selectedIndex].text);
    }
    if (month) {
        parts.push(`Month: ${month}`);
    }
    if (startDate && endDate) {
        parts.push(`${startDate} to ${endDate}`);
    } else if (startDate) {
        parts.push(`From ${startDate}`);
    } else if (endDate) {
        parts.push(`Until ${endDate}`);
    }

    return parts.length ? `Filtered by: ${parts.join(" · ")}` : "Showing all expenses";
}

function renderBudgetHero(monthlyBudget, totalSpent) {
    currentMonthlyBudget = Number(monthlyBudget) || 0;
    const setupEl = document.getElementById("budgetSetupState");
    const activeEl = document.getElementById("budgetActiveState");
    const navBtn = document.getElementById("navSetBudgetBtn");

    if (currentMonthlyBudget <= 0) {
        setupEl.classList.remove("hidden");
        activeEl.classList.add("hidden");
        navBtn.textContent = "Set Budget";
        return;
    }

    setupEl.classList.add("hidden");
    activeEl.classList.remove("hidden");
    navBtn.textContent = "Edit Budget";

    const remaining = currentMonthlyBudget - totalSpent;
    const rawPercent = (totalSpent / currentMonthlyBudget) * 100;
    const barPercent = Math.min(Math.max(rawPercent, 0), 100);
    const daysLeft = getDaysLeftInCurrentMonth();
    const dailySafe = remaining > 0 ? remaining / daysLeft : 0;

    const statusLabelEl = document.getElementById("budgetStatusLabel");
    const balanceEl = document.getElementById("budgetRemaining");
    const badgeEl = document.getElementById("budgetHealthBadge");
    const fillEl = document.getElementById("budgetProgressFill");

    badgeEl.classList.remove("warning", "over");
    fillEl.classList.remove("warning", "over");

    if (remaining < 0) {
        statusLabelEl.textContent = "Over Budget By";
        balanceEl.textContent = formatINR(Math.abs(remaining));
        badgeEl.textContent = "Exceeded";
        badgeEl.classList.add("over");
        fillEl.classList.add("over");
    } else if (rawPercent >= 80) {
        statusLabelEl.textContent = "Remaining Balance";
        balanceEl.textContent = formatINR(remaining);
        badgeEl.textContent = "Watch spending";
        badgeEl.classList.add("warning");
        fillEl.classList.add("warning");
    } else {
        statusLabelEl.textContent = "Remaining Balance";
        balanceEl.textContent = formatINR(remaining);
        badgeEl.textContent = "On track";
    }

    fillEl.style.width = `${barPercent}%`;
    document.getElementById("budgetUsedPercent").textContent = `${Math.round(rawPercent)}% used`;
    document.getElementById("budgetRatioText").textContent = `${formatINR(totalSpent)} of ${formatINR(currentMonthlyBudget)}`;
    document.getElementById("heroBudgetTotal").textContent = formatINR(currentMonthlyBudget);
    document.getElementById("heroSpentTotal").textContent = formatINR(totalSpent);
    document.getElementById("heroDailySpend").textContent = formatINR(dailySafe);
    document.getElementById("heroDaysLeft").textContent = daysLeft === 1 ? "1 day" : `${daysLeft} days`;
    document.getElementById("budgetFilterNote").textContent = hasActiveFilters()
        ? describeActiveFilters()
        : "Based on all recorded expenses";
}

function renderDonutChart(categories, grandTotal) {
    const segmentsGroup = document.getElementById("donutSegments");
    document.getElementById("donutTotalLabel").textContent = formatINRCompact(grandTotal);

    if (grandTotal <= 0) {
        segmentsGroup.innerHTML = "";
        return;
    }

    let offset = 0;
    const svgParts = [];

    categories.forEach((cat) => {
        const total = Number(cat.total_amount) || 0;
        if (total <= 0) return;

        const fraction = total / grandTotal;
        const segmentLength = fraction * DONUT_CIRCUMFERENCE;
        const styleKey = categoryStyleClass(cat.category_name);
        const color = CATEGORY_COLORS[styleKey] || CATEGORY_COLORS.default;

        svgParts.push(
            `<circle cx="60" cy="60" r="${DONUT_RADIUS}" class="donut-segment"
                stroke="${color}"
                stroke-dasharray="${segmentLength} ${DONUT_CIRCUMFERENCE}"
                stroke-dashoffset="${-offset}"></circle>`
        );
        offset += segmentLength;
    });

    segmentsGroup.innerHTML = svgParts.join("");
}

function renderExpensesTable(expenses) {
    const tbody = document.getElementById("expenseTableBody");

    if (!expenses.length) {
        const filtered = hasActiveFilters();
        tbody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state-box">
                        <div class="empty-icon">₹</div>
                        <p class="empty-title">${filtered ? "No matching expenses" : "No expenses recorded yet"}</p>
                        <p class="empty-desc">${
                            filtered
                                ? "Try changing or resetting your filters above."
                                : "Use the Add New Expense form above to record your first transaction."
                        }</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = expenses
        .map((exp) => {
            const styleKey = categoryStyleClass(exp.category_name);
            const noteHtml = exp.note
                ? `<span>${escapeHtml(exp.note)}</span>`
                : `<span class="note-empty">No note</span>`;
            return `
                <tr>
                    <td class="date-cell">${formatDisplayDate(exp.spent_date)}</td>
                    <td><span class="badge badge-${styleKey}">${escapeHtml(exp.category_name)}</span></td>
                    <td>${noteHtml}</td>
                    <td class="num-col">${formatINR(exp.amount)}</td>
                    <td class="action-col">
                        <button
                            type="button"
                            class="btn btn-danger-outline"
                            data-delete-id="${exp.expense_id}"
                        >
                            Delete
                        </button>
                    </td>
                </tr>
            `;
        })
        .join("");
}

function renderSummary(summary) {
    const grandTotal = Number(summary.grand_total) || 0;
    const monthlyBudget = Number(summary.monthly_budget) || 0;

    renderBudgetHero(monthlyBudget, grandTotal);

    document.getElementById("grandTotal").textContent = formatINR(grandTotal);
    document.getElementById("totalCount").textContent = summary.total_count || 0;
    document.getElementById("filterStatusText").textContent = describeActiveFilters();

    const topNameEl = document.getElementById("topCategoryName");
    const topAmtEl = document.getElementById("topCategoryAmount");
    if (summary.top_category) {
        topNameEl.textContent = summary.top_category.category_name;
        topAmtEl.textContent = `${formatINR(summary.top_category.total_amount)} spent`;
    } else {
        topNameEl.textContent = "—";
        topAmtEl.textContent = "No expenses yet";
    }

    const categories = summary.by_category || [];
    renderDonutChart(categories, grandTotal);

    const listEl = document.getElementById("categorySummaryList");
    if (!categories.length) {
        listEl.innerHTML = `<p class="empty-inline">No categories found.</p>`;
        return;
    }

    listEl.innerHTML = categories
        .map((cat) => {
            const total = Number(cat.total_amount) || 0;
            const share = grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0;
            const styleKey = categoryStyleClass(cat.category_name);
            const countLabel = cat.expense_count === 1 ? "1 item" : `${cat.expense_count} items`;

            return `
                <div class="cat-summary-item">
                    <div class="cat-summary-top">
                        <span class="cat-summary-name">
                            <span class="cat-dot cat-dot-${styleKey}"></span>
                            <span>${escapeHtml(cat.category_name)}</span>
                            <span class="cat-count">${countLabel}</span>
                        </span>
                        <span class="cat-summary-amount">
                            ${formatINR(total)}
                            <span class="cat-share">${share}%</span>
                        </span>
                    </div>
                    <div class="cat-bar-track" aria-hidden="true">
                        <div class="cat-bar-fill cat-bar-${styleKey}" style="width: ${share}%"></div>
                    </div>
                </div>
            `;
        })
        .join("");
}

async function loadCategories() {
    const res = await fetch("/api/categories");
    if (!res.ok) {
        showMessage("Failed to load categories.", "error");
        return;
    }
    const categories = await res.json();

    const addSelect = document.getElementById("categoryInput");
    const filterSelect = document.getElementById("filterCategory");

    addSelect.innerHTML = `<option value="">Select category</option>`;
    filterSelect.innerHTML = `<option value="">All Categories</option>`;

    categories.forEach((cat) => {
        const opt1 = document.createElement("option");
        opt1.value = cat.category_id;
        opt1.textContent = cat.category_name;
        addSelect.appendChild(opt1);

        const opt2 = document.createElement("option");
        opt2.value = cat.category_id;
        opt2.textContent = cat.category_name;
        filterSelect.appendChild(opt2);
    });
}

async function refreshDashboard() {
    if (!activeUser) return;
    const queryString = getActiveFilterParams();

    try {
        const [expensesRes, summaryRes] = await Promise.all([
            fetch(`/api/expenses${queryString}`),
            fetch(`/api/summary${queryString}`),
        ]);

        const expensesData = await expensesRes.json();
        const summaryData = await summaryRes.json();

        if (!expensesRes.ok) {
            showMessage(expensesData.error || "Could not load expenses.", "error");
            return;
        }
        if (!summaryRes.ok) {
            showMessage(summaryData.error || "Could not load summary.", "error");
            return;
        }

        renderExpensesTable(expensesData);
        renderSummary(summaryData);
    } catch (err) {
        showMessage("Network error while connecting to the Flask server.", "error");
    }
}

async function handleWelcomeSubmit(event) {
    event.preventDefault();
    const errorEl = document.getElementById("welcomeError");
    const name = document.getElementById("welcomeNameInput").value.trim();

    if (!name) {
        errorEl.textContent = "Please enter your name.";
        errorEl.classList.remove("hidden");
        return;
    }

    errorEl.classList.add("hidden");

    try {
        const res = await fetch("/api/users/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name }),
        });
        const data = await res.json();

        if (!res.ok) {
            errorEl.textContent = data.error || "Could not start session.";
            errorEl.classList.remove("hidden");
            return;
        }

        showDashboardForUser(data.user);
        await refreshDashboard();
    } catch (err) {
        errorEl.textContent = "Network error while connecting to the server.";
        errorEl.classList.remove("hidden");
    }
}

async function saveBudget(amountValue) {
    if (!activeUser) return false;
    const value = Number(amountValue);
    if (!Number.isFinite(value) || value <= 0) {
        showMessage("Please enter a budget greater than ₹0.", "error");
        return false;
    }

    try {
        const res = await fetch("/api/budget", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                user_id: activeUser.user_id,
                monthly_budget: value,
            }),
        });
        const data = await res.json();

        if (!res.ok) {
            showMessage(data.error || "Could not save budget.", "error");
            return false;
        }

        document.getElementById("inlineBudgetForm").classList.add("hidden");
        showMessage(`Personal budget saved: ${formatINR(data.monthly_budget)}`, "success");
        await refreshDashboard();
        return true;
    } catch (err) {
        showMessage("Network error while saving budget.", "error");
        return false;
    }
}

async function handleAddExpense(event) {
    event.preventDefault();
    if (!activeUser) return;

    const payload = {
        user_id: activeUser.user_id,
        category_id: document.getElementById("categoryInput").value,
        amount: document.getElementById("amountInput").value,
        spent_date: document.getElementById("dateInput").value,
        note: document.getElementById("noteInput").value.trim(),
    };

    try {
        const res = await fetch("/api/expenses", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
            showMessage(data.error || "Failed to add expense.", "error");
            return;
        }

        document.getElementById("amountInput").value = "";
        document.getElementById("noteInput").value = "";
        showMessage(`Added ${formatINR(data.amount)} under ${data.category_name}.`, "success");
        await refreshDashboard();
    } catch (err) {
        showMessage("Network error while adding expense.", "error");
    }
}

async function handleDeleteExpense(expenseId) {
    if (!activeUser) return;
    const confirmed = window.confirm("Delete this expense permanently?");
    if (!confirmed) return;

    try {
        const res = await fetch(`/api/expenses/${expenseId}?user_id=${activeUser.user_id}`, {
            method: "DELETE",
        });
        const data = await res.json();

        if (!res.ok) {
            showMessage(data.error || "Failed to delete expense.", "error");
            return;
        }

        showMessage("Expense deleted.", "success");
        await refreshDashboard();
    } catch (err) {
        showMessage("Network error while deleting expense.", "error");
    }
}

function openBudgetControl() {
    document.getElementById("budgetHero").scrollIntoView({ behavior: "smooth", block: "center" });
    if (currentMonthlyBudget <= 0) {
        document.getElementById("setupBudgetInput").focus();
    } else {
        const form = document.getElementById("inlineBudgetForm");
        const input = document.getElementById("inlineBudgetInput");
        input.value = currentMonthlyBudget;
        form.classList.remove("hidden");
        input.focus();
    }
}

function setupEventListeners() {
    // Welcome screen
    document.getElementById("welcomeForm").addEventListener("submit", handleWelcomeSubmit);

    // Switch User button returns to the welcome screen
    document.getElementById("switchUserBtn").addEventListener("click", showWelcomeScreen);

    // Budget setup form (initial state)
    document.getElementById("setupBudgetForm").addEventListener("submit", async (event) => {
        event.preventDefault();
        await saveBudget(document.getElementById("setupBudgetInput").value);
    });

    // Quick preset chips fill the input
    document.querySelectorAll("[data-preset]").forEach((chip) => {
        chip.addEventListener("click", () => {
            document.getElementById("setupBudgetInput").value = chip.dataset.preset;
            document.getElementById("setupBudgetInput").focus();
        });
    });

    // Top navbar Set/Edit Budget button
    document.getElementById("navSetBudgetBtn").addEventListener("click", openBudgetControl);

    // Inline Change Budget controls
    document.getElementById("editBudgetBtn").addEventListener("click", () => {
        const form = document.getElementById("inlineBudgetForm");
        const input = document.getElementById("inlineBudgetInput");
        input.value = currentMonthlyBudget;
        form.classList.toggle("hidden");
        if (!form.classList.contains("hidden")) {
            input.focus();
        }
    });

    document.getElementById("cancelBudgetEditBtn").addEventListener("click", () => {
        document.getElementById("inlineBudgetForm").classList.add("hidden");
    });

    document.getElementById("inlineBudgetForm").addEventListener("submit", async (event) => {
        event.preventDefault();
        await saveBudget(document.getElementById("inlineBudgetInput").value);
    });

    // Add expense
    document.getElementById("expenseForm").addEventListener("submit", handleAddExpense);

    // Filters
    document.getElementById("filterForm").addEventListener("submit", (event) => {
        event.preventDefault();
        refreshDashboard();
    });

    document.getElementById("filterMonth").addEventListener("change", (event) => {
        if (event.target.value) {
            document.getElementById("filterStartDate").value = "";
            document.getElementById("filterEndDate").value = "";
        }
    });

    document.getElementById("filterStartDate").addEventListener("change", (event) => {
        if (event.target.value) {
            document.getElementById("filterMonth").value = "";
        }
    });

    document.getElementById("filterEndDate").addEventListener("change", (event) => {
        if (event.target.value) {
            document.getElementById("filterMonth").value = "";
        }
    });

    document.getElementById("filterCategory").addEventListener("change", refreshDashboard);

    document.getElementById("clearFiltersBtn").addEventListener("click", () => {
        document.getElementById("filterCategory").value = "";
        document.getElementById("filterMonth").value = "";
        document.getElementById("filterStartDate").value = "";
        document.getElementById("filterEndDate").value = "";
        refreshDashboard();
    });

    // Delegate delete buttons from table
    document.getElementById("expenseTableBody").addEventListener("click", (event) => {
        const btn = event.target.closest("[data-delete-id]");
        if (!btn) return;
        handleDeleteExpense(btn.dataset.deleteId);
    });
}

async function init() {
    document.getElementById("dateInput").value = getTodayISO();
    setupEventListeners();
    await loadCategories();

    // Restore previously active user if they still exist in SQLite
    const savedUserId = localStorage.getItem(ACTIVE_USER_KEY);
    if (savedUserId) {
        try {
            const res = await fetch(`/api/users/${savedUserId}`);
            if (res.ok) {
                const user = await res.json();
                showDashboardForUser(user);
                await refreshDashboard();
                return;
            }
        } catch (err) {
            // Fall through to welcome screen
        }
    }

    showWelcomeScreen();
}

document.addEventListener("DOMContentLoaded", init);
