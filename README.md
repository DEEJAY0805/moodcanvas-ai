# 🎨 MoodCanvas AI - 테스트 버전

공간 디자인 이미지를 업로드하면 Claude Vision AI가 자동으로 분석하고 무드보드를 생성하는 웹 애플리케이션입니다.

## 🚀 빠른 시작

### 1. 서버 실행
```bash
python -m http.server 8000 --directory .
```

또는 Claude Code에서:
```
/run MoodCanvas AI
```

### 2. 브라우저 접속
```
http://localhost:8000
```

### 3. Claude API 키 입력
1. [Anthropic Console](https://console.anthropic.com)에서 API 키 생성
2. 앱의 "Claude API Key" 입력란에 붙여넣기
3. 키는 브라우저에만 저장되며 서버로 전송되지 않습니다

## ✨ 주요 기능

### 📸 이미지 분석
- **드래그앤드롭** 또는 클릭으로 최대 10개 이미지 업로드
- Claude Vision API를 사용한 고급 이미지 분석

### 🔍 자동 분석 항목
각 이미지마다 다음 항목이 자동으로 분석됩니다:

- **주 재료**: 목재, 콘크리트, 금속, 패브릭, 유리 등
- **보조 재료**: 상세 재료 분류
- **신뢰도 점수**: 분석 정확도 표시 (%)
- **색상 온도**: Warm / Cool / Neutral
- **디자인 스타일**: Modern, Minimal, Luxury, Industrial, Natural, Vintage 등
- **에너지 레벨**: Calm, Energetic, Dramatic, Serene
- **색상 팔레트**: 주요 5개 색상 HEX 코드

### 🎨 무드보드 자동 생성
모든 이미지 분석이 완료되면 자동으로 통합 무드보드가 생성됩니다:

- ✓ 분석된 모든 이미지 갤러리
- ✓ 대표 색상 팔레트 (클릭하면 HEX 코드 복사)
- ✓ 키워드/태그 클라우드
- ✓ 분석 요약 정보
- ✓ 다운로드 (HTML) / 인쇄 기능

## 💾 데이터 보안

✅ **클라이언트 사이드 처리**
- 모든 이미지는 브라우저에만 저장됩니다
- API 호출은 클라이언트에서 직접 Anthropic API로 전송
- 서버는 데이터를 저장하지 않습니다

✅ **API 키 관리**
- API 키는 LocalStorage에 저장되어 편의성 제공
- 언제든 변경 가능하며, 브라우저 캐시 클리어로 삭제 가능

## 🔧 기술 스택

- **프론트엔드**: HTML5 + Vanilla JavaScript
- **스타일링**: Tailwind CSS (CDN)
- **AI API**: Claude Vision (Anthropic)
- **모델**: claude-3-5-sonnet-20241022

## 📋 파일 구조

```
C:\Users\msi\AI 클러드\
├── index.html          # 메인 HTML (UI 레이아웃)
├── app.js             # JavaScript 로직 (모든 기능)
├── README.md          # 사용 설명서 (이 파일)
└── .claude/
    └── launch.json    # Claude Code 서버 설정
```

## 🎯 사용 흐름

```
1. 이미지 업로드
   ↓
2. "분석 시작" 클릭
   ↓
3. Claude AI가 각 이미지 분석
   ↓
4. 분석 결과 표시
   ↓
5. 무드보드 자동 생성
   ↓
6. 다운로드 또는 인쇄
```

## 🛠️ 주요 함수

### 이미지 처리
- `handleImageDrop(files)` - 이미지 업로드 처리
- `renderImages()` - 업로드된 이미지 렌더링
- `removeImage(imageId)` - 이미지 삭제

### API 통신
- `analyzeImages()` - 모든 이미지 분석 시작
- `analyzeImage(image)` - 단일 이미지를 Claude API로 분석

### UI 렌더링
- `renderAnalysisResults()` - 분석 결과 표시
- `generateMoodboard()` - 무드보드 생성
- `downloadMoodboard()` - 무드보드 HTML 다운로드
- `printMoodboard()` - 무드보드 인쇄

### 유틸리티
- `showError(message)` - 에러 메시지 표시
- `showSuccess(message)` - 성공 메시지 표시
- `copyToClipboard(text)` - 클립보드 복사

## ⚙️ API 설정 상수

```javascript
const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-3-5-sonnet-20241022';
```

## 📱 반응형 디자인

- ✓ 데스크톱 (1280px 이상)
- ✓ 태블릿 (768px ~ 1279px)
- ✓ 모바일 (375px ~ 767px)

## 🚨 에러 처리

앱은 다음 상황에서 사용자에게 알림을 제공합니다:

- ❌ API 키 미입력
- ❌ 이미지 업로드 실패
- ❌ 파일 형식 오류
- ❌ API 호출 실패
- ❌ 최대 이미지 초과 (10개)

## 💡 팁

### 빠른 테스트
1. 실내 디자인 사진 준비 (5-10장)
2. API 키 입력
3. 모든 이미지 한 번에 업로드
4. "분석 시작" 클릭
5. 약 2-3초 × 이미지 수 대기

### 최적 결과
- 밝고 선명한 이미지 추천
- 다양한 각도의 사진 (정면, 측면, 상세)
- 같은 공간의 여러 사진으로 더 정확한 분석

### 다운로드한 무드보드
- HTML 파일로 저장됨
- 어떤 브라우저에서나 열 수 있음
- 인터넷 연결 불필요 (이미지 포함)

## 🐛 알려진 제한사항

- Tailwind CSS CDN 사용 (프로덕션 환경에서는 PostCSS 플러그인 권장)
- 현재 한국어 UI만 지원
- 각 분석 요청마다 Claude API 비용 발생

## 📞 지원

문제가 발생하면:

1. **콘솔 확인**: 브라우저 개발자 도구 (F12) → Console
2. **API 키 확인**: [Anthropic Console](https://console.anthropic.com)에서 유효한지 확인
3. **인터넷 연결**: Anthropic API 서버와 연결 확인
4. **이미지 형식**: JPG, PNG, WebP만 지원

## 📄 라이선스

테스트 버전 - 자유롭게 수정 및 배포 가능

---

**MoodCanvas AI** - Claude Vision API를 사용한 공간 디자인 분석 플랫폼
