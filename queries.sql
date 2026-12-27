-- ==========================================================
-- Personal Expense & Budget Tracker - All SQL Queries
-- Quick reference sheet for DBMS review / viva explanation
-- ==========================================================

-- 1. Enable Foreign Key Enforcement (required on each SQLite connection)
PRAGMA foreign_keys = ON;

-- 2. Find an existing user by name (case-insensitive)
SELECT user_id, name, email, monthly_budget
FROM users
WHERE name = 'Ananya' COLLATE NOCASE;

-- 3. Create a new user when they enter their name on the welcome screen (email is optional)
INSERT INTO users (name, email, monthly_budget)
VALUES ('Ananya', NULL, 0);

-- 4. Fetch a user and their personal monthly budget by primary key
SELECT user_id, name, email, monthly_budget
FROM users
WHERE user_id = 1;

-- 5. Set or update a user's personal monthly budget
UPDATE users
SET monthly_budget = 10000.00
WHERE user_id = 1;

-- 6. Read all categories (for dropdowns & filter controls)
SELECT category_id, category_name
FROM categories
ORDER BY category_name ASC;

-- 7. Insert a new expense for a specific user
INSERT INTO expenses (user_id, category_id, amount, note, spent_date)
VALUES (1, 1, 250.00, 'Lunch with classmates', '2026-12-27');

-- 8. Delete an expense by its primary key (scoped to that user only)
DELETE FROM expenses
WHERE expense_id = 1 AND user_id = 1;

-- 9. List a user's expenses joined with their category name (newest first)
SELECT
    e.expense_id,
    e.user_id,
    e.category_id,
    c.category_name,
    e.amount,
    e.note,
    e.spent_date
FROM expenses e
INNER JOIN categories c ON e.category_id = c.category_id
WHERE e.user_id = 1
ORDER BY e.spent_date DESC, e.expense_id DESC;

-- 10. Filter a user's expenses by category (e.g., Food = 1)
SELECT
    e.expense_id,
    c.category_name,
    e.amount,
    e.note,
    e.spent_date
FROM expenses e
INNER JOIN categories c ON e.category_id = c.category_id
WHERE e.user_id = 1
  AND e.category_id = 1
ORDER BY e.spent_date DESC, e.expense_id DESC;

-- 11. Filter a user's expenses by month using strftime('%Y-%m', ...)
SELECT
    e.expense_id,
    c.category_name,
    e.amount,
    e.note,
    e.spent_date
FROM expenses e
INNER JOIN categories c ON e.category_id = c.category_id
WHERE e.user_id = 1
  AND strftime('%Y-%m', e.spent_date) = '2026-12'
ORDER BY e.spent_date DESC, e.expense_id DESC;

-- 12. Filter a user's expenses by custom date range using BETWEEN
SELECT
    e.expense_id,
    c.category_name,
    e.amount,
    e.note,
    e.spent_date
FROM expenses e
INNER JOIN categories c ON e.category_id = c.category_id
WHERE e.user_id = 1
  AND e.spent_date BETWEEN '2026-12-01' AND '2026-12-15'
ORDER BY e.spent_date DESC, e.expense_id DESC;

-- 13. Spending summary per category for one user using SUM() and GROUP BY
--     LEFT JOIN + COALESCE ensures categories with zero matching rows still show 0.
SELECT
    c.category_id,
    c.category_name,
    COALESCE(SUM(e.amount), 0) AS total_amount,
    COUNT(e.expense_id) AS expense_count
FROM categories c
LEFT JOIN expenses e
    ON c.category_id = e.category_id
    AND e.user_id = 1
GROUP BY c.category_id, c.category_name
ORDER BY total_amount DESC, c.category_name ASC;

-- 14. Overall total spending and transaction count for one user
SELECT
    COALESCE(SUM(amount), 0) AS grand_total,
    COUNT(expense_id) AS total_count
FROM expenses
WHERE user_id = 1;
