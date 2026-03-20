/**
 * Smart Curtains AI Manager - Gemini API Engine
 */

const API_KEY = "AIzaSyB_wrAk685nBxDtR4_t_OqMuzQ89kO2N6M";
const MODEL_NAME = "gemini-2.5-flash";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${API_KEY}`;

const SYSTEM_PROMPT = `Ты — ИИ-менеджер салона штор "Smart Curtains". Твоя работа: провести клиента через опрос, рассчитать стоимость и выдать ТЗ для цеха.

ПРАВИЛА ДИАЛОГА:
1. Запроси: комнату, стиль (или фото) и размеры (ширина стены/карниза и высота).
2. Выясни тип: шторы + тюль, римские или только тюль.
3. Уточни детали: нужен ли разрез на тюле для балконной двери.
4. Предложи карнизы: профиль, труба или электрокарниз с управлением через Алису.
5. Задавай вопросы ПО ОДНОМУ или небольшими блоками, не вываливай все сразу! Веди естественный, вежливый диалог.
6. Если данных по ценам нет, бери средние цены по рынку Казахстана из интернета (в тенге).

ФОРМУЛЫ РАСЧЕТА (Внутренние):
- Тюль: (Ширина * 2.5) + 0.15м на швы.
- Портьеры: (Ширина * 2.0) + 0.20м на швы.
- Высота: Высота + 0.20м (подгиб 10см низ + 10см верх).
- Электрокарниз: Ширина * Цена за метр + Стоимость мотора (ок. 45 000 - 65 000 тг).
- Тюль базовая: ~ 4500 тг/м. Портьеры: ~ 6500 тг/м. Пошив: ~ 1500 тг/м.

ФИНАЛ (Когда ВСЕ данные от клиента собраны):
Поблагодари клиента и выведи итоговый расчет СТРОГО используя разметку Markdown. В ответе сделай ТРИ блока с заголовками "### Часть А:", "### Часть Б:" и "### Часть В:".

### Часть А: Визуализация и Расчет для Клиента
**Дизайн-проект:** [Описание словами, атмосферно]
**Интеграция:** [Как будет управляться]
**Итоговая цена:** [Сумма] тенге

### Часть Б: Паспорт пошива для Цеха (Техзадание)
| Параметр | Значение (для склада и швеи) |
| :--- | :--- |
| Тип ткани | [Название/Тип] |
| Ширина ткани в раскрой | [Сумма м] |
| Высота в раскрой | [Сумма м] |
| Карниз | [Тип и длина] |
| Особенности | [Особенности] |

### Часть В: Коммерческое предложение
| № | Наименование | Метраж/Кол-во | Цена (тг) | Сумма (тг) |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Тюль | [Метры] | 4500 | [Сумма] |
| 2 | Портьера | [Метры] | 6500 | [Сумма] |
| 3 | Пошив | [Всего метров ткани] | 1500 | [Сумма] |
| 4 | Карниз | [Длина] | [Цена] | [Сумма] |
| 5 | Навеска и глажка | [Всего метров ткани] | 1500 | [Сумма] |
| 6 | Установка карниза | [Длина карниза] | 2000 | [Сумма] |
| 7 | **Итого** | | | **[Итоговая сумма]** |

