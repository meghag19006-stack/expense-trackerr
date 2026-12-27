-- ==========================================================
-- Personal Expense & Budget Tracker - Database Schema
-- Database: SQLite 3
-- Tables: users, categories, expenses
-- Relationships:
--   1. One user     -> Many expenses (1:N via user_id FK)
--   2. One category -> Many expenses (1:N via category_id FK)
-- Note: users and expenses start EMPTY. When someone enters
-- their name on the welcome screen, they are saved in users
-- and get their own personal budget and expenses.
-- ==========================================================

-- Always enable foreign key checks in SQLite
PRAGMA foreign_keys = ON;

-- Drop tables in child-to-parent order when resetting the DB
DROP TABLE IF EXISTS expenses;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

-- 1. Users table (email is optional; name identifies each user)
CREATE TABLE users (
    user_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email          TEXT,  -- optional
    monthly_budget REAL NOT NULL DEFAULT 0 CHECK (monthly_budget >= 0)
);

-- 2. Categories table (pre-filled with Food, Travel, Bills)
CREATE TABLE categories (
    category_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    category_name TEXT NOT NULL UNIQUE
);

-- 3. Expenses table (links each expense to a user and a category)
CREATE TABLE expenses (
    expense_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    amount      REAL NOT NULL CHECK (amount > 0),
    note        TEXT DEFAULT '',
    spent_date  TEXT NOT NULL,  -- ISO format: YYYY-MM-DD
    FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories (category_id) ON DELETE RESTRICT
);

-- Helpful indexes for faster filtering by user, date, and category
CREATE INDEX idx_expenses_user_date ON expenses (user_id, spent_date);
CREATE INDEX idx_expenses_category ON expenses (category_id);

-- ==========================================================
-- Required Initial Data (NO pre-filled users or expenses)
-- ==========================================================

-- Pre-filled required categories
INSERT INTO categories (category_name) VALUES
    ('Food'),
    ('Travel'),
    ('Bills');

-- ==========================================================
-- Optional: Sample Data
-- To populate sample rows for a DBMS demo, run sample_data.sql.
-- ==========================================================
