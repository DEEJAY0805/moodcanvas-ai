// State Management
const state = {
    apiKey: '',
    images: [],
    analysisResults: [],
    currentAnalyzingIndex: 0
};

// DOM Elements
const dropZone = document.getElementById('dropZone');
const imageInput = document.getElementById('imageInput');
const imagesList = document.getElementById('imagesList');
const imagesSection = document.getElementById('imagesSection');
const actionButtons = document.getElementById('actionButtons');
const analyzeBtn = document.getElementById('analyzeBtn');
const clearBtn = document.getElementById('clearBtn');
const loadingState = document.getElementById('loadingState');
const resultsSection = document.getElementById('resultsSection');
const analysisResults = document.getElementById('analysisResults');
const moodboardSection = document.getElementById('moodboardSection');
const moodboard = document.getElementById('moodboard');
const errorContainer = document.getElementById('errorContainer');
const apiKeyInput = document.getElementById('apiKey');
const loadingText = document.getElementById('loadingText');
const demoModeLabel = document.getElementById('demoModeLabel');

// API Configuration
const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-3-5-sonnet-20241022';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    loadApiKeyFromStorage();
});

function setupEventListeners() {
    // API Key Management
    apiKeyInput.addEventListener('change', (e) => {
        state.apiKey = e.target.value;
        localStorage.setItem('claudeApiKey', state.apiKey);
        updateDemoModeLabel();
    });
    apiKeyInput.addEventListener('input', updateDemoModeLabel);

    // Image Upload
    dropZone.addEventListener('click', () => imageInput.click());
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });
    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
    });
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        handleImageDrop(e.dataTransfer.files);
    });

    imageInput.addEventListener('change', (e) => {
        handleImageDrop(e.target.files);
    });

    // Buttons
    analyzeBtn.addEventListener('click', analyzeImages);
    clearBtn.addEventListener('click', clearAll);
}

function loadApiKeyFromStorage() {
    const savedKey = localStorage.getItem('claudeApiKey');
    if (savedKey) {
        state.apiKey = savedKey;
        apiKeyInput.value = savedKey;
    }
    updateDemoModeLabel();
}

function updateDemoModeLabel() {
    if (!state.apiKey && !apiKeyInput.value) {
        demoModeLabel.classList.remove('hidden');
    } else {
        demoModeLabel.classList.add('hidden');
    }
}

function createSampleDemoImages() {
    const colors = [
        { bg: '#8B7355', accent: '#D4A574', name: '워밍톤 목재' },
        { bg: '#696969', accent: '#E8E8E8', name: '모던 콘크리트' },
        { bg: '#E8DCC8', accent: '#8B8680', name: '내추럴 린넨' }
    ];

    state.images = colors.map((color, idx) => {
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 300;
        const ctx = canvas.getContext('2d');

        // Background
        ctx.fillStyle = color.bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Accent rectangles
        ctx.fillStyle = color.accent;
        ctx.fillRect(50, 50, 150, 100);
        ctx.fillRect(220, 100, 130, 150);

        // Text
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('Sample ' + (idx + 1), 170, 270);

        return {
            id: Date.now() + idx,
            name: `sample-${idx + 1}.jpg`,
            data: canvas.toDataURL('image/jpeg'),
            analysis: null
        };
    });

    renderImages();
    showSuccess('📌 데모 이미지 3개가 추가되었습니다');
}

function handleImageDrop(files) {
    if (!files || files.length === 0) return;

    const maxImages = 10;
    const totalImages = state.images.length + files.length;

    if (totalImages > maxImages) {
        showError(`최대 ${maxImages}개의 이미지만 업로드 가능합니다`);
        return;
    }

    Array.from(files).forEach(file => {
        if (!file.type.startsWith('image/')) {
            showError('이미지 파일만 업로드 가능합니다');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            state.images.push({
                id: Date.now() + Math.random(),
                name: file.name,
                data: e.target.result,
                analysis: null
            });
            renderImages();
        };
        reader.readAsDataURL(file);
    });
}

