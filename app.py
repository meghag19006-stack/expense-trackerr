"""
Personal Expense & Budget Tracker - Flask Backend
--------------------------------------------------
Simple, readable Python Flask + SQLite backend designed for a
college DBMS mini project.

Tables (defined in schema.sql):
  - users (user_id, name, email [optional], monthly_budget)
  - categories (category_id, category_name)
  - expenses (expense_id, user_id, category_id, amount, note, spent_date)

Each user enters their name on the welcome screen (no password/login)
and gets their own isolated personal budget and expenses.
"""

from datetime import datetime
import os
import sqlite3
from flask import Flask, jsonify, render_template, request

# Paths relative to this file so the app runs cleanly from any directory
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "expenses.db")
SCHEMA_PATH = os.path.join(BASE_DIR, "schema.sql")

app = Flask(__name__)


def get_db_connection():
    """Open a SQLite connection with dictionary-style rows and foreign keys ON."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    # SQLite disables foreign key checks by default, so turn them on per connection
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db():
    """Create the database from schema.sql if missing."""
    if os.path.exists(DB_PATH):
        return
    conn = get_db_connection()
    with open(SCHEMA_PATH, "r", encoding="utf-8") as schema_file:
        conn.executescript(schema_file.read())
    conn.commit()
    conn.close()


def parse_user_id(raw_value):
    """Validate and return a positive integer user_id, or None if invalid."""
    try:
        user_id = int(str(raw_value).strip())
        return user_id if user_id > 0 else None
    except (TypeError, ValueError):
        return None


def get_existing_user(conn, user_id):
    """Fetch a user row by primary key, or None if not found."""
    return conn.execute(
        "SELECT user_id, name, email, monthly_budget FROM users WHERE user_id = ?",
        (user_id,),
    ).fetchone()


def is_valid_date(date_text):
    """Return True if date_text matches YYYY-MM-DD."""
    try:
        datetime.strptime(date_text, "%Y-%m-%d")
        return True
    except (TypeError, ValueError):
        return False


def is_valid_month(month_text):
    """Return True if month_text matches YYYY-MM."""
    try:
        datetime.strptime(month_text, "%Y-%m")
        return True
    except (TypeError, ValueError):
        return False


def build_expense_filters(args):
    """
    Build reusable SQL filter conditions and bound parameters from query args.
    Using parameterized '?' placeholders prevents SQL injection.
    """
    clauses = []
    params = []

    category_id = args.get("category_id", "").strip()
    month = args.get("month", "").strip()
    start_date = args.get("start_date", "").strip()
    end_date = args.get("end_date", "").strip()

    # Filter by category ID
    if category_id:
        try:
            clauses.append("e.category_id = ?")
            params.append(int(category_id))
        except ValueError:
            return None, None, "Invalid category filter."

    # Filter by month (YYYY-MM) using SQLite's strftime()
    if month:
        if not is_valid_month(month):
            return None, None, "Month must be in YYYY-MM format."
        clauses.append("strftime('%Y-%m', e.spent_date) = ?")
        params.append(month)

    # Filter by start date and/or end date (YYYY-MM-DD)
    if start_date and not is_valid_date(start_date):
        return None, None, "Start date must be in YYYY-MM-DD format."
    if end_date and not is_valid_date(end_date):
        return None, None, "End date must be in YYYY-MM-DD format."
    if start_date and end_date and start_date > end_date:
        return None, None, "Start date cannot be after end date."

    if start_date and end_date:
        clauses.append("e.spent_date BETWEEN ? AND ?")
        params.extend([start_date, end_date])
    elif start_date:
        clauses.append("e.spent_date >= ?")
        params.append(start_date)
    elif end_date:
        clauses.append("e.spent_date <= ?")
        params.append(end_date)

    return clauses, params, None


# ----------------------------------------------------------
# Page Route
# ----------------------------------------------------------

@app.route("/")
def index():
    """Serve the single-page welcome screen + dashboard."""
    return render_template("index.html")


# ----------------------------------------------------------
# User & Personal Budget Routes
# ----------------------------------------------------------

@app.route("/api/users/start", methods=["POST"])
def start_user():
    """
    Find an existing user by name (case-insensitive) or create a new user
    with optional email left NULL and monthly_budget starting at 0.
    """
    data = request.get_json(silent=True) or {}
    name = " ".join(str(data.get("name", "")).split())  # trim & collapse spaces
    email_raw = str(data.get("email", "")).strip() if data.get("email") is not None else ""
    email = email_raw or None

    if not name:
        return jsonify({"error": "Please enter your name."}), 400
    if len(name) > 80:
        return jsonify({"error": "Name must be 80 characters or fewer."}), 400

    conn = get_db_connection()
    # SQL: check if this name already exists (case-insensitive)
    existing = conn.execute(
        "SELECT user_id, name, email, monthly_budget FROM users WHERE name = ? COLLATE NOCASE",
        (name,),
    ).fetchone()

    if existing is not None:
        conn.close()
        return jsonify({"user": dict(existing), "is_new": False})

    # SQL: insert new user with optional email and default budget 0
    cursor = conn.execute(
        "INSERT INTO users (name, email, monthly_budget) VALUES (?, ?, 0)",
        (name, email),
    )
    conn.commit()
    new_user = get_existing_user(conn, cursor.lastrowid)
    conn.close()

    return jsonify({"user": dict(new_user), "is_new": True}), 201


@app.route("/api/users/<int:user_id>", methods=["GET"])
def get_user(user_id):
    """Return a specific user's details including saved monthly budget."""
    conn = get_db_connection()
    user = get_existing_user(conn, user_id)
    conn.close()

    if user is None:
        return jsonify({"error": "User not found."}), 404
    return jsonify(dict(user))


