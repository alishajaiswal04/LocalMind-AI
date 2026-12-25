
from pathlib import Path
import os
import json
import base64

import requests

from fastapi import FastAPI
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator


ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "app" / "static"

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")
MODEL = os.getenv("LOCALMIND_MODEL", "qwen3.5:4b")

MAX_IMAGE_SIZE = 8 * 1024 * 1024  # 8 MB

app = FastAPI(title="LocalMind AI", version="0.3.0")

app.mount("/static", StaticFiles(directory=STATIC), name="static")


# ------------------------------------
# REQUEST MODEL
# ------------------------------------

class ChatRequest(BaseModel):
    message: str = Field(default="", max_length=12000)
    history: list[dict] = Field(default_factory=list)
    image: str | None = Field(default=None, max_length=11200000)

    @model_validator(mode="after")
    def validate_request(self):
        if not self.message.strip() and not self.image:
            raise ValueError("Please enter a message or attach an image.")

        if self.image:
            try:
                decoded = base64.b64decode(
                    self.image,
                    validate=True
                )
            except Exception:
                raise ValueError("Invalid image data.")

            if len(decoded) > MAX_IMAGE_SIZE:
                raise ValueError("Image must be smaller than 8 MB.")

        return self


# ------------------------------------
# HOME PAGE
# ------------------------------------

@app.get("/")
def home():
    return FileResponse(STATIC / "index.html")


# ------------------------------------
# HEALTH CHECK
# ------------------------------------

@app.get("/api/health")
def health():
    try:
        response = requests.get(
            f"{OLLAMA_URL}/api/tags",
            timeout=3
        )

        response.raise_for_status()

        models = [
            model.get("name", "")
            for model in response.json().get("models", [])
        ]

        return {
            "status": "ok",
            "ollama": "connected",
            "model": MODEL,
            "model_available": MODEL in models,
            "models": models
        }

    except requests.RequestException:
        return {
            "status": "degraded",
            "ollama": "offline",
            "model": MODEL,
            "model_available": False,
            "models": []
        }


# ------------------------------------
# CHAT + IMAGE PROCESSING
# ------------------------------------

@app.post("/api/chat")
def chat(payload: ChatRequest):

    messages = [{
        "role": "system",
        "content": (
            "You are LocalMind, a helpful private offline AI assistant. "
            "Be clear, accurate, friendly, and explain technical ideas "
            "step by step when useful. Avoid unnecessary verbosity. "
            "When the user provides an image, carefully inspect its "
            "visible contents before answering. Never claim to see "
            "details that are not actually visible."
        )
    }]

    # Add previous text conversation.
    for item in payload.history[-12:]:
        role = item.get("role")
        content = item.get("content")

        if role in {"user", "assistant"} and isinstance(content, str):
            messages.append({
                "role": role,
                "content": content[:12000]
            })

    # Create the latest user message.
    user_message = {
        "role": "user",
        "content": payload.message.strip() or "Please describe this image."
    }

    # Attach image if provided.
    if payload.image:
        user_message["images"] = [payload.image]

    messages.append(user_message)

    # --------------------------------
    # STREAM RESPONSE FROM OLLAMA
    # --------------------------------

    def generate():
        try:
            with requests.post(
                f"{OLLAMA_URL}/api/chat",
                json={
                    "model": MODEL,
                    "messages": messages,
                    "stream": True,
                    "keep_alive": "30m",
                    "think": False,
                    "options": {
                        "num_ctx": 4096,
                        "num_predict": 1024,
                        "temperature": 0.7
                    }
                },
                stream=True,
                timeout=(10, 300)
            ) as response:

                response.raise_for_status()

                for line in response.iter_lines(decode_unicode=True):
                    if not line:
                        continue

                    chunk = json.loads(line)

                    content = chunk.get(
                        "message", {}
                    ).get("content", "")

                    if content:
                        yield (
                            f"data: {json.dumps({'token': content}, ensure_ascii=False)}\n\n"
                        )

                    if chunk.get("done"):
                        break

            yield "data: {\"done\": true}\n\n"

        except requests.RequestException as exc:
            error = {
                "error": f"Ollama connection failed: {str(exc)}"
            }

            yield f"data: {json.dumps(error)}\n\n"

        except Exception as exc:
            error = {
                "error": f"Generation failed: {str(exc)}"
            }

            yield f"data: {json.dumps(error)}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive"
        }
    )


# ------------------------------------
# APP CONFIGURATION
# ------------------------------------

@app.get("/api/config")
def config():
    return {
        "app_name": "LocalMind AI",
        "model": MODEL,
        "vision": True,
        "image_upload": True,
        "clipboard_paste": True,
        "voice_input": "coming in voice integration step",
        "voice_output": "coming in voice integration step",
        "offline_design": True
    }
