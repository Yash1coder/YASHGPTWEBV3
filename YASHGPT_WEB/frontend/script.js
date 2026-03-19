// ===== STATE =====
let conversationHistory = [];
let currentImageBase64 = null;
let currentImageName = null;
let isDarkMode = true;

// ===== DOM =====
const chatArea = document.getElementById('chatArea');
const messages = document.getElementById('messages');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const typingIndicator = document.getElementById('typingIndicator');
const welcome = document.getElementById('welcome');
const imagePreviewBar = document.getElementById('imagePreviewBar');
const imagePreviewThumb = document.getElementById('imagePreviewThumb');
const imagePreviewName = document.getElementById('imagePreviewName');

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  messageInput.addEventListener('keydown', handleKeydown);
  messageInput.addEventListener('input', autoResize);
  document.getElementById('darkModeBtn').addEventListener('click', toggleTheme);
  document.getElementById('newChatBtn').addEventListener('click', newChat);
  document.getElementById('clearBtn').addEventListener('click', clearChat);
  document.addEventListener('paste', handlePaste);
});

// ===== AUTO RESIZE TEXTAREA =====
function autoResize() {
  messageInput.style.height = 'auto';
  messageInput.style.height = Math.min(messageInput.scrollHeight, 150) + 'px';
}

// ===== KEYBOARD =====
function handleKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

// ===== THEME =====
function toggleTheme() {
  isDarkMode = !isDarkMode;
  document.body.classList.toggle('light', !isDarkMode);
  document.getElementById('themeIcon').textContent = isDarkMode ? '🌙' : '☀️';
  document.getElementById('themeLabel').textContent = isDarkMode ? 'Dark Mode' : 'Light Mode';
}

// ===== NEW CHAT =====
function newChat() {
  conversationHistory = [];
  messages.innerHTML = '';
  welcome.classList.remove('hidden');
  currentImageBase64 = null;
  imagePreviewBar.classList.add('hidden');
  messageInput.value = '';
  messageInput.style.height = 'auto';
}

// ===== CLEAR =====
function clearChat() {
  newChat();
}

// ===== STARTER PROMPTS =====
function useStarter(btn) {
  messageInput.value = btn.textContent;
  autoResize();
  sendMessage();
}

// ===== IMAGE HANDLING =====
function handleImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  loadImageFile(file);
}

function handlePaste(e) {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      loadImageFile(file);
      break;
    }
  }
}

function loadImageFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const result = e.target.result;
    currentImageBase64 = result.split(',')[1];
    currentImageName = file.name || 'pasted-image.png';
    imagePreviewThumb.src = result;
    imagePreviewName.textContent = currentImageName;
    imagePreviewBar.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

function removeImage() {
  currentImageBase64 = null;
  currentImageName = null;
  imagePreviewBar.classList.add('hidden');
  document.getElementById('imageInput').value = '';
}

// ===== SEND MESSAGE =====
async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text && !currentImageBase64) return;

  const userText = text || '📸 What is in this image?';

  // Hide welcome
  welcome.classList.add('hidden');

  // Add to UI
  appendMessage('user', userText, currentImageBase64);

  // Build conversation entry
  const userEntry = { role: 'user', content: userText };
  conversationHistory.push(userEntry);

  // Clear input
  messageInput.value = '';
  messageInput.style.height = 'auto';

  // Store image temporarily then clear
  const imageToSend = currentImageBase64;
  removeImage();

  // Disable send
  sendBtn.disabled = true;
  typingIndicator.classList.remove('hidden');
  scrollToBottom();

  try {
    const response = await fetch('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: userText,
        history: conversationHistory.slice(-10), // last 10 messages for context
        image: imageToSend || null
      })
    });

    const data = await response.json();
    typingIndicator.classList.add('hidden');

    if (data.choices && data.choices[0]) {
      const reply = data.choices[0].message.content;
      conversationHistory.push({ role: 'assistant', content: reply });
      appendMessage('assistant', reply);
    } else if (data.error) {
      appendMessage('assistant', `⚠️ Error: ${data.error.message || 'Something went wrong.'}`);
    } else {
      appendMessage('assistant', '⚠️ Unexpected response from server.');
    }
  } catch (err) {
    typingIndicator.classList.add('hidden');
    appendMessage('assistant', `⚠️ Could not connect to server. Make sure the Flask backend is running.\n\n\`${err.message}\``);
  }

  sendBtn.disabled = false;
  scrollToBottom();
}

// ===== APPEND MESSAGE =====
function appendMessage(role, content, imageBase64 = null) {
  const msg = document.createElement('div');
  msg.className = `message ${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = role === 'user' ? 'YOU' : 'YBV';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  // Add image if present
  if (imageBase64 && role === 'user') {
    const img = document.createElement('img');
    img.src = `data:image/png;base64,${imageBase64}`;
    img.style.cssText = 'max-width:200px;border-radius:8px;display:block;margin-bottom:8px;';
    bubble.appendChild(img);
  }

  // Render content
  const contentDiv = document.createElement('div');
  contentDiv.innerHTML = renderContent(content);
  bubble.appendChild(contentDiv);

  msg.appendChild(avatar);
  msg.appendChild(bubble);
  messages.appendChild(msg);

  // Syntax highlight
  msg.querySelectorAll('pre code').forEach(block => {
    hljs.highlightElement(block);
  });

  // Trigger MathJax
  if (window.MathJax) {
    MathJax.typesetPromise([bubble]).catch(console.error);
  }

  scrollToBottom();
}

// ===== RENDER CONTENT =====
function renderContent(text) {
  // Escape HTML first (except for our own tags)
  let html = text;

  // Code blocks (```lang\n...\n```)
  html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (match, lang, code) => {
    const language = lang || 'plaintext';
    const escaped = escapeHtml(code.trim());
    return `
      <div class="code-block-wrap">
        <pre>
          <div class="code-header">
            <span class="code-lang">${language}</span>
            <button class="copy-btn" onclick="copyCode(this)">Copy</button>
          </div>
          <code class="language-${language}">${escaped}</code>
        </pre>
      </div>`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  // Italic
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Headers
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Unordered lists
  html = html.replace(/^\s*[-*] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/s, (match) => `<ul>${match}</ul>`);

  // Numbered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Line breaks → paragraphs (not inside pre)
  // Split by double newlines for paragraphs
  const parts = html.split(/\n\n+/);
  html = parts.map(part => {
    if (part.startsWith('<pre') || part.startsWith('<ul') || part.startsWith('<ol') || part.startsWith('<h')) {
      return part;
    }
    const withBreaks = part.replace(/\n/g, '<br>');
    return `<p>${withBreaks}</p>`;
  }).join('');

  return html;
}

// ===== COPY CODE =====
function copyCode(btn) {
  const pre = btn.closest('pre');
  const code = pre.querySelector('code').textContent;
  navigator.clipboard.writeText(code).then(() => {
    btn.textContent = 'Copied!';
    setTimeout(() => btn.textContent = 'Copy', 2000);
  });
}

// ===== ESCAPE HTML =====
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ===== SCROLL =====
function scrollToBottom() {
  requestAnimationFrame(() => {
    chatArea.scrollTop = chatArea.scrollHeight;
  });
}