@app.route("/api/budget", methods=["GET"])
def get_budget():
    """Return the selected user's saved personal monthly budget from SQLite."""
    user_id = parse_user_id(request.args.get("user_id"))
    if user_id is None:
        return jsonify({"error": "Missing or invalid user_id."}), 400

    conn = get_db_connection()
    user = get_existing_user(conn, user_id)
    conn.close()

    if user is None:
        return jsonify({"error": "User not found."}), 404
    return jsonify({"monthly_budget": round(float(user["monthly_budget"]), 2)})


@app.route("/api/budget", methods=["PUT"])
def update_budget():
    """Save or update the selected user's personal monthly budget in SQLite."""
    data = request.get_json(silent=True) or {}
    user_id = parse_user_id(data.get("user_id"))
    if user_id is None:
        return jsonify({"error": "Missing or invalid user_id."}), 400

    try:
        monthly_budget = round(float(data.get("monthly_budget")), 2)
    except (TypeError, ValueError):
        return jsonify({"error": "Please enter a valid budget amount."}), 400

    if monthly_budget <= 0:
        return jsonify({"error": "Budget must be greater than ₹0."}), 400

    if monthly_budget > 100000000:
        return jsonify({"error": "Please enter a realistic budget amount."}), 400

    conn = get_db_connection()
    if get_existing_user(conn, user_id) is None:
        conn.close()
        return jsonify({"error": "User not found."}), 404

    # SQL: update personal monthly budget for this user only
    conn.execute(
        "UPDATE users SET monthly_budget = ? WHERE user_id = ?",
        (monthly_budget, user_id),
    )
    conn.commit()
    conn.close()

    return jsonify({"user_id": user_id, "monthly_budget": monthly_budget})


# ----------------------------------------------------------
# Category & Expense Routes
# ----------------------------------------------------------

@app.route("/api/categories", methods=["GET"])
def get_categories():
    """Return all categories for the add-expense form and filter dropdown."""
    conn = get_db_connection()
    # SQL: list categories alphabetically
    rows = conn.execute(
        "SELECT category_id, category_name FROM categories ORDER BY category_name ASC"
    ).fetchall()
    conn.close()

    return jsonify([dict(row) for row in rows])


@app.route("/api/expenses", methods=["GET"])
def list_expenses():
    """Return expenses belonging to user_id matching optional filters."""
    user_id = parse_user_id(request.args.get("user_id"))
    if user_id is None:
        return jsonify({"error": "Missing or invalid user_id."}), 400

    clauses, filter_params, error = build_expense_filters(request.args)
    if error:
        return jsonify({"error": error}), 400

    conn = get_db_connection()
    if get_existing_user(conn, user_id) is None:
        conn.close()
        return jsonify({"error": "User not found."}), 404

    # Base SQL: join expenses with categories so each row includes category_name
    query = """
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
        WHERE e.user_id = ?
    """
    params = [user_id]

    if clauses:
        query += " AND " + " AND ".join(clauses)
        params.extend(filter_params)

    query += " ORDER BY e.spent_date DESC, e.expense_id DESC"

    rows = conn.execute(query, params).fetchall()
    conn.close()

    return jsonify([dict(row) for row in rows])


