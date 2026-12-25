# LocalMind AI — starter build

A local-first chat app for Windows. The browser UI talks to a Python FastAPI backend, which calls the local Ollama API at `127.0.0.1:11434`. No cloud API is used by the chat backend.

## Prerequisites
- Windows 10/11
- Python 3.10+
- Ollama for Windows

## First run (while online for initial downloads)
1. Install/update Ollama and Python if needed.
2. In PowerShell, run `ollama pull qwen3.5:4b`.
3. In File Explorer, open this project folder and double-click `run_localmind.bat`.
4. Open `http://127.0.0.1:8000` if the browser does not open automatically.

## Offline run
After dependencies and the model are downloaded, disconnect Wi-Fi and run `run_localmind.bat`. The app only calls the local Ollama server. Do not delete the `.venv` folder or Ollama model files.

## Current build status
- [x] Local chat UI
- [x] FastAPI backend
- [x] Local Ollama API integration
- [x] Local health/model status
- [ ] Offline speech-to-text
- [ ] Offline text-to-speech
- [ ] Continuous conversation / voice activity detection
- [ ] Local conversation persistence and settings
- [ ] Packaged Windows deployment

Voice features are intentionally not faked with browser speech APIs; those may depend on online browser services. They will be integrated with local speech engines in the next build steps.
