
const $ = (id) => document.getElementById(id);

const input = $('messageInput');
const messagesEl = $('messages');
const welcome = $('welcome');

const imageInput = $('imageInput');
const imageButton = $('imageButton');
const imagePreview = $('imagePreview');
const imagePreviewImg = $('imagePreviewImg');
const removeImageButton = $('removeImageButton');

let history = [];
let busy = false;

let selectedImageBase64 = null;
let selectedImageDataURL = null;

const MAX_IMAGE_SIZE = 8 * 1024 * 1024; // 8 MB


// ------------------------------------
// DISPLAY MESSAGES
// ------------------------------------

function addMessage(role, text, extra = '') {
    welcome.style.display = 'none';

    const node = document.createElement('div');
    node.className = `message ${role} ${extra}`;

    if (role === 'assistant') {
        const label = document.createElement('span');
        label.className = 'speaker';
        label.textContent = 'LOCALMIND';
        node.appendChild(label);
    }

    const body = document.createElement('div');
    body.textContent = text;

    node.appendChild(body);
    messagesEl.appendChild(node);

    node.scrollIntoView({
        behavior: 'smooth',
        block: 'end'
    });

    return node;
}


// ------------------------------------
// IMAGE HANDLING
// ------------------------------------

function clearSelectedImage() {
    selectedImageBase64 = null;
    selectedImageDataURL = null;

    imageInput.value = '';
    imagePreviewImg.src = '';
    imagePreview.hidden = true;
}


function loadImage(file) {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        addMessage('assistant', 'Please select a valid image file.', 'error');
        return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
        addMessage(
            'assistant',
            'Image is too large. Please choose an image smaller than 8 MB.',
            'error'
        );
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {
        const dataURL = reader.result;

        selectedImageDataURL = dataURL;
        selectedImageBase64 = dataURL.split(',')[1];

        imagePreviewImg.src = dataURL;
        imagePreview.hidden = false;
    };

    reader.onerror = () => {
        addMessage('assistant', 'Could not read this image.', 'error');
    };

    reader.readAsDataURL(file);
}


// Open file picker
imageButton.addEventListener('click', () => {
    imageInput.click();
});


// Handle selected file
imageInput.addEventListener('change', () => {
    const file = imageInput.files[0];

    if (file) {
        loadImage(file);
    }
});


// Remove selected image
removeImageButton.addEventListener('click', () => {
    clearSelectedImage();
});


// Paste image using Ctrl + V
input.addEventListener('paste', (event) => {
    const items = event.clipboardData?.items;

    if (!items) return;

    for (const item of items) {
        if (item.type.startsWith('image/')) {
            event.preventDefault();

            const file = item.getAsFile();

            if (file) {
                loadImage(file);
            }

            return;
        }
    }
});


// ------------------------------------
// SEND MESSAGE
// ------------------------------------

async function sendMessage(text) {
    text = text.trim();

    const imageToSend = selectedImageBase64;

    if ((!text && !imageToSend) || busy) return;

    if (!text && imageToSend) {
        text = 'Please describe this image.';
    }

    busy = true;
    $('sendButton').disabled = true;
    imageButton.disabled = true;

    input.value = '';
    input.style.height = 'auto';

    const userDisplay = imageToSend
        ? `📷 Image attached\n${text}`
        : text;

    addMessage('user', userDisplay);

    const pending = addMessage('assistant', 'Thinking locally...');
    const body = pending.lastChild;

    let answer = '';

    try {
        const res = await fetch('/api/chat', {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                message: text,
                history: history,
                image: imageToSend
            })
        });

        if (!res.ok) {
            let detail = 'Something went wrong.';

            try {
                const data = await res.json();
                detail = data.detail || detail;
            } catch {}

            throw new Error(detail);
        }

        if (!res.body) {
            throw new Error('Streaming is not supported by this browser.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();

        let buffer = '';
        let finished = false;

        while (!finished) {
            const { value, done } = await reader.read();

            buffer += decoder.decode(value || new Uint8Array(), {
                stream: !done
            });

            buffer = buffer.replace(/\r\n/g, '\n');

            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                if (!line.startsWith('data:')) continue;

                const jsonText = line.slice(5).trim();

                if (!jsonText) continue;

                let data;

                try {
                    data = JSON.parse(jsonText);
                } catch (error) {
                    throw new Error(
                        'Invalid streaming data: ' + jsonText
                    );
                }

                if (data.error) {
                    throw new Error(data.error);
                }

                if (data.token) {
                    answer += data.token;
                    body.textContent = answer;

                    pending.scrollIntoView({
                        behavior: 'smooth',
                        block: 'end'
                    });
                }

                if (data.done) {
                    finished = true;
                    break;
                }
            }

            if (done) break;
        }

        if (!answer.trim()) {
            throw new Error('The model returned an empty response.');
        }

        // Store text only, not the large image data.
        history.push(
            { role: 'user', content: text },
            { role: 'assistant', content: answer }
        );

        history = history.slice(-24);

        // Clear image after successful response.
        if (selectedImageBase64 === imageToSend) {
            clearSelectedImage();
        }

    } catch (err) {
        pending.classList.add('error');

        body.textContent = answer
            ? `${answer}\n\nError: ${err.message}`
            : err.message;

    } finally {
        busy = false;

        $('sendButton').disabled = false;
        imageButton.disabled = false;

        input.focus();
    }
}


// ------------------------------------
// CHAT FORM
// ------------------------------------

$('chatForm').addEventListener('submit', event => {
    event.preventDefault();
    sendMessage(input.value);
});


// Enter to send, Shift + Enter for newline
input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        $('chatForm').requestSubmit();
    }
});


// Auto-resize textarea
input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 150) + 'px';
});


// ------------------------------------
// SUGGESTIONS
// ------------------------------------

document.querySelectorAll('.suggestion').forEach(button => {
    button.addEventListener('click', () => {
        sendMessage(button.dataset.prompt);
    });
});


// ------------------------------------
// NEW CHAT
// ------------------------------------

$('newChat').addEventListener('click', () => {
    history = [];

    messagesEl.innerHTML = '';
    welcome.style.display = 'block';

    clearSelectedImage();

    input.focus();
});


// ------------------------------------
// VOICE BUTTON (FUTURE INTEGRATION)
// ------------------------------------

$('micButton').addEventListener('click', () => {
    addMessage(
        'assistant',
        'Voice input is coming in the next integration step.'
    );
});


// ------------------------------------
// CHECK LOCAL AI CONNECTION
// ------------------------------------

async function checkHealth() {
    try {
        const response = await fetch('/api/health');
        const data = await response.json();

        $('connectionDot').classList.toggle(
            'ok',
            data.ollama === 'connected' && data.model_available
        );

        $('connectionText').textContent =
            data.ollama === 'connected'
                ? (data.model_available
                    ? 'Local AI ready'
                    : 'Model not downloaded')
                : 'Ollama not running';

        $('modelText').textContent = data.model;

    } catch {
        $('connectionText').textContent = 'Backend unavailable';
    }
}

checkHealth();
