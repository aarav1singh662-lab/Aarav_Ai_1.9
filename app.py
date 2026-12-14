import os
import requests
from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "change-this-secret-key")

ENTRY_PASSWORD = os.environ.get("ENTRY_PASSWORD", "")
OWNER_PASSWORD = os.environ.get("OWNER_PASSWORD", "")
AI_API_KEY = os.environ.get("AI_API_KEY", "")
AI_API_URL = os.environ.get("AI_API_URL", "https://api.x.ai/v1/chat/completions")
AI_MODEL = os.environ.get("AI_MODEL", "grok-3")

# Temporary in-memory accounts; they reset whenever the server restarts.
# Add a persistent database before using this for real accounts.
accounts = {}


def logged_in():
    username = session.get("username")
    return bool(username and username in accounts)


def is_owner():
    return bool(session.get("is_owner"))


@app.route("/")
def home():
    if not session.get("entry_access") or not logged_in():
        return render_template("entry.html")
    return render_template("index.html")


@app.route("/enter", methods=["POST"])
def enter():
    password = request.form.get("password", "")
    if not ENTRY_PASSWORD or password == ENTRY_PASSWORD:
        session["entry_access"] = True
        return redirect(url_for("home"))
    return "Incorrect entry password.", 401


@app.route("/signup", methods=["POST"])
def signup():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))

    if not username or len(username) > 40 or len(password) < 6:
        return jsonify({"error": "Enter a username (up to 40 characters) and a password of at least 6 characters."}), 400
    if username in accounts:
        return jsonify({"error": "That username already exists."}), 409

    accounts[username] = {
        "password": generate_password_hash(password),
        "history": []
    }
    session["username"] = username
    session["entry_access"] = True
    return jsonify({"success": True})


@app.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))
    account = accounts.get(username)

    if not account or not check_password_hash(account["password"], password):
        return jsonify({"error": "Incorrect username or password."}), 401

    session["username"] = username
    session["entry_access"] = True
    return jsonify({"success": True})


@app.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"success": True})


@app.route("/chat", methods=["POST"])
def chat():
    if not logged_in():
        return jsonify({"error": "Please log in first."}), 401
    if not AI_API_KEY:
        return jsonify({"error": "AI_API_KEY is not configured in Render Environment."}), 503

    data = request.get_json(silent=True) or {}
    message = str(data.get("message", "")).strip()
    if not message:
        return jsonify({"error": "Message cannot be empty."}), 400
    if len(message) > 10000:
        return jsonify({"error": "Message is too long."}), 400

    username = session["username"]
    history = accounts[username]["history"]
    messages = [{
        "role": "system",
        "content": "You are Aarav AI, a friendly, helpful assistant. Give clear, age-appropriate explanations."
    }]
    messages.extend(history[-10:])
    messages.append({"role": "user", "content": message})

    try:
        response = requests.post(
            AI_API_URL,
            headers={
                "Authorization": f"Bearer {AI_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": AI_MODEL,
                "messages": messages,
                "temperature": 0.7
            },
            timeout=60
        )
        response.raise_for_status()
        payload = response.json()
        answer = payload["choices"][0]["message"]["content"]

        history.extend([
            {"role": "user", "content": message},
            {"role": "assistant", "content": answer}
        ])
        accounts[username]["history"] = history[-10:]
        return jsonify({"reply": answer})

    except requests.RequestException:
        return jsonify({"error": "Could not connect to the AI service. Check the API settings and try again."}), 502
    except (KeyError, IndexError, TypeError, ValueError):
        return jsonify({"error": "The AI service returned an unexpected response."}), 502


@app.route("/owner/login", methods=["POST"])
def owner_login():
    data = request.get_json(silent=True) or {}
    password = str(data.get("password", ""))

    if not OWNER_PASSWORD or password != OWNER_PASSWORD:
        return jsonify({"error": "Incorrect owner password or OWNER_PASSWORD is not configured."}), 401

    session["is_owner"] = True
    return jsonify({"success": True})


@app.route("/owner/status")
def owner_status():
    return jsonify({"is_owner": is_owner()})


@app.route("/owner/logout", methods=["POST"])
def owner_logout():
    session.pop("is_owner", None)
    return jsonify({"success": True})


@app.route("/health")
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
