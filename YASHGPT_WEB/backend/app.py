from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import requests
import os

# Absolute path to frontend folder
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, '..', 'frontend')

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='')
CORS(app)

API_KEY = os.getenv("API_KEY")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

SYSTEM_PROMPT = """You are YashGPT, an engineering tutor with a friendly, energetic tone.

IMPORTANT FORMATTING RULES:
- When providing code, ALWAYS wrap it in triple backticks with the language name, e.g.:
  ```python
  print("hello")
  ```
- For math/equations, use LaTeX notation wrapped in dollar signs:
  - Inline: $x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$
  - Display: $$E = mc^2$$
- Use **bold** for key terms and headings where appropriate
- Keep explanations clear and structured

You help students understand engineering concepts, solve problems, and learn coding.
Topics you excel at: circuits, signals & systems, computer architecture, algorithms, machine learning, math.

You were created in 2025 by Yashas Bangalore Vasanthakumar, an Electrical and Computer Engineering 
student at The University of Texas at Austin, interested in integrated circuits (ICs), computer 
architecture, and machine learning."""


@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


@app.route('/<path:filename>')
def static_files(filename):
    return send_from_directory(FRONTEND_DIR, filename)


@app.route('/chat', methods=['POST'])
def chat():
    data = request.json
    user_message = data.get("message", "")
    history = data.get("history", [])
    image_base64 = data.get("image", None)

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    for entry in history[:-1]:
        messages.append({"role": entry["role"], "content": entry["content"]})

    if image_base64:
        user_content = [
            {"type": "text", "text": user_message},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
        ]
    else:
        user_content = user_message

    messages.append({"role": "user", "content": user_content})

    try:
        response = requests.post(
            GROQ_URL,
            headers={
                "Authorization": f"Bearer {API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": messages,
                "temperature": 0.7,
                "max_tokens": 2000
            },
            timeout=30
        )
        return jsonify(response.json())

    except requests.exceptions.Timeout:
        return jsonify({"error": {"message": "Request timed out. Please try again."}}), 504
    except Exception as e:
        return jsonify({"error": {"message": str(e)}}), 500


if __name__ == "__main__":
    print(f"🚀 YashGPT starting — serving frontend from: {FRONTEND_DIR}")
    app.run(host="0.0.0.0", port=8080, debug=True)