function renderImages() {
    if (state.images.length === 0) {
        imagesSection.classList.add('hidden');
        actionButtons.classList.add('hidden');
        return;
    }

    imagesSection.classList.remove('hidden');
    actionButtons.classList.remove('hidden');
    imagesList.innerHTML = '';

    state.images.forEach((image, index) => {
        const imageCard = document.createElement('div');
        imageCard.className = 'relative group fade-in';
        imageCard.innerHTML = `
            <div class="relative bg-gray-100 rounded-lg overflow-hidden aspect-square">
                <img src="${image.data}" alt="${image.name}" class="w-full h-full object-cover">
                ${image.analysis ? '<div class="absolute inset-0 bg-green-500 bg-opacity-20 flex items-center justify-center"><span class="text-white font-bold text-2xl">✓</span></div>' : ''}
            </div>
            <p class="text-xs text-gray-600 mt-2 truncate">${image.name}</p>
            <button class="absolute top-2 right-2 bg-red-500 text-white p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity" onclick="removeImage(${image.id})">
                ✕
            </button>
        `;
        imagesList.appendChild(imageCard);
    });
}

function removeImage(imageId) {
    state.images = state.images.filter(img => img.id !== imageId);
    state.analysisResults = state.analysisResults.filter(result => result.id !== imageId);
    renderImages();
    if (state.images.length === 0) {
        resultsSection.classList.add('hidden');
        moodboardSection.classList.add('hidden');
    }
}

const ANALYSIS_PASSES = 3; // 다중 분석 횟수 (정확도 향상을 위해 같은 이미지를 여러 번 분석 후 합의)
const LOW_CONFIDENCE_THRESHOLD = 60;

async function analyzeImages() {
    if (state.images.length === 0) {
        // Demo mode: create sample images if no API key
        if (!state.apiKey && !apiKeyInput.value) {
            createSampleDemoImages();
        } else {
            showError('이미지를 업로드해주세요');
            return;
        }
    }

    analyzeBtn.disabled = true;
    loadingState.classList.remove('hidden');
    state.analysisResults = [];

    for (let i = 0; i < state.images.length; i++) {
        state.currentAnalyzingIndex = i;

        try {
            const result = await analyzeImageMultiple(state.images[i], i);
            state.images[i].analysis = result;
            state.analysisResults.push({
                id: state.images[i].id,
                ...result
            });
        } catch (error) {
            showError(`"${state.images[i].name}" 분석 실패: ${error.message}`);
        }
    }

    loadingState.classList.add('hidden');
    analyzeBtn.disabled = false;

    if (state.analysisResults.length > 0) {
        renderAnalysisResults();
        generateMoodboard();
    }
}

// 같은 이미지를 여러 번 분석해서 결과를 합의(consensus)로 병합 - 단발성 오류/환각을 걸러냄
async function analyzeImageMultiple(image, imageIndex) {
    if (!state.apiKey) {
        loadingText.textContent = `${imageIndex + 1}/${state.images.length} 이미지 분석 중 (데모 모드)...`;
        await new Promise(resolve => setTimeout(resolve, 1500));
        const demo = DEMO_ANALYSES[Math.floor(Math.random() * DEMO_ANALYSES.length)];
        return { ...demo, _consensus: { passes: 1, agreement: 1 } };
    }

    const passResults = [];
    for (let p = 0; p < ANALYSIS_PASSES; p++) {
        loadingText.textContent = `${imageIndex + 1}/${state.images.length} 이미지 분석 중... (교차검증 ${p + 1}/${ANALYSIS_PASSES}회)`;
        const result = await analyzeImage(image);
        passResults.push(result);
    }

    return mergeAnalysisResults(passResults);
}

