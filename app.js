
// DOM Elements
const elements = {
    settingsBtn: document.getElementById('settingsBtn'),
    settingsModal: document.getElementById('settingsModal'),
    closeSettings: document.getElementById('closeSettings'),
    apiKeyInput: document.getElementById('apiKey'),
    saveKeyBtn: document.getElementById('saveKeyBtn'),
    toggleKeyVisibility: document.getElementById('toggleKeyVisibility'),

    lectureName: document.getElementById('lectureName'),
    dropArea: document.getElementById('dropArea'),
    fileInput: document.getElementById('audioFile'),
    fileInfo: document.getElementById('fileInfo'),
    fileName: document.getElementById('fileName'),
    removeFile: document.getElementById('removeFile'),

    generateBtn: document.getElementById('generateBtn'),
    loadingState: document.getElementById('loadingState'),
    outputContainer: document.getElementById('outputContainer'),

    summaryContent: document.getElementById('summaryContent'),
    pointsContent: document.getElementById('pointsContent'),
    transcriptContent: document.getElementById('transcriptContent'),

    copyBtns: document.querySelectorAll('.copy-btn')
};

// State
let state = {
    file: null,
    apiKey: localStorage.getItem('gemini_api_key') || ''
};

// Initialize
function init() {
    if (state.apiKey) {
        elements.apiKeyInput.value = state.apiKey;
    } else {
        openModal();
    }

    setupEventListeners();
}

// Event Listeners
function setupEventListeners() {
    // Modal
    elements.settingsBtn.addEventListener('click', openModal);
    elements.closeSettings.addEventListener('click', closeModal);
    elements.saveKeyBtn.addEventListener('click', saveApiKey);
    elements.settingsModal.addEventListener('click', (e) => {
        if (e.target === elements.settingsModal) closeModal();
    });

    // Password Visibility
    elements.toggleKeyVisibility.addEventListener('click', () => {
        const type = elements.apiKeyInput.getAttribute('type') === 'password' ? 'text' : 'password';
        elements.apiKeyInput.setAttribute('type', type);
        elements.toggleKeyVisibility.innerHTML = type === 'password' ? '<i class="fa-regular fa-eye"></i>' : '<i class="fa-regular fa-eye-slash"></i>';
    });

    // File Upload
    elements.dropArea.addEventListener('click', () => elements.fileInput.click());

    elements.dropArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        elements.dropArea.classList.add('dragover');
    });

    elements.dropArea.addEventListener('dragleave', () => {
        elements.dropArea.classList.remove('dragover');
    });

    elements.dropArea.addEventListener('drop', (e) => {
        e.preventDefault();
        elements.dropArea.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    });

    elements.fileInput.addEventListener('change', (e) => {
        if (e.target.files.length) {
            handleFileSelect(e.target.files[0]);
        }
    });

    elements.removeFile.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent opening file dialog
        clearFile();
    });

    // Generate
    elements.generateBtn.addEventListener('click', generateNotes);

    // Copy Buttons
    elements.copyBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const targetEl = document.getElementById(targetId);
            if (targetEl) {
                navigator.clipboard.writeText(targetEl.innerText)
                    .then(() => showToast('コピーしました！'))
                    .catch(() => showToast('コピーに失敗しました', true));
            }
        });
    });
}

// Helper Functions
function openModal() {
    elements.settingsModal.classList.remove('hidden');
}

function closeModal() {
    elements.settingsModal.classList.add('hidden');
}

function saveApiKey() {
    const key = elements.apiKeyInput.value.trim();
    if (key) {
        state.apiKey = key;
        localStorage.setItem('gemini_api_key', key);
        closeModal();
        showToast('APIキーを保存しました');
    } else {
        alert('APIキーを入力してください');
    }
}

function handleFileSelect(file) {
    // Validate size (20MB limit for safe inline base64 usage and API limits)
    if (file.size > 20 * 1024 * 1024) {
        alert('ファイルサイズが20MBを超えています。短い音声を使用してください。');
        return;
    }

    // Validate type (Basic check, API handles most)
    if (!file.type.startsWith('audio/')) {
        alert('音声ファイルを選択してください。');
        return;
    }

    state.file = file;
    elements.fileName.textContent = file.name;
    elements.dropArea.classList.add('hidden');
    elements.fileInfo.classList.remove('hidden');
    elements.generateBtn.disabled = false;
}

function clearFile() {
    state.file = null;
    elements.fileInput.value = '';
    elements.dropArea.classList.remove('hidden');
    elements.fileInfo.classList.add('hidden');
    elements.generateBtn.disabled = true;
}

async function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            // Remove "data:audio/mp3;base64," prefix
            const base64String = reader.result.split(',')[1];
            resolve(base64String);
        };
        reader.onerror = error => reject(error);
    });
}