@app.route("/api/expenses", methods=["POST"])
def add_expense():
    """Validate input and insert a new expense row scoped to user_id."""
    data = request.get_json(silent=True) or {}

    user_id = parse_user_id(data.get("user_id"))
    if user_id is None:
        return jsonify({"error": "Missing or invalid user_id."}), 400

    try:
        category_id = int(data.get("category_id"))
    except (TypeError, ValueError):
        return jsonify({"error": "Please select a valid category."}), 400

    try:
        amount = round(float(data.get("amount")), 2)
    except (TypeError, ValueError):
        return jsonify({"error": "Please enter a valid numeric amount."}), 400

    note = str(data.get("note", "")).strip()
    spent_date = str(data.get("spent_date", "")).strip()

    if amount <= 0:
        return jsonify({"error": "Amount must be greater than ₹0."}), 400

    if not is_valid_date(spent_date):
        return jsonify({"error": "Please choose a valid date (YYYY-MM-DD)."}), 400

    if len(note) > 200:
        return jsonify({"error": "Note must be 200 characters or fewer."}), 400

    conn = get_db_connection()
    if get_existing_user(conn, user_id) is None:
        conn.close()
        return jsonify({"error": "User not found."}), 404

    try:
        # SQL: insert new expense linked to this user and selected category (FKs checked)
        cursor = conn.execute(
            """
            INSERT INTO expenses (user_id, category_id, amount, note, spent_date)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user_id, category_id, amount, note, spent_date),
        )
        conn.commit()
        new_id = cursor.lastrowid

        # SQL: return the newly created record joined with its category name
        created = conn.execute(
            """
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
            WHERE e.expense_id = ?
            """,
            (new_id,),
        ).fetchone()
    except sqlite3.IntegrityError:
        conn.close()
        return jsonify({"error": "Selected category does not exist."}), 400

    conn.close()
    return jsonify(dict(created)), 201


@app.route("/api/expenses/<int:expense_id>", methods=["DELETE"])
def delete_expense(expense_id):
    """Delete an expense by its primary key (only if it belongs to user_id)."""
    user_id = parse_user_id(request.args.get("user_id"))
    if user_id is None:
        return jsonify({"error": "Missing or invalid user_id."}), 400

    conn = get_db_connection()
    # SQL: delete only the row matching expense_id and this user_id
    cursor = conn.execute(
        "DELETE FROM expenses WHERE expense_id = ? AND user_id = ?",
        (expense_id, user_id),
    )
    conn.commit()
    deleted_rows = cursor.rowcount
    conn.close()

    if deleted_rows == 0:
        return jsonify({"error": "Expense not found."}), 404
    return jsonify({"deleted": True, "expense_id": expense_id})


@app.route("/api/summary", methods=["GET"])
def get_summary():
    """
    Calculate total spending per category for one user using SQL SUM() and GROUP BY.
    Optional query filters (category_id, month, start_date, end_date) are placed
    inside the LEFT JOIN ON clause so categories with ₹0 still appear.
    """
    user_id = parse_user_id(request.args.get("user_id"))
    if user_id is None:
        return jsonify({"error": "Missing or invalid user_id."}), 400

    clauses, filter_params, error = build_expense_filters(request.args)
    if error:
        return jsonify({"error": error}), 400

    conn = get_db_connection()
    user = get_existing_user(conn, user_id)
    if user is None:
        conn.close()
        return jsonify({"error": "User not found."}), 404

    join_conditions = ["c.category_id = e.category_id", "e.user_id = ?"]
    params = [user_id]

    if clauses:
        join_conditions.extend(clauses)
        params.extend(filter_params)

    # SQL: category-wise totals for this user using SUM() and GROUP BY
    summary_query = f"""
        SELECT
            c.category_id,
            c.category_name,
            COALESCE(SUM(e.amount), 0) AS total_amount,
            COUNT(e.expense_id) AS expense_count
        FROM categories c
        LEFT JOIN expenses e
            ON {' AND '.join(join_conditions)}
        GROUP BY c.category_id, c.category_name
        ORDER BY total_amount DESC, c.category_name ASC
    """

    category_rows = conn.execute(summary_query, params).fetchall()
    conn.close()

    categories = [dict(row) for row in category_rows]
    grand_total = round(sum(item["total_amount"] for item in categories), 2)
    total_count = sum(item["expense_count"] for item in categories)
    monthly_budget = round(float(user["monthly_budget"]), 2)

    # Find highest spending category (if any spending exists)
    top_category = None
    if grand_total > 0 and categories:
        top_category = {
            "category_name": categories[0]["category_name"],
            "total_amount": round(categories[0]["total_amount"], 2),
        }

    return jsonify(
        {
            "user_id": user_id,
            "monthly_budget": monthly_budget,
            "grand_total": grand_total,
            "remaining_budget": round(monthly_budget - grand_total, 2) if monthly_budget > 0 else None,
            "total_count": total_count,
            "top_category": top_category,
            "by_category": categories,
        }
    )


if __name__ == "__main__":
    init_db()
    print("Personal Expense & Budget Tracker running at http://127.0.0.1:5000")
    app.run(host="127.0.0.1", port=5000, debug=False)