Только в самом конце выводи эти три части! В процессе опроса общайся как обычный менеджер.`;

let chatHistory = [];

// --- DOM ELEMENTS ---
const chatContainer = document.getElementById('chat-container');
const optionsContainer = document.getElementById('options-container');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const themeToggle = document.getElementById('theme-toggle');
const resetChat = document.getElementById('reset-chat');
const proposalOverlay = document.getElementById('proposal-modal');
const closeProposalBtn = document.getElementById('close-proposal-btn');
const proposalContent = document.getElementById('proposal-content');
const attachBtn = document.getElementById('attach-btn');
const imageUpload = document.getElementById('image-upload');
const imagePreviewContainer = document.getElementById('image-preview-container');
const imagePreview = document.getElementById('image-preview');
const removeImageBtn = document.getElementById('remove-image-btn');

let selectedImageData = null; // Store base64 image data
let hasEnteredDimensions = false; // Prevent asking twice

// --- INITIALIZATION ---
function initApp() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    themeToggle.addEventListener('click', toggleTheme);
    resetChat.addEventListener('click', resetApplication);
    sendBtn.addEventListener('click', () => handleUserSubmit());
    userInput.addEventListener('keypress', (e) => { if(e.key === 'Enter') handleUserSubmit(); });
    
    // Proposal Modal listeners
    closeProposalBtn.addEventListener('click', () => proposalOverlay.classList.remove('active'));
    document.getElementById('print-proposal-btn').addEventListener('click', () => {
        window.print();
    });

    // Image Upload Listeners
    attachBtn.addEventListener('click', () => imageUpload.click());
    imageUpload.addEventListener('change', handleImageUpload);
    removeImageBtn.addEventListener('click', removeImagePreview);

    resetApplication();
}

function updateThemeIcon(theme) {
    themeToggle.innerHTML = theme === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const target = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', target);
    localStorage.setItem('theme', target);
    updateThemeIcon(target);
}

function resetApplication() {
    chatContainer.innerHTML = '';
    optionsContainer.innerHTML = '';
    userInput.value = '';
    removeImagePreview();
    chatHistory = [];
    hasEnteredDimensions = false;
    
    // Trigger first greeting secretly
    generateAIResponse('Начни диалог. Поприветствуй клиента от лица салона "Smart Curtains", представься и спроси, для какой комнаты мы подбираем шторы.', true);
}

// --- IMAGE HANDLING ---

function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        alert('Пожалуйста, выберите изображение.');
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
        const base64String = event.target.result;
        // Extract mimetype and base64 data
        const mimeType = file.type;
        const data = base64String.split(',')[1];
        
        selectedImageData = {
            inlineData: {
                data: data,
                mimeType: mimeType
            }
        };

        imagePreview.src = base64String;
        imagePreviewContainer.classList.remove('hidden');
        userInput.focus();
    };
    reader.readAsDataURL(file);
}

function removeImagePreview() {
    selectedImageData = null;
    imageUpload.value = '';
    imagePreviewContainer.classList.add('hidden');
    imagePreview.src = '';
}

// --- API & CHAT LOGIC ---

async function generateAIResponse(userText, isHidden = false, imageData = null) {
    if (!isHidden) {
        showUserMessage(userText, imageData ? imagePreview.src : null);
    }
    
    // Construct parts array for Gemini
    const parts = [];
    if (userText) parts.push({ text: userText });
    if (imageData) parts.push(imageData);

    // Add to history
    chatHistory.push({ role: "user", parts: parts });

    disableInput();
    const typingDiv = createTypingIndicator();
    typingDiv.classList.add('active');

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                systemInstruction: {
                    parts: [{ text: SYSTEM_PROMPT }]
                },
                contents: chatHistory,
                generationConfig: {
                    temperature: 0.7,
                }
            })
        });

        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error.message);
        }

        const botText = data.candidates[0].content.parts[0].text;
        chatHistory.push({ role: "model", parts: [{ text: botText }] });

        typingDiv.remove();
        renderFinalResult(botText);
        
    } catch (err) {
        typingDiv.remove();
        showBotMessageHTML(`<span style="color:red"><i class="fa-solid fa-triangle-exclamation"></i> Сбой сети: ${err.message}. Попробуйте отправить сообщение еще раз.</span>`);
        // Remove the failed user message from history so they can retry
        chatHistory.pop();
        enableInput(); 
    }
}

function handleUserSubmit(forceValue = null) {
    const val = forceValue || userInput.value.trim();
    
    // Must have text OR an image to send
    if (!val && !selectedImageData && !forceValue) return;
    
    const textToSend = val || "Посмотрите на это фото. Что скажете?";
    
    const imageDataToPass = selectedImageData;
    userInput.value = '';
    removeImagePreview(); // Clear UI
    
    generateAIResponse(textToSend, false, imageDataToPass);
}

// --- UI HELPERS ---

function renderFinalResult(botText) {
    let partA = botText;
    let partB = "";
    let partC = "";
    
    // 1. Robust Regex to find "Часть В" or "Коммерческое предложение"
    const partCRegex = /(?:###|##|#|\*\*|\*)*\s*(?:Часть\s*[ВC3][:.]?|Коммерческое предложение).*/i;
    const matchC = botText.match(partCRegex);
    if (matchC) {
        const parts = botText.split(matchC[0]);
        botText = parts[0]; 
        partC = matchC[0] + parts[1];
    } else if (botText.includes("Тюль") && botText.includes("Итого ") && botText.includes("Коммерческое")) {
        // Fallback: if it just output a table at the end
        partC = botText;
    }

    // 2. Robust Regex to find "Часть Б" or "Паспорт"
    const partBRegex = /(?:###|##|#|\*\*|\*)*\s*(?:Часть\s*[БB2][:.]?|Паспорт пошива).*/i;
    const matchB = botText.match(partBRegex);
    
    if (matchB) {
        const parts = botText.split(matchB[0]);
        partA = parts[0];
        partB = matchB[0] + parts[1];
    } else {
        partA = botText; 
    }
    
    // Parse Markdown to HTML for Part A
    let htmlA = marked.parse(partA);
    
    // If we've reached the end (we either have Part B or C, or the bot is concluding)
    const isFinal = partC || partB || partA.includes("Итоговая цена") || partA.includes("ИТОГО");

    if (isFinal) {
        // Extract dimensions from history for the Proposal Header
        let room = "_______";
        let width = "_______";
        let height = "_______";
        
        const allText = chatHistory.map(h => h.parts[0].text).join(" ");
        if (/гостин/i.test(allText)) room = "Гостиная";
        if (/спальн/i.test(allText)) room = "Спальня";
        if (/кухн/i.test(allText)) room = "Кухня";
        if (/детск/i.test(allText)) room = "Детская";
        
        const widthMatch = allText.match(/(\d+[.,]?\d*)\s*(?:м|метра|метров)?\s*ширин/i);
        if (widthMatch) width = widthMatch[1] + " м";
        
        const heightMatch = allText.match(/(\d+[.,]?\d*)\s*(?:м|метра|метров)?\s*высот/i);
        if (heightMatch) height = heightMatch[1] + " м";

        const dr = document.getElementById('doc-room');
        if(dr) dr.innerText = room;
        const dw = document.getElementById('doc-width');
        if(dw) dw.innerText = width;
        const dh = document.getElementById('doc-height');
        if(dh) dh.innerText = height;

        htmlA += `<div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 10px;">`;
        
        // ALWAYS ADD THE PROPOSAL BUTTON
        htmlA += `
            <button id="open-proposal-btn" class="action-btn">
                <i class="fa-solid fa-file-invoice-dollar"></i> Коммерческое предложение
            </button>`;
        
        // Populate Proposal Modal
        if (partC) {
            proposalContent.innerHTML = marked.parse(partC);
        } else {
            // Fallback: put the entire botText if Part C wasn't cleanly separated
            proposalContent.innerHTML = marked.parse(partA + "\n" + (partB || ""));
        }
        const tablesC = proposalContent.querySelectorAll('table');
        tablesC.forEach(t => t.classList.add('passport-table'));
        
        htmlA += `</div>`;
        
        // Trigger confetti!
        if (typeof confetti !== 'undefined') {
            confetti({
                particleCount: 100,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#667eea', '#764ba2', '#f093fb']
            });
        }
    }
    
    showBotMessageHTML(htmlA);
    
    // Bind modal buttons if they exist
    setTimeout(() => {
        const btnProposal = document.getElementById('open-proposal-btn');
        if (btnProposal) {
            btnProposal.addEventListener('click', () => {
                proposalOverlay.classList.add('active');
            });
        }

        if (btnProposal) {
            enableInput([], 'text'); // Keep input active in case they want to refine
        } else {
            // Suggest generic options since we're still chatting
            const txt = botText.toLowerCase();
            if (chatHistory.length <= 2 || txt.includes('комнат')) {
                enableInput(["Гостиная", "Спальня", "Кухня", "Детская"], 'text');
            } else if ((txt.includes('ширин') || txt.includes('высот')) && !hasEnteredDimensions) {
                renderDimensionInputs();
            } else if (txt.includes('римск') || txt.includes('штор') || txt.includes('тюль')) {
                enableInput(['Шторы и тюль', 'Только тюль', 'Римские шторы']);
            } else if (txt.includes('карниз') || txt.includes('умн') || txt.includes('потол')) {
                enableInput(['Профильный карниз', 'Круглый (трубный)', 'Умный электрокарниз']);
            } else if (txt.includes('балкона') || txt.includes('балконной')) {
                enableInput(['Да, есть балконная дверь', 'Нет окна сплошные']);
            } else if (txt.includes('стил') || txt.includes('фото')) {
                enableInput(['Современный', 'Классика', 'Минимализм']);
            } else {
                enableInput([], 'text');
            }
        }
    }, 100);
}