// 여러 분석 결과 중 다수결/평균으로 가장 신뢰할 수 있는 값을 합의하여 반환
function mergeAnalysisResults(results) {
    const average = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const mostCommon = (arr) => {
        const counts = {};
        arr.forEach(x => counts[x] = (counts[x] || 0) + 1);
        return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    };

    // 주 재료: 다수결로 결정, 동률이면 confidence 합산이 높은 쪽 채택
    const materialGroups = {};
    results.forEach(r => {
        const type = r.primary_material.type;
        if (!materialGroups[type]) materialGroups[type] = [];
        materialGroups[type].push(r.primary_material.confidence);
    });
    let bestType = null, bestScore = -1;
    Object.entries(materialGroups).forEach(([type, confidences]) => {
        const score = confidences.length * 1000 + average(confidences);
        if (score > bestScore) { bestScore = score; bestType = type; }
    });
    const agreementCount = materialGroups[bestType].length;
    const primaryConfidence = Math.round(average(materialGroups[bestType]));

    // 옵션 병합: 채택된 재료로 답한 회차들의 옵션을 합쳐 상위 3개만
    const optionMap = {};
    results.filter(r => r.primary_material.type === bestType).forEach(r => {
        (r.primary_material.options || []).forEach(opt => {
            optionMap[opt.name] = Math.max(optionMap[opt.name] || 0, opt.probability);
        });
    });
    const options = Object.entries(optionMap)
        .map(([name, probability]) => ({ name, probability }))
        .sort((a, b) => b.probability - a.probability)
        .slice(0, 3);

    // 보조 재료: 2회 이상 등장한 재료만 채택 (한 번만 나온 건 환각 가능성으로 배제)
    const secCounts = {};
    results.forEach(r => (r.secondary_materials || []).forEach(m => secCounts[m] = (secCounts[m] || 0) + 1));
    let secondary_materials = Object.entries(secCounts).filter(([, c]) => c >= 2).map(([m]) => m);
    if (secondary_materials.length === 0) {
        secondary_materials = Object.keys(secCounts).slice(0, 3);
    }

    // 분위기: 다수결
    const color_temperature = mostCommon(results.map(r => r.mood.color_temperature));
    const energy = mostCommon(results.map(r => r.mood.energy));
    const styleCounts = {};
    results.forEach(r => (r.mood.styles || []).forEach(s => styleCounts[s] = (styleCounts[s] || 0) + 1));
    let styles = Object.entries(styleCounts).filter(([, c]) => c >= 2).map(([s]) => s);
    if (styles.length === 0) styles = Object.keys(styleCounts).slice(0, 3);
    const moodConfidence = Math.round(average(results.map(r => r.mood.confidence)));

    // 색상: 재료 판정에 가장 확신이 높았던 회차의 팔레트를 채택 (평균 HEX는 의미 없음)
    const mostConfidentResult = results.slice().sort((a, b) => b.primary_material.confidence - a.primary_material.confidence)[0];
    const colors = mostConfidentResult.colors;

    // 키워드: 합집합, 중복 제거, 최대 8개
    const keywordSet = new Set();
    results.forEach(r => (r.keywords || []).forEach(k => keywordSet.add(k)));
    const keywords = Array.from(keywordSet).slice(0, 8);

    return {
        primary_material: { type: bestType, confidence: primaryConfidence, options },
        secondary_materials,
        mood: { color_temperature, styles, energy, confidence: moodConfidence },
        colors,
        keywords,
        _consensus: { passes: results.length, agreement: agreementCount }
    };
}

