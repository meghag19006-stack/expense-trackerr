# Personal Expense & Budget Tracker

A clean, modern web app built with **HTML, CSS, JavaScript**, **Python Flask**, and **SQLite**. When you open the app, it asks **"What's your name?"** and gives each person their own personal monthly budget and expenses stored in SQLite.

## Features

- **Simple Welcome Screen** — no fixed user and no password needed. Enter any name and click **Start**; email is optional.
- **Per-User Dashboard & Switch User** — each name has its own budget and expenses. New names start with an empty dashboard; returning to a saved name restores their data.
- **Personal Monthly Budget (Saved in SQLite)** — set or update your personal budget with quick-pick presets (`₹5,000`, `₹10,000`, `₹15,000`, `₹25,000`), live remaining balance, progress bar, and daily safe spend.
- **Add & Delete Expenses** — record expenses with amount (`₹`), category, date, and optional note; delete entries with confirmation.
- **Flexible Filtering** — filter by **category**, **month** (`YYYY-MM`), or **custom date range** (`BETWEEN`).
- **Spending Summary & Donut Chart** — category totals, item counts, share percentages, and an offline SVG donut chart powered by SQL `SUM()`, `COUNT()`, and `GROUP BY`.

## Project Structure

```text
proj expense/
├── app.py              # Flask backend, REST API routes, commented SQL queries
├── schema.sql          # Table definitions (PK/FK) + pre-filled categories
├── sample_data.sql     # Optional demo user & expenses (not loaded by default)
├── queries.sql         # All SQL queries neatly organized with comments
├── requirements.txt    # Python dependency (Flask)
├── run_app.bat         # Double-click launcher for Windows
├── expenses.db         # Auto-created SQLite database (starts with empty users & expenses)
├── templates/
│   └── index.html      # Welcome screen + responsive dashboard UI
└── static/
    ├── style.css       # Modern slate + emerald styling
    └── app.js          # Vanilla JS calling the Flask API + SVG donut chart
```

## Database Schema (ER Relationships)

```mermaid
erDiagram
    USERS ||--o{ EXPENSES : records
    CATEGORIES ||--o{ EXPENSES : classifies

    USERS {
        int user_id PK
        text name UK
        text email "optional"
        real monthly_budget
    }

    CATEGORIES {
        int category_id PK
        text category_name UK
    }

    EXPENSES {
        int expense_id PK
        int user_id FK
        int category_id FK
        real amount
        text note
        text spent_date
    }
```

- **One user → Many expenses** (`expenses.user_id` references `users.user_id`, `ON DELETE CASCADE`)
- **One category → Many expenses** (`expenses.category_id` references `categories.category_id`, `ON DELETE RESTRICT`)
- Pre-filled categories: **Food**, **Travel**, **Bills**
- Foreign key checks are enabled on every SQLite connection with `PRAGMA foreign_keys = ON;`.

## How to Run

### Option 1: Double-Click (Easiest on Windows)
Double-click **`run_app.bat`**. It checks Python and Flask, creates `expenses.db` automatically if missing, starts the server, and opens `http://127.0.0.1:5000` in your browser.

### Option 2: Run Manually
```powershell
pip install -r requirements.txt
python app.py
```
Then open **http://127.0.0.1:5000**.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/users/start` | Finds an existing user by name or creates a new one (email optional) |
| `GET` | `/api/users/<user_id>` | Returns a user's details and saved budget |
| `GET` | `/api/budget?user_id=<id>` | Returns the user's personal monthly budget |
| `PUT` | `/api/budget` | Saves/updates the user's personal monthly budget |
| `GET` | `/api/categories` | Returns all categories (`Food`, `Travel`, `Bills`) |
| `GET` | `/api/expenses?user_id=<id>` | Lists a user's expenses (supports `category_id`, `month`, `start_date`, `end_date`) |
| `POST` | `/api/expenses` | Adds a new expense for `user_id` |
| `DELETE` | `/api/expenses/<id>?user_id=<uid>` | Deletes an expense owned by `user_id` |
| `GET` | `/api/summary?user_id=<id>` | Returns budget + category totals using `SUM()` + `GROUP BY` |