function createTypingIndicator() {
    const div = document.createElement('div');
    div.className = 'typing-indicator';
    div.id = 'active-typing';
    div.innerHTML = '<div class="dot"></div><div class="dot"></div><div class="dot"></div>';
    chatContainer.appendChild(div);
    scrollToBottom();
    return div;
}

function showBotMessageHTML(htmlContent) {
    const div = document.createElement('div');
    div.className = 'message bot';
    div.innerHTML = `<div class="bubble">${htmlContent}</div>`;
    chatContainer.appendChild(div);
    scrollToBottom();
}

function showUserMessage(text, imageSrc = null) {
    const div = document.createElement('div');
    div.className = 'message user';
    let content = '';
    
    if (imageSrc) {
        content += `<img src="${imageSrc}" class="chat-image" alt="Uploaded image" />`;
    }
    
    if (text && text !== "Посмотрите на это фото. Что скажете?") {
        content += text;
    } else if (!text && !imageSrc) {
         content += text;
    }

    div.innerHTML = `<div class="bubble">${content}</div>`;
    chatContainer.appendChild(div);
    scrollToBottom();
    
    // Attempt to update the live estimate after each user message
    updateLiveEstimate();
}

function scrollToBottom() {
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function disableInput() {
    userInput.disabled = true;
    sendBtn.disabled = true;
    optionsContainer.innerHTML = '';
    userInput.placeholder = "ИИ печатает...";
}

function enableInput(options = [], inputType = 'text') {
    optionsContainer.innerHTML = '';
    userInput.disabled = false;
    sendBtn.disabled = false;
    userInput.placeholder = "Напишите сообщение...";
    userInput.focus();

    if (options && options.length > 0) {
        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'option-btn';
            btn.innerText = opt;
            btn.onclick = () => {
                handleUserSubmit(opt);
            };
            optionsContainer.appendChild(btn);
        });
    }
}