// Mock data for demo mode
const DEMO_ANALYSES = [
    {
        primary_material: {
            type: "목재 (Oak)",
            confidence: 92,
            options: [
                { name: "참나무 (Oak)", probability: 92 },
                { name: "호두나무 (Walnut)", probability: 6 },
                { name: "소나무 (Pine)", probability: 2 }
            ]
        },
        secondary_materials: ["콘크리트", "철제 액세서리", "유리"],
        mood: {
            color_temperature: "Warm",
            styles: ["Modern", "Industrial"],
            energy: "Calm",
            confidence: 88
        },
        colors: [
            { hex: "#D4A574", name: "Warm Tan" },
            { hex: "#8B7355", name: "Wood Brown" },
            { hex: "#696969", name: "Dark Gray" },
            { hex: "#F5F3F0", name: "Cream" },
            { hex: "#A9927D", name: "Taupe" }
        ],
        keywords: ["모던", "인더스트리얼", "내추럴", "따뜻한분위기", "미니멀"]
    },
    {
        primary_material: {
            type: "콘크리트",
            confidence: 87,
            options: [
                { name: "노출 콘크리트", probability: 87 },
                { name: "회색 벽면", probability: 10 },
                { name: "석재", probability: 3 }
            ]
        },
        secondary_materials: ["메탈", "목재", "유리"],
        mood: {
            color_temperature: "Cool",
            styles: ["Industrial", "Minimal", "Luxury"],
            energy: "Energetic",
            confidence: 85
        },
        colors: [
            { hex: "#808080", name: "Concrete Gray" },
            { hex: "#2F2F2F", name: "Charcoal" },
            { hex: "#E8E8E8", name: "Light Gray" },
            { hex: "#1C1C1C", name: "Black" },
            { hex: "#A9A9A9", name: "Dark Gray" }
        ],
        keywords: ["인더스트리얼", "모던", "럭셔리", "세련된", "도시적"]
    },
    {
        primary_material: {
            type: "패브릭 (Linen)",
            confidence: 84,
            options: [
                { name: "리넨 (Linen)", probability: 84 },
                { name: "면 (Cotton)", probability: 12 },
                { name: "울 (Wool)", probability: 4 }
            ]
        },
        secondary_materials: ["목재", "식물", "천연 섬유"],
        mood: {
            color_temperature: "Neutral",
            styles: ["Natural", "Minimal", "Scandinavian"],
            energy: "Serene",
            confidence: 89
        },
        colors: [
            { hex: "#E8DCC8", name: "Natural Linen" },
            { hex: "#8B8680", name: "Beige Brown" },
            { hex: "#F5F3F0", name: "Off-White" },
            { hex: "#A89968", name: "Sage Green" },
            { hex: "#D4C5B9", name: "Warm Gray" }
        ],
        keywords: ["내추럴", "스칸디나비아", "편안한", "따뜻한", "친환경"]
    }
];

