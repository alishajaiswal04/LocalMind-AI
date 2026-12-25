# LocalMind AI

A fully offline, local-first AI chatbot for Windows, powered by Ollama, FastAPI, and Qwen.

The browser-based interface communicates with a Python FastAPI backend, which connects to the locally running Ollama API. No cloud API is used for chat generation.

## Features

- Local AI chat using Ollama
- FastAPI backend
- Streaming AI responses
- Image upload from your computer
- Clipboard image pasting
- Local model health monitoring
- Offline-first architecture

## Prerequisites

- Windows 10/11
- Python 3.10+
- Ollama for Windows

## First Run

1. Install Python and Ollama.
2. Download the model:

   ```powershell
   ollama pull qwen3.5:4b
   ```

3. Open the project folder.
4. Run `run_localmind.bat`.
5. Open `http://127.0.0.1:8000` in your browser.

## Offline Usage

After installing dependencies and downloading the model, LocalMind AI can run without an internet connection.

The application communicates with the local Ollama server.

Do not delete the `.venv` folder or downloaded Ollama model files.

## Project Structure

```text
LocalMind-AI/
├── app/
│   ├── main.py
│   └── static/
│       ├── index.html
│       ├── app.js
│       └── style.css
├── data/
├── voice/
├── requirements.txt
├── run_localmind.bat
└── README.md
```

## Development Roadmap

- [x] Local chat interface
- [x] FastAPI backend
- [x] Ollama integration
- [x] Streaming responses
- [x] Image upload
- [x] Clipboard image pasting
- [ ] Persistent conversation history
- [ ] Conversation management
- [ ] Offline speech-to-text
- [ ] Offline text-to-speech
- [ ] Local document understanding
- [ ] Windows desktop application

## Privacy

LocalMind AI is designed around local processing. Chat generation uses a locally running language model rather than a cloud AI API.

## License

License not yet specified.