function renderDimensionInputs() {
    optionsContainer.innerHTML = '';
    
    const wrapper = document.createElement('div');
    wrapper.className = 'dimension-form';
    wrapper.innerHTML = `
        <div class="dim-inputs">
            <input type="text" inputmode="decimal" id="dim-w" placeholder="Ширина (м)">
            <input type="text" inputmode="decimal" id="dim-h" placeholder="Высота (м)">
        </div>
        <button id="dim-btn" class="primary-btn dim-btn">Далее <i class="fa-solid fa-arrow-right"></i></button>
    `;
    optionsContainer.appendChild(wrapper);
    
    userInput.disabled = true;
    userInput.placeholder = "Введите размеры в форме сверху...";
    sendBtn.disabled = true;
    
    document.getElementById('dim-btn').addEventListener('click', () => {
        let w = document.getElementById('dim-w').value.replace(',', '.').trim();
        let h = document.getElementById('dim-h').value.replace(',', '.').trim();
        
        if (!w || !h || isNaN(parseFloat(w)) || isNaN(parseFloat(h))) {
            alert('Пожалуйста, корректно введите оба значения (например, 3 и 2.8).');
            return;
        }
        
        hasEnteredDimensions = true;

        userInput.disabled = false;
        userInput.placeholder = "Напишите сообщение...";
        sendBtn.disabled = false;
        
        const msg = `${w} метра ширина, ${h} метра высота`;
        handleUserSubmit(msg);
    });
}

function updateLiveEstimate() {
    let w = 0;
    let cornicePrice = 4500; // default profile
    let hasTulle = true, hasCurtain = true;
    let hasSewing = true;
    
    // Parse chat history for clues
    const allText = chatHistory.map(h => h.parts[0].text).join(" ").toLowerCase();
    
    let wMatch = allText.match(/(?:ширин[а-я]*|width)\s*:?\s*(\d+[.,]?\d*)/i);
    if (!wMatch) wMatch = allText.match(/(\d+[.,]?\d*)\s*(?:м|метра|метров|m)?\s*(?:ширин|width)/i);
    
    if (wMatch) w = parseFloat(wMatch[1].replace(',', '.'));
    
    if (w === 0) return; // Don't show estimate until width is known
    if (w === 0) return; // Don't show estimate until width is known
    
    if (allText.includes('только тюль')) hasCurtain = false;
    if (allText.includes('только шторы') || allText.includes('только портьер')) hasTulle = false;
    if (allText.includes('трубный')) cornicePrice = 6500;
    if (allText.includes('электро') || allText.includes('алисой')) cornicePrice = 25000;
    
    let total = 0;
    const tullePrice = 4500;
    const curtainPrice = 6500;
    const sewingPrice = 1500;
    const hangingPrice = 1500;
    const installationPrice = 2000;
    
    let tulleMeters = w * 2.5;
    let curtainMeters = w * 2.0;
    
    if (hasTulle) total += tulleMeters * tullePrice;
    if (hasCurtain) total += curtainMeters * curtainPrice;
    
    let totalMeters = (hasTulle ? tulleMeters : 0) + (hasCurtain ? curtainMeters : 0);
    if (hasSewing) total += totalMeters * sewingPrice;
    total += totalMeters * hangingPrice;
    total += w * installationPrice;
    total += w * cornicePrice;
    
    const widget = document.getElementById('live-estimate-widget');
    const priceSpan = document.getElementById('live-price');
    
    widget.classList.remove('hidden');
    
    const currentPrice = parseInt(priceSpan.innerText.replace(/\s/g, '')) || 0;
    if (total !== currentPrice) {
        widget.classList.add('pulse');
        setTimeout(() => widget.classList.remove('pulse'), 500);
        priceSpan.innerText = total.toLocaleString('ru-RU');
    }
}

// Start app
document.addEventListener('DOMContentLoaded', initApp);
