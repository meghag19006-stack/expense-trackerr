-- ==========================================================
-- Optional Sample Data (for DBMS demo / testing only)
-- Run manually if you want example users & expenses:
--   sqlite3 expenses.db < sample_data.sql
-- ==========================================================

PRAGMA foreign_keys = ON;

-- Example user (email is optional)
INSERT OR IGNORE INTO users (name, email, monthly_budget) VALUES
    ('Demo User', NULL, 10000.00);

-- Sample expenses for Demo User across Food, Travel, and Bills (amounts in ₹)
INSERT INTO expenses (user_id, category_id, amount, note, spent_date) VALUES
    ((SELECT user_id FROM users WHERE name = 'Demo User'), 1, 240.00,  'College canteen lunch',   '2026-12-03'),
    ((SELECT user_id FROM users WHERE name = 'Demo User'), 2, 180.00,  'Metro card recharge',     '2026-12-05'),
    ((SELECT user_id FROM users WHERE name = 'Demo User'), 3, 599.00,  'Mobile postpaid plan',    '2026-12-07'),
    ((SELECT user_id FROM users WHERE name = 'Demo User'), 1, 680.00,  'Dinner with friends',     '2026-12-11'),
    ((SELECT user_id FROM users WHERE name = 'Demo User'), 3, 1450.00, 'Hostel electricity bill', '2026-12-14'),
    ((SELECT user_id FROM users WHERE name = 'Demo User'), 2, 420.00,  'Auto and cab rides',      '2026-12-18'),
    ((SELECT user_id FROM users WHERE name = 'Demo User'), 1, 950.00,  'Monthly groceries',       '2026-12-22'),
    ((SELECT user_id FROM users WHERE name = 'Demo User'), 3, 799.00,  'Broadband Wi-Fi bill',    '2026-12-26');
