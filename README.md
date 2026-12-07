# Silhouette

블라인드 랜덤 매칭과 프로필 탐색을 통해 새로운 인연을 연결하는 소개팅 플랫폼

## 프로젝트 소개

Silhouette는 사용자의 취향과 이상형을 기반으로 한 프로필 추천 및 블라인드 랜덤 매칭을 제공하는 소개팅 플랫폼입니다.

블라인드 채팅을 통해 상대방과 먼저 대화하고, 상호 동의 시 프로필을 공개하여 실시간 채팅으로 이어지는 만남의 경험을 제공합니다.

- **개발 기간:** 2026.11.05 ~ 2026.12.03
- **개발 인원:** 4명
- **프로젝트 유형:** 팀 프로젝트
- **핵심 목표:** 매칭부터 대화, 실제 만남으로 이어지는 통합 소개팅 서비스 구현

## 주요 기능

| 구분 | 기능 | 상세 내용 |
|---|---|---|
| 회원 | 회원가입 및 인증 | 아이디·닉네임 중복 확인, Solapi SMS 휴대폰 본인인증, 카카오 우편번호 주소 검색 |
| 회원 | 계정 찾기 | 휴대폰 인증 기반 아이디 찾기, 비밀번호 재설정 |
| 회원 | 온보딩·프로필 | 프로필 사진, MBTI, 직업, 취향, 이상형 체크리스트 등록·수정. 사진은 AI 생성 이미지 검사 후 관리자 심사 |
| 매칭 | 블라인드 랜덤 매칭 | WebSocket 실시간 대기열 기반 이성 1:1 매칭 (차단 관계 제외, 1일 무료 횟수 + 이용권) |
| 매칭 | 알고리즘 매칭 | 이상형 체크리스트(나이·키·체형·MBTI·흡연·음주·병역)와 상대 프로필을 서로 비교한 상호 점수 기반 1:1 매칭 |
| 매칭 | 내 주변 추천 | 주소지 기반 이성 추천 (같은 시·군·구 → 같은 시·도 → 다른 지역 순) |
| 채팅 | 블라인드 채팅 | 시간제한 대화(기본 15분) 후 GO/STOP 상호 선택, 둘 다 GO면 프로필 공개와 함께 일반 채팅으로 연결 |
| 채팅 | AI 추천 답변 | 상대의 마지막 메시지에 대해 공감·질문·유머 3가지 톤의 답장 후보 제공 (Gemini) |
| 채팅 | 일반 채팅 | 1:1·그룹 실시간 채팅, 사진·음성·파일 전송, 메시지 수정·삭제, 채팅방 초대 |
| 소셜 | 친구·알림 | 친구 요청·수락·삭제, 친구 요청·채팅 초대 실시간 알림 |
| 라이브 | 라이브 방송 | LiveKit 기반 실시간 영상·음성 송출 및 시청, 방송 채팅(금칙어·도배 방지), 강퇴·차단, 신고 및 관리자 강제 종료 |
| 결제 | 이용권 상점 | PortOne 결제, 마일리지 사용, 서버 결제 금액 검증, 7일 이내 미사용 시 환불 |
| 커뮤니티 | 게시판 | 자유·익명 게시판, 첨부파일, 댓글·대댓글, 추천, 북마크, 게시글·댓글 신고 |
| 고객센터 | 공지·FAQ·Q&A | 고정 공지, 카테고리별 FAQ, 비밀글 1:1 문의와 관리자 답변 |
| 이벤트 | 출석체크·룰렛 | 출석 연속 일수에 따른 마일리지·이용권 지급, 데일리 룰렛 |
| 이벤트 | 성향 테스트 | 음식 취향·연애 가치관·MBTI 연애 스타일 테스트, 완료 보상 퀘스트 |
| 이벤트 | AI 외모 테스트 | 사진 1~4장 동일 인물 확인 후 AI 점수·등급 산출 (주 1회) |
| AI | AI 챗봇 | 사이트 이용 안내와 지역별 맛집·데이트 장소 추천 (Gemini) |
| 관리자 | 운영 관리 | 회원·블랙리스트, 신고 처리, 금칙어, 프로필 사진 심사, 매칭 시간·횟수·점검 모드 설정 |
| 관리자 | 통계 대시보드 | 주간 가입·활동·매칭 지표, 연령대·성별·지역 분포, 주간 추이 시각화 |

## 기술 스택