async function analyzeImage(image) {
    // Demo mode if no API key
    if (!state.apiKey) {
        await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate delay
        return DEMO_ANALYSES[Math.floor(Math.random() * DEMO_ANALYSES.length)];
    }

    const base64Image = image.data.split(',')[1];

    const fewShotExamples = `다양한 스타일 분석 예제:

[Scandinavian 스타일] 밝은 오크 목재, 미니멀, 자연광
→ primary_material: "밝은 오크 원목" (confidence: 88), secondary_materials: ["흰색 석고", "회색 패브릭"]

[Industrial 스타일] 콘크리트, 노출 철제, 산업 조명
→ primary_material: "콘크리트" (confidence: 92), secondary_materials: ["검은 강철", "벽돌"]

[Luxury 스타일] 대리석, 황동, 크림 벨벳
→ primary_material: "흰색 대리석" (confidence: 90), secondary_materials: ["황동", "벨벳"]

[Vintage 스타일] 어두운 월넛, 패턴 카펫, 골동품
→ primary_material: "어두운 월넛" (confidence: 85), secondary_materials: ["패턴 카펫", "목재 바닥"]

[Modern 스타일] 투명 유리, 크롬, 최소 데코
→ primary_material: "투명 유리" (confidence: 89), secondary_materials: ["크롬 강철", "흰색 벽"]

[Natural 스타일] 화강암, 천연 리넨, 무광 마감
→ primary_material: "화강암" (confidence: 87), secondary_materials: ["베이지 리넨", "회색 타일"]

[Minimal 스타일] 콘크리트, 흰색, 최소 가구
→ primary_material: "콘크리트" (confidence: 84), secondary_materials: ["흰색 석고", "회색 쿠션"]

[Bohemian 스타일] 밝은 목재, 패턴 쿠션, 자연색
→ primary_material: "밝은 파인 목재" (confidence: 86), secondary_materials: ["패턴 패브릭", "황마"]

[Contemporary 스타일] 밝은 목재, 밝은 회색, 큰 창
→ primary_material: "밝은 목재" (confidence: 83), secondary_materials: ["밝은 회색 벽", "하얀 천장"]

[Art Deco 스타일] 검은 대리석, 금색, 기하학적
→ primary_material: "검은 대리석" (confidence: 88), secondary_materials: ["금색 금속", "검은 가죽"]

[Rustic 스타일] 오래된 목재 빔, 석조, 따뜻한 조명
→ primary_material: "오래된 목재 빔" (confidence: 90), secondary_materials: ["석조", "목재 바닥"]

[Japandi 스타일] 밝은 목재, 미니멀, 중성 색상
→ primary_material: "밝은 목재" (confidence: 87), secondary_materials: ["자연 베이지", "회색 악센트"]

[Coastal 스타일] 밝은 목재, 흰색 칠, 황마
→ primary_material: "밝은 목재" (confidence: 85), secondary_materials: ["흰색 칠 마감", "황마"]

[Mediterranean 스타일] 테라코타, 석회 벽, 따뜻한 색
→ primary_material: "테라코타 타일" (confidence: 89), secondary_materials: ["흙색 벽", "목재 빔"]

[Mid-century Modern 스타일] 월넛, 가느다란 다리, 기하학적
→ primary_material: "월넛 목재" (confidence: 88), secondary_materials: ["목재 바닥", "금속 다리"]

[Eclectic 스타일] 혼합 재료, 다양한 색상, 패턴 혼합
→ primary_material: "혼합 재료" (confidence: 72), secondary_materials: ["패턴 카펫", "다양한 악센트"]

[Maximalist 스타일] 진한 벽색, 패턴, 많은 액세서리
→ primary_material: "색칠 석고" (confidence: 80), secondary_materials: ["패턴 패브릭", "금속 악세사리"]

[Hygge 스타일] 밝은 목재, 펠트, 촛불, 따뜻한 색
→ primary_material: "밝은 목재" (confidence: 86), secondary_materials: ["양모 펠트", "천연 섬유"]

[Gothic 스타일] 검은색, 어두운 목재, 벨벳
→ primary_material: "검은색 칠 목재" (confidence: 87), secondary_materials: ["검은 벨벳", "은색 악센트"]

[Farmhouse 스타일] 흰색 칠 목재, 벽돌, 황마
→ primary_material: "흰색 칠 목재" (confidence: 86), secondary_materials: ["벽돌 벽", "황마 액세서리"]

[French Country 스타일] 회백색 목재, 골동품, 소프트 색
→ primary_material: "회백색 칠 목재" (confidence: 85), secondary_materials: ["꽃무늬 패브릭", "금속 악세사리"]

[Steampunk 스타일] 노출 파이프, 황동, 어두운 색
→ primary_material: "콘크리트" (confidence: 84), secondary_materials: ["황동 파이프", "철"]

[Transitional 스타일] 중간 톤 목재, 클래식 현대, 중립색
→ primary_material: "중간 톤 목재" (confidence: 85), secondary_materials: ["베이지 벽", "회색 패브릭"]

[Glam 스타일] 반짝이는 금속, 실크, 깊은 색상
→ primary_material: "크로스 브러시 금속" (confidence: 83), secondary_materials: ["실크 벨벳", "거울"]

[Southwestern 스타일] 테라코타, 노출 목재, 따뜻한 색
→ primary_material: "테라코타 점토" (confidence: 87), secondary_materials: ["목재 빔", "민족 직조"]

[Provençal 스타일] 연한 자주색, 꽃무늬, 목재
→ primary_material: "칠한 석고" (confidence: 82), secondary_materials: ["꽃무늬 패브릭", "목재 악센트"]

[Japanese Traditional 스타일] 목재 기둥, 종이 스크린, 미니멀
→ primary_material: "목재 프레임" (confidence: 86), secondary_materials: ["종이 스크린", "자연 섬유"]

[Retro Futurism 스타일] 밝은 색상, 곡선, 크롬
→ primary_material: "합성 폴리머" (confidence: 78), secondary_materials: ["크롬 금속", "밝은 코팅"]`;

    const prompt = `당신은 20년 경력의 인테리어 디자인 재료 전문가입니다. 이 실내 공간 이미지를 매우 꼼꼼하게 분석하세요.

## 분석 절차 (반드시 순서대로 수행)
1. 이미지에서 가장 넓은 면적을 차지하는 표면(바닥, 벽, 주요 가구)을 먼저 식별하세요.
2. 각 표면의 재질을 텍스처, 반사도, 패턴, 색상으로 판단하세요.
   - 목재: 나뭇결이 보이는지, 색상 톤(밝은 오크/어두운 월넛/붉은 마호가니 등)을 확인
   - 콘크리트/석재: 표면이 매끄러운지 거친지, 색상이 균일한지
   - 금속: 광택, 반사, 색상(스틸/브라스/블랙 메탈)
   - 패브릭: 직조 패턴이 보이는지, 재질감(리넨/벨벳/울/코튼)
   - 유리/타일: 투명도, 광택, 패턴
3. 확신이 서지 않으면 confidence를 낮게(50 이하) 매기세요. 추측이 아니라 실제로 보이는 근거를 기반으로만 판단하세요. 과신하지 마세요.
4. 색상은 이미지에 실제로 존재하는 픽셀 색상만 HEX로 추출하세요 (임의로 지어내지 마세요).
5. 스타일은 가구 형태, 장식 요소, 공간 배치를 근거로 판단하세요.

## 스타일별 분석 참조 (Few-shot 학습)
${fewShotExamples}

## 출력 형식
JSON 형식으로만 다음을 추출하세요:
{
  "primary_material": {
    "type": "가장 넓은 면적을 차지하는 주요 재료명",
    "confidence": 0-100,
    "options": [
      {"name": "대안 옵션1", "probability": 45},
      {"name": "대안 옵션2", "probability": 30}
    ]
  },
  "secondary_materials": ["실제로 이미지에 보이는 재료만, 최대 3개"],
  "mood": {
    "color_temperature": "Warm/Cool/Neutral",
    "styles": ["최대 2-3개, Modern/Minimal/Luxury/Industrial/Natural/Vintage/Scandinavian 등"],
    "energy": "Calm/Energetic/Dramatic/Serene",
    "confidence": 0-100
  },
  "colors": [
    {"hex": "#실제색상", "name": "색상명"}
  ],
  "keywords": ["tag1", "tag2", "tag3"]
}

엄격하게 JSON만 응답하세요.`;

    const response = await fetch(CLAUDE_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': state.apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
            model: MODEL,
            max_tokens: 1024,
            messages: [
                {
                    role: 'user',
                    content: [
                        {
                            type: 'image',
                            source: {
                                type: 'base64',
                                media_type: 'image/jpeg',
                                data: base64Image
                            }
                        },
                        {
                            type: 'text',
                            text: prompt
                        }
                    ]
                }
            ]
        })
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || '분석 실패');
    }

    const data = await response.json();
    const content = data.content[0].text;

    // Extract JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error('유효한 JSON을 파싱할 수 없습니다');
    }

    return JSON.parse(jsonMatch[0]);
}