// Toast Notification
function showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.position = 'fixed';
    toast.style.bottom = '20px';
    toast.style.left = '50%';
    toast.style.transform = 'translateX(-50%)';
    toast.style.backgroundColor = isError ? 'var(--danger)' : 'var(--success)';
    toast.style.color = '#fff';
    toast.style.padding = '10px 20px';
    toast.style.borderRadius = '20px';
    toast.style.zIndex = '1000';
    toast.style.boxShadow = '0 4px 6px rgba(0,0,0,0.2)';
    toast.style.animation = 'fadeInOut 3s forwards';

    document.body.appendChild(toast);

    const style = document.createElement('style');
    style.innerHTML = `
        @keyframes fadeInOut {
            0% { opacity: 0; transform: translate(-50%, 20px); }
            10% { opacity: 1; transform: translate(-50%, 0); }
            90% { opacity: 1; transform: translate(-50%, 0); }
            100% { opacity: 0; transform: translate(-50%, -20px); }
        }
    `;
    document.head.appendChild(style);

    setTimeout(() => {
        document.body.removeChild(toast);
    }, 3000);
}

// Core Logic: Call Gemini API
async function generateNotes() {
    if (!state.apiKey) {
        openModal();
        return;
    }

    if (!state.file) {
        alert('音声ファイルを選択してください');
        return;
    }

    // UI Updates
    elements.generateBtn.disabled = true;
    elements.loadingState.classList.remove('hidden');
    elements.outputContainer.classList.add('hidden');

    try {
        const base64Audio = await fileToBase64(state.file);
        const mimeType = state.file.type || 'audio/mp3'; // Default fallback

        // Prepare Prompt
        const prompt = `
        あなたは優秀な講義ノート作成アシスタントです。
        以下の音声講義を聞き、次のフォーマットで出力してください。
        
        出力フォーマット（JSON形式）:
        {
            "transcript": "講義の全文文字起こし",
            "summary": "講義の要約（3行程度）",
            "points": ["要点1", "要点2", "要点3", "要点4", "要点5"],
            "quiz": [
                {
                    "question": "クイズの問題文（理解度を確認する3択問題）",
                    "options": ["選択肢1", "選択肢2", "選択肢3"],
                    "answerIndex": 0, // 正解のインデックス (0-2)
                    "explanation": "なぜその答えになるのかの簡潔な解説",
                    "category": "カテゴリタグ（例: 歴史的背景, 定義, 応用など）"
                },
                // ... 同形式で合計3〜5問作成してください
            ]
        }
        
        必ずJSONのみを出力してください。Markdownのコードブロックは不要です。
        `;

        const requestBody = {
            contents: [{
                parts: [
                    { text: prompt },
                    {
                        inline_data: {
                            mime_type: mimeType,
                            data: base64Audio
                        }
                    }
                ]
            }],
            generationConfig: {
                response_mime_type: "application/json"
            }
        };

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${state.apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error?.message || 'API Request Failed');
        }

        const data = await response.json();

        // Parse Result
        const rawText = data.candidates[0].content.parts[0].text;
        const result = JSON.parse(rawText);

        displayResults(result);

    } catch (error) {
        console.error(error);
        alert(`エラーが発生しました: ${error.message}`);
    } finally {
        elements.generateBtn.disabled = false;
        elements.loadingState.classList.add('hidden');
    }
}

function displayResults(data) {
    // Summary
    elements.summaryContent.textContent = data.summary || "要約を生成できませんでした。";

    // Points
    if (data.points && Array.isArray(data.points)) {
        const ul = document.createElement('ul');
        data.points.forEach(point => {
            const li = document.createElement('li');
            li.textContent = point;
            li.style.marginBottom = '8px';
            ul.appendChild(li);
        });
        elements.pointsContent.innerHTML = '';
        elements.pointsContent.appendChild(ul);
    } else {
        elements.pointsContent.textContent = "要点を生成できませんでした。";
    }

    // Transcript
    elements.transcriptContent.textContent = data.transcript || "文字起こしを生成できませんでした。";

    // Quiz logic
    if (data.quiz && Array.isArray(data.quiz)) {
        state.quizData = data.quiz;
        renderQuiz(state.quizData);
    }

    // Show Container
    elements.outputContainer.classList.remove('hidden');

    // Smooth scroll to results
    elements.outputContainer.scrollIntoView({ behavior: 'smooth' });
}

// === Quiz Controller ===

// DOM Elements for Quiz (Dynamically added or existing)
function getQuizElements() {
    return {
        section: document.getElementById('quizSection'),
        container: document.getElementById('quizContainer'),
        resultArea: document.getElementById('quizResult'),
        report: document.getElementById('weaknessReport'),
        retryBtn: document.getElementById('retryBtn')
    };
}