| 구분 | 기술 |
|---|---|
| Backend | Java 21, Spring Boot 4.0, Spring Security, Spring WebSocket (STOMP) |
| Frontend | React 19, Vite 8, React Router 7, Zustand, Axios, CSS Modules, Recharts |
| Database | Oracle |
| ORM / SQL | MyBatis 4.0 |
| Real-time | WebSocket, STOMP (`@stomp/stompjs`) |
| Streaming | LiveKit Cloud (WebRTC SFU), livekit-client, @livekit/components-react |
| Storage | Google Cloud Storage (프로필 사진, 게시판·채팅 첨부, 라이브 썸네일) |
| Auth | JWT (java-jwt), SMS 본인인증 (Solapi) |
| Payment | PortOne V2 |
| AI / Vision | Google Gemini (Spring AI 2.0), Sightengine, 자체 외모 분석 AI 서버 |
| AI Server (외모 등급 테스트) | Python 3, FastAPI, Uvicorn, PyTorch, OpenCV, NumPy |
| AI Model (외모 등급 테스트) | ResNet-18 외모 점수 모델 (`beauty_resnet18.pth`), YuNet 얼굴 검출 (`face_detection_yunet_2023mar.onnx`), SFace 동일 인물 확인 (`face_recognition_sface_2021dec.onnx`) |
| AI 연동 | Spring `RestClient` → FastAPI `/predict` (multipart 사진 전송, 타임아웃 3초/30초) |
| Deploy | Firebase Hosting (Frontend), GCP Compute Engine + Nginx (Backend), GCP Compute Engine + systemd (Python AI 서버), AWS EC2 medium (Oracle DB) |
| CI/CD | GitHub Actions (Backend 자동 배포) |
| Domain | `silhouette.love` (Namecheap) |
| Tools | Git, GitHub, Notion, Figma |

## 시스템 구성

```text
┌──────────────────────┐   REST (JWT)    ┌──────────────────────────┐
│  React (Vite)        │ ──────────────▶ │  Nginx + Spring Boot     │──── Oracle (MyBatis, AWS EC2)
│  Firebase Hosting    │ ◀────────────── │  GCP Compute Engine      │
│                      │                 │  - REST API              │
│                      │  WebSocket/STOMP│  - STOMP Broker (/sub)   │──── Google Cloud Storage
└─────────┬────────────┘ ◀────────────▶  │  - Scheduler             │
          │                              └──┬──────────┬────────────┘
          │ WebRTC                          │          │
          ▼                                 ▼          ▼
   LiveKit Cloud  ── webhook ──▶ /api/livekit/webhook   Gemini · Sightengine · PortOne
                                                        Solapi · AI 외모 분석 서버 (Python, GCP)
```

## 프로젝트 구조

```text
Silhouette/
├── .github/                      # PR 템플릿
├── backend/                      # Spring Boot 백엔드
│   └── src/main/
│       ├── java/com/app/silhouette/
│       │   ├── admin/            # 관리자 운영, 통계, 사진 심사(Sightengine)
│       │   ├── attendance/       # 출석체크
│       │   ├── beautytest/       # AI 외모 테스트
│       │   ├── blind/            # 블라인드 매칭 대기열, 블라인드 채팅, AI 추천 답변
│       │   ├── bookmark/         # 게시글 북마크
│       │   ├── chatbot/          # AI 챗봇
│       │   ├── chatting/         # 일반(1:1·그룹) 채팅
│       │   ├── commons/          # JWT, 토큰 해석, 전역 예외 처리
│       │   ├── config/           # CORS, Security, WebSocket, GCS, 스케줄링
│       │   ├── event/            # 룰렛, 성향 테스트, 퀘스트 보상
│       │   ├── friend/           # 친구
│       │   ├── interceptors/     # REST·STOMP 인증 인터셉터
│       │   ├── live/             # 라이브 방송, LiveKit 연동, 방송 채팅
│       │   ├── matching/         # 알고리즘(이상형) 매칭
│       │   ├── members/          # 회원가입, 로그인, SMS 인증, 계정 찾기
│       │   ├── mypage/           # 마이페이지, 회원 탈퇴
│       │   ├── nearby/           # 내 주변 추천
│       │   ├── notification/     # 알림
│       │   ├── post/             # 게시판, 댓글, 공지, FAQ, Q&A
│       │   ├── profile/          # 프로필, 온보딩, 프로필 사진
│       │   ├── report/           # 신고, 블랙리스트
│       │   └── ticket/           # 이용권 상품, 결제(PortOne), 지갑
│       └── resources/
│           ├── mappers/          # MyBatis 매퍼 XML
│           └── application.properties.example
├── frontend/                     # React 프론트엔드
│   └── src/
│       ├── api/                  # Axios 클라이언트, WebSocket 주소, 도메인별 API
│       ├── components/           # 공통 컴포넌트 (네비게이션, 친구 채팅 등)
│       ├── pages/                # 화면 (home, blindChatting, live, post, admin …)
│       └── stores/               # Zustand 전역 상태
├── database/
│   ├── schema.sql                # 테이블·시퀀스·제약조건 DDL
│   └── seed.sql                  # 기초 데이터 (이용권 상품, 매칭 설정, 금칙어)
├── API.md                        # API 명세서
├── ARCHITECTURE.md               # 시스템 아키텍처
├── DATABASE.md                   # DB 스키마 문서
├── CONVENTION.md                 # 협업 규칙
├── TROUBLESHOOTING.md            # 트러블슈팅 기록
└── README.md
```