function renderAnalysisResults() {
    resultsSection.classList.remove('hidden');
    analysisResults.innerHTML = '';

    state.analysisResults.forEach((result, index) => {
        const image = state.images.find(img => img.id === result.id);
        const resultCard = document.createElement('div');
        resultCard.className = 'bg-white rounded-lg shadow-sm p-6 fade-in';

        resultCard.innerHTML = `
            <div class="flex gap-6">
                <!-- Image Preview -->
                <div class="flex-shrink-0">
                    <img src="${image.data}" alt="${image.name}" class="w-32 h-32 object-cover rounded-lg">
                </div>

                <!-- Analysis Details -->
                <div class="flex-1">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">${image.name}</h3>

                    ${(result.primary_material.confidence < LOW_CONFIDENCE_THRESHOLD || (result._consensus && result._consensus.agreement < result._consensus.passes)) ? `
                        <div class="bg-yellow-50 border border-yellow-300 text-yellow-800 text-xs px-3 py-2 rounded mb-4">
                            ⚠️ 이 결과는 신뢰도가 낮습니다${result._consensus && result._consensus.passes > 1 ? ` (${result._consensus.passes}회 중 ${result._consensus.agreement}회만 일치)` : ''}. 더 밝고 선명한 각도의 사진으로 재분석해보세요.
                        </div>
                    ` : ''}

                    <!-- Primary Material -->
                    <div class="mb-6">
                        <h4 class="text-sm font-semibold text-gray-700 mb-2">주 재료</h4>
                        <div class="bg-gray-50 p-3 rounded mb-2">
                            <div class="flex justify-between items-center">
                                <span class="font-medium text-gray-800">${result.primary_material.type}</span>
                                <span class="text-sm text-gray-600">${result.primary_material.confidence}%</span>
                            </div>
                            <div class="confidence-bar mt-2" style="width: ${result.primary_material.confidence}%"></div>
                        </div>
                        ${result.primary_material.options && result.primary_material.options.length > 0 ? `
                            <p class="text-xs text-gray-600 mt-2">다른 옵션: ${result.primary_material.options.map(opt => `${opt.name} (${opt.probability}%)`).join(', ')}</p>
                        ` : ''}
                    </div>

                    <!-- Secondary Materials -->
                    ${result.secondary_materials && result.secondary_materials.length > 0 ? `
                        <div class="mb-6">
                            <h4 class="text-sm font-semibold text-gray-700 mb-2">보조 재료</h4>
                            <div class="flex flex-wrap gap-2">
                                ${result.secondary_materials.map(material => `
                                    <span class="mood-tag">${material}</span>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <!-- Mood Analysis -->
                    <div class="mb-6">
                        <h4 class="text-sm font-semibold text-gray-700 mb-3">분위기 분석</h4>
                        <div class="grid grid-cols-2 gap-4">
                            <div class="bg-gray-50 p-3 rounded">
                                <p class="text-xs text-gray-600 font-medium">색상 온도</p>
                                <p class="text-sm font-semibold text-gray-800 mt-1">${result.mood.color_temperature}</p>
                            </div>
                            <div class="bg-gray-50 p-3 rounded">
                                <p class="text-xs text-gray-600 font-medium">에너지</p>
                                <p class="text-sm font-semibold text-gray-800 mt-1">${result.mood.energy}</p>
                            </div>
                            <div class="bg-gray-50 p-3 rounded col-span-2">
                                <p class="text-xs text-gray-600 font-medium mb-2">스타일</p>
                                <div class="flex flex-wrap gap-2">
                                    ${result.mood.styles.map(style => `
                                        <span class="mood-tag">${style}</span>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Color Palette -->
                    <div>
                        <h4 class="text-sm font-semibold text-gray-700 mb-3">색상 팔레트</h4>
                        <div class="flex gap-2">
                            ${result.colors.map(color => `
                                <div class="text-center">
                                    <div class="color-box w-12 h-12 border border-gray-300" style="background-color: ${color.hex}"></div>
                                    <p class="text-xs text-gray-600 mt-1 font-mono">${color.hex}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            </div>
        `;

        analysisResults.appendChild(resultCard);
    });
}

function generateMoodboard() {
    moodboardSection.classList.remove('hidden');

    // Combine all data
    const allColors = [];
    const allKeywords = new Set();
    const allMaterials = new Set();
    const allStyles = new Set();

    state.analysisResults.forEach(result => {
        result.colors.forEach(color => {
            if (!allColors.find(c => c.hex === color.hex)) {
                allColors.push(color);
            }
        });
        result.keywords.forEach(kw => allKeywords.add(kw));
        allMaterials.add(result.primary_material.type);
        result.secondary_materials.forEach(m => allMaterials.add(m));
        result.mood.styles.forEach(s => allStyles.add(s));
    });

    // Create moodboard HTML
    const colorTemperatures = state.analysisResults.map(r => r.mood.color_temperature);
    const majorColorTemp = getMostCommon(colorTemperatures);

    moodboard.innerHTML = `
        <div class="mb-8 pb-8 border-b border-gray-200">
            <h3 class="text-2xl font-bold text-gray-800 mb-4">분석 요약</h3>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div class="bg-gradient-to-br from-amber-50 to-amber-100 p-6 rounded-lg">
                    <p class="text-xs font-semibold text-amber-900 mb-2">주 재료</p>
                    <p class="text-lg font-bold text-amber-900">${Array.from(allMaterials).slice(0, 3).join(', ')}</p>
                </div>
                <div class="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-lg">
                    <p class="text-xs font-semibold text-blue-900 mb-2">색상 온도</p>
                    <p class="text-lg font-bold text-blue-900">${majorColorTemp}</p>
                </div>
                <div class="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-lg">
                    <p class="text-xs font-semibold text-purple-900 mb-2">스타일</p>
                    <p class="text-lg font-bold text-purple-900">${Array.from(allStyles).join(', ')}</p>
                </div>
            </div>
        </div>

        <!-- Mood Images -->
        <div class="mb-8 pb-8 border-b border-gray-200">
            <h3 class="text-xl font-bold text-gray-800 mb-4">분석된 이미지</h3>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
                ${state.images.map(img => `
                    <img src="${img.data}" alt="${img.name}" class="w-full h-40 object-cover rounded-lg shadow">
                `).join('')}
            </div>
        </div>

        <!-- Color Palette -->
        <div class="mb-8 pb-8 border-b border-gray-200">
            <h3 class="text-xl font-bold text-gray-800 mb-4">대표 색상 팔레트</h3>
            <div class="flex gap-3 flex-wrap">
                ${allColors.slice(0, 8).map(color => `
                    <div class="flex flex-col items-center">
                        <div class="color-box w-16 h-16 border-2 border-gray-300 shadow-sm cursor-pointer"
                             style="background-color: ${color.hex}"
                             onclick="copyToClipboard('${color.hex}')"></div>
                        <p class="text-xs text-gray-700 font-mono mt-2">${color.hex}</p>
                        <p class="text-xs text-gray-500">${color.name}</p>
                    </div>
                `).join('')}
            </div>
        </div>

        <!-- Keywords -->
        <div class="mb-8 pb-8 border-b border-gray-200">
            <h3 class="text-xl font-bold text-gray-800 mb-4">키워드 & 태그</h3>
            <div class="flex flex-wrap gap-2">
                ${Array.from(allKeywords).map(keyword => `
                    <span class="mood-tag cursor-pointer hover:bg-amber-300" title="${keyword}">${keyword}</span>
                `).join('')}
            </div>
        </div>

        <!-- Download Section -->
        <div class="flex gap-4">
            <button class="px-6 py-3 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition-colors"
                    onclick="downloadMoodboard()">
                ⬇️ 무드보드 다운로드 (HTML)
            </button>
            <button class="px-6 py-3 bg-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-400 transition-colors"
                    onclick="printMoodboard()">
                🖨️ 인쇄
            </button>
        </div>
    `;
}

function getMostCommon(arr) {
    if (arr.length === 0) return 'Neutral';
    const counts = {};
    arr.forEach(item => counts[item] = (counts[item] || 0) + 1);
    return Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showSuccess(`${text} 복사됨!`);
    });
}

function downloadMoodboard() {
    const html = document.documentElement.outerHTML;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moodboard-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
}

function printMoodboard() {
    window.print();
}

function clearAll() {
    if (confirm('모든 이미지와 분석 결과를 삭제하시겠습니까?')) {
        state.images = [];
        state.analysisResults = [];
        renderImages();
        resultsSection.classList.add('hidden');
        moodboardSection.classList.add('hidden');
        imageInput.value = '';
    }
}

function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded shadow-lg animate-fade-in';
    errorDiv.innerHTML = `
        <div class="flex items-start gap-3">
            <span class="text-xl">❌</span>
            <span>${message}</span>
        </div>
    `;
    errorContainer.appendChild(errorDiv);

    setTimeout(() => {
        errorDiv.style.opacity = '0';
        errorDiv.style.transition = 'opacity 0.3s';
        setTimeout(() => errorDiv.remove(), 300);
    }, 4000);
}

function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.className = 'bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded shadow-lg';
    successDiv.innerHTML = `
        <div class="flex items-start gap-3">
            <span class="text-xl">✓</span>
            <span>${message}</span>
        </div>
    `;
    errorContainer.appendChild(successDiv);

    setTimeout(() => {
        successDiv.style.opacity = '0';
        successDiv.style.transition = 'opacity 0.3s';
        setTimeout(() => successDiv.remove(), 300);
    }, 3000);
}