function renderQuiz(quizList, onlyWrong = false) {
    const el = getQuizElements();
    if (!el.section) return;

    el.section.classList.remove('hidden');
    el.container.innerHTML = '';
    el.resultArea.classList.add('hidden');

    // Filter if in retry mode
    let questionsToRender = quizList;
    if (onlyWrong) {
        questionsToRender = quizList.filter(q => q.isIncorrect);
    }

    if (questionsToRender.length === 0) {
        el.container.innerHTML = '<p style="text-align:center;">全問正解です！素晴らしい！</p>';
        return;
    }

    questionsToRender.forEach((q, index) => {
        // Create Card
        const card = document.createElement('div');
        card.className = 'quiz-card';

        // Category Tag
        if (q.category) {
            const tag = document.createElement('span');
            tag.className = 'category-tag';
            tag.textContent = q.category;
            card.appendChild(tag);
        }

        // Question Text
        const qText = document.createElement('div');
        qText.className = 'quiz-question';
        qText.textContent = `Q${index + 1}. ${q.question}`;
        card.appendChild(qText);

        // Options Container
        const optContainer = document.createElement('div');
        optContainer.className = 'quiz-options';

        q.options.forEach((opt, optIdx) => {
            const btn = document.createElement('div');
            btn.className = 'quiz-option';
            btn.textContent = opt;

            // Interaction
            btn.addEventListener('click', () => {
                if (q.userAnswered) return; // Prevent multiple clicks
                checkAnswer(q, optIdx, btn, card);
            });

            optContainer.appendChild(btn);
        });

        card.appendChild(optContainer);
        el.container.appendChild(card);
    });

    // Setup Retry Button
    const newRetryBtn = el.retryBtn.cloneNode(true);
    el.retryBtn.parentNode.replaceChild(newRetryBtn, el.retryBtn);
    newRetryBtn.addEventListener('click', () => {
        renderQuiz(state.quizData, true);
    });
}

function checkAnswer(questionObj, selectedIdx, optionBtn, cardElement) {
    questionObj.userAnswered = true;
    const isCorrect = (selectedIdx === questionObj.answerIndex);

    // Visual Feedback
    if (isCorrect) {
        optionBtn.classList.add('correct');
        questionObj.isIncorrect = false;
    } else {
        optionBtn.classList.add('wrong');
        questionObj.isIncorrect = true;

        // Highlight correct answer
        const options = cardElement.querySelectorAll('.quiz-option');
        if (options[questionObj.answerIndex]) {
            options[questionObj.answerIndex].classList.add('correct');
        }
    }

    // Disable all options
    const allOpts = cardElement.querySelectorAll('.quiz-option');
    allOpts.forEach(o => o.classList.add('disabled'));

    // Show Explanation
    const expBox = document.createElement('div');
    expBox.className = 'quiz-explanation';
    expBox.innerHTML = `<strong>${isCorrect ? '正解！' : '不正解...'}</strong><br>${questionObj.explanation}`;
    cardElement.appendChild(expBox);

    // Check if all answered to show report
    checkCompletion();
}

function checkCompletion() {
    // If running in retry mode (subset), check only visible ones? 
    // Simplified: Check if any un-answered exist in current view? 
    // Actually, let's just count total vs answered in state

    // Logic: If all questions are answered, show report
    const allAnswered = state.quizData.every(q => q.userAnswered);

    if (allAnswered) {
        showWeaknessReport();
    }
}

function showWeaknessReport() {
    const el = getQuizElements();
    el.resultArea.classList.remove('hidden');

    const wrongAnswers = state.quizData.filter(q => q.isIncorrect);

    if (wrongAnswers.length === 0) {
        el.report.innerHTML = '<strong>全問正解です！</strong><br>講義内容を完璧に理解しています。';
        el.retryBtn.classList.add('hidden');
    } else {
        // Aggregate Categories
        const counts = {};
        wrongAnswers.forEach(q => {
            const cat = q.category || 'その他';
            counts[cat] = (counts[cat] || 0) + 1;
        });

        // Find top weakness
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        const mainWeakness = sorted[0][0];

        el.report.innerHTML = `<strong>${wrongAnswers.length}問のミスがありました。</strong><br>
        特に「<strong>${mainWeakness}</strong>」に関する理解を深めると良いでしょう。<br>
        要約や文字起こしを読み返してみてください。`;

        el.retryBtn.classList.remove('hidden');

        // Reset "userAnswered" for wrong ones so they can be clicked again in retry mode
        // But wait, if we reset them now, "checkCompletion" might break. 
        // We handle reset inside renderQuiz(retry=true).

        // Actually, to retry, we need to mark them as unanswered again.
        // We'll do that when the button is clicked.
    }

    // Setup Retry reset logic
    el.retryBtn.onclick = () => {
        // Reset wrong answers
        state.quizData.forEach(q => {
            if (q.isIncorrect) {
                q.userAnswered = false;
                // Keep isIncorrect=true so filter works
            }
        });
        renderQuiz(state.quizData, true);
    }
}

// Start
init();