## 팀원

| 이름 | 역할 | 담당 기능 | GitHub |
|---|---|---|---|
| 서현수 | Developer | 알고리즘 매칭, 라이브 방송, 관리자 대시보드, 블라인드 채팅 공동 개발 | @dongjin0503 |
| 조형진 | Developer | 블라인드 랜덤 매칭, 블라인드 채팅 공동 개발 | @whgud15-glitch |
| 권형석 | Developer | 온보딩·프로필, 마이페이지, 커뮤니티 게시판·댓글·북마크, 고객센터(공지·FAQ·Q&A), 신고·블랙리스트, AI 외모 테스트 | @kjih0120 |
| 이희영 | Developer | 회원가입·로그인, 일반 채팅, 친구·알림, AI 챗봇, 이용권 결제·환불 | @its1331 |

## 실행 방법

### 사전 준비

- JDK 21, Node.js 20.19 이상 또는 22.12 이상 (Vite 8 요구 사항)
- Oracle DB: `database/schema.sql`, `database/seed.sql` 실행 ([DATABASE.md](./DATABASE.md) 참고)
- 외부 서비스 키: Google Cloud Storage 서비스 계정, LiveKit Cloud, Gemini API, PortOne, Solapi, Sightengine

### 1. 프로젝트 Clone

```bash
git clone https://github.com/dongjin0503/Silhouette.git
cd Silhouette
```

### 2. Backend 실행

`backend/src/main/resources/application.properties.example`을 복사해 `application.properties`를 만들고 값을 채웁니다. 이 파일과 GCP 키 파일은 Git에 올리지 않습니다.

| 항목 | 설명 |
|---|---|
| `spring.datasource.*` | Oracle 접속 정보 |
| `jwt.secret`, `jwt.expiration` | JWT 서명 키(32바이트 이상), 만료 시간(ms) |
| `gcp.credentials.location`, `gcp.project.id`, `gcp.bucket` | GCS 업로드 |
| `livekit.url`, `livekit.api-key`, `livekit.api-secret` | LiveKit Cloud 프로젝트 |
| `live.max-viewers` | 방송당 최대 시청자 수 (기본 50) |
| `spring.servlet.multipart.max-file-size` / `max-request-size` | 업로드 크기 (20MB / 25MB) |
| `spring.ai.google.genai.*`, `ai.models`, `ai.hedge-ms`, `ai.timeout-ms` | Gemini (AI 챗봇, 블라인드 추천 답변). 키가 비어 있으면 서버가 켜지지 않으므로 반드시 입력 |
| `blind.time-limit-min`, `blind.vote-seconds` | 블라인드 채팅 시간 (기본 15분) / GO·STOP 선택 시간 (기본 30초) |
| `ai.server.url` | AI 외모 분석 서버 주소. 끝에 `/`를 붙이지 않음 (비우면 외모 테스트만 503) |
| `sightengine.api.*` | 프로필 사진 AI 생성 이미지 검사 |
| `portone.api-secret` | PortOne 결제 조회·취소 |
| `solapi.api-key`, `solapi.api-secret`, `solapi.sender` | SMS 인증번호 발송 |
| `app.cors.allowed-origins` | 프론트 허용 주소 (줄을 생략하면 localhost·사설 IP의 5173 포트와 배포 주소. 빈 값으로 두면 모든 프론트 주소가 막히므로 주의) |

```bash
cd backend
./mvnw spring-boot:run
```

서버는 80 포트로 실행됩니다.

#### 라이브 webhook (로컬 개발)

LiveKit Cloud는 `localhost`로 webhook을 보낼 수 없어, 시청자 수·입장 안내·끊긴 방송 자동 종료를 확인하려면 터널이 필요합니다.

1. `ngrok http 80` 실행
2. LiveKit Cloud → Settings → Webhooks에 `https://<ngrok 주소>/api/livekit/webhook` 등록 (서명 키 = `livekit.api-key`)
3. 시청자로 입장했을 때 서버 콘솔에 `LiveKit webhook 수신`이 찍히면 정상

배포 서버에서는 ngrok 없이 `https://dev1.silhouette.love/api/livekit/webhook`으로 등록합니다.

### 3. Frontend 실행

`frontend/.env.local`에 결제용 키를 넣습니다. 이 파일은 Git에 올리지 않습니다.

```text
VITE_PORTONE_STORE_ID=
VITE_PORTONE_CHANNEL_KEY=
```

```bash
cd frontend
npm install
npm run dev
```

- 개발 모드에서는 페이지를 연 주소의 호스트(예: `http://localhost`)로 API를 호출합니다. 같은 네트워크의 팀원 PC에서 `http://<IP>:5173`으로 열면 그 IP의 백엔드로 요청합니다.
- 배포 빌드는 `.env.production`의 `VITE_API_BASE_URL`을 사용합니다.

### 4. 배포

| 대상 | 위치 | 주소 | 배포 방법 |
|---|---|---|---|
| Frontend | Firebase Hosting (`silhouette-d020d`) | `https://silhouette.love` | 수동 (`firebase deploy`) |
| Backend | GCP Compute Engine + Nginx | `https://dev1.silhouette.love` | GitHub Actions 자동 배포 |
| Python AI 서버 | GCP | 백엔드에서만 호출 (`ai.server.url`) | 수동 |
| Oracle DB | AWS EC2 (medium) | 백엔드에서 접속 (`spring.datasource.url`) | - |

도메인 `silhouette.love`는 Namecheap에서 구매해 DNS를 관리합니다.

#### Frontend

최신 `main`을 받은 뒤 실행합니다. 빌드하는 PC의 `frontend/.env.local`에 결제용 키가 있어야 합니다.

```bash
cd frontend
npm install
npm run build
firebase deploy --only hosting
```

#### Backend

`main`에 `backend/` 변경이 들어오면 `.github/workflows/actions.yml`이 JAR를 빌드해 서버의 `~/app`에 올리고 다시 실행합니다.

- 설정값은 GitHub Secrets의 `APPLICATION_PROPERTIES`, GCS 키는 `GCS_KEYFILE`에서 가져옵니다.
- Secret만 바꾸면 배포되지 않습니다. Actions에서 가장 최근 실행을 **Re-run all jobs**로 다시 돌립니다.
- 배포할 때마다 `~/app` 폴더를 비우므로 다른 파일(Python AI 서버 등)을 넣지 않습니다.
- 배포 중에는 서버가 재시작되어 WebSocket 연결이 끊기고 블라인드 대기열이 비워집니다.

## API 문서

REST API, WebSocket(STOMP) 목적지, 외부 연동 API는 [API.md](./API.md)에, 테이블 구조와 ERD는 [DATABASE.md](./DATABASE.md)에 정리되어 있습니다.

## 협업 규칙

- 원본 저장소를 Fork한 뒤 `type/요구사항ID-기능명` 브랜치에서 작업하고, 원본 `main`으로 PR을 올립니다.
- 커밋은 `type: 제목`, PR 제목은 `[Type] 작업 내용` 형식을 따릅니다.
- 최소 1명 이상 리뷰·승인 후 일반 머지(Create a merge commit)로 합칩니다.

```text
dongjin0503/Silhouette (원본)
└── main
     ↑
     └── Pull Request
          ↑
팀원 Fork 저장소
├── feat/C1-blind-matching
├── fix/C2-login-error
└── refactor/C3-member-service
```

자세한 규칙은 [CONVENTION.md](./CONVENTION.md)를, 개발 중 겪은 문제와 해결 과정은 [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)를 참고하세요.

## 보안 규칙

- DB 비밀번호, API 키 등 민감 정보는 GitHub에 업로드하지 않습니다.
- `application.properties`, `.env.*`, GCP 키 파일은 `.gitignore`로 관리합니다.
- 실제 개인정보를 테스트 데이터로 사용하지 않습니다.

## 참고 문서

- [API 명세서](./API.md)
- [시스템 아키텍처](./ARCHITECTURE.md)
- [DB 스키마](./DATABASE.md)
- [협업 컨벤션](./CONVENTION.md)
- [트러블슈팅 기록](./TROUBLESHOOTING.md)
