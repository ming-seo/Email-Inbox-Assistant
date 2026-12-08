## 팀원용 자동 실행 버전

팀장이 공유한 OS별 ZIP을 압축 해제한 뒤 시작 파일을 실행하세요. Node.js 설치, .env 편집, Render 가입이 필요 없습니다.

1. Mac Apple Silicon / Mac Intel / Windows x64에 맞는 ZIP 전체를 압축 해제합니다.
2. `Start-Chatbot.command`(Mac) 또는 `Start-Chatbot.bat`(Windows)를 실행합니다.
3. 자동으로 열린 화면에서 본인의 학교 API 키를 입력하고 **챗봇 시작**을 누릅니다. 실제 학교 AI 연결이 성공한 뒤에 키를 저장합니다.
4. Chrome의 `chrome://extensions`에서 개발자 모드를 켜고 **압축해제된 확장 프로그램 로드**로 배포 폴더의 `extension`을 선택합니다. 이전 확장 버전은 끄세요.
5. Outlook을 새로고침하고 AI 버튼으로 질문합니다. 사용하는 동안 실행 창을 켜두세요.

다음부터는 시작 파일 실행 후 **챗봇 시작**만 누르면 됩니다. 설정 화면에서 중지, 키 삭제, 종료가 가능합니다. 키는 OS 사용자 설정 폴더의 `HCI Email Assistant/settings.json`에 저장되며 배포 파일에는 들어가지 않습니다. 암호화 금고는 아닙니다.

학교 API에 메일 제목, 보낸 사람, 미리보기와 대화를 보냅니다. 전체 본문과 첨부파일은 읽지 않습니다.

### 개발자

`extension`에서 `npm ci && npm run build` 후 저장소 루트에서 `python3 scripts/package-launcher.py`를 실행하면 공식 Node.js 실행 파일을 체크섬으로 검증하여 OS별 ZIP을 `dist`에 생성합니다. GitHub 소스 ZIP 자체는 완성 설치 파일이 아닙니다.

개발 실행: `node launcher/main.mjs`. 테스트: `node --test launcher/test/service.test.mjs server/test/chat.test.mjs`.

OS별 실제 사용 검증: Mac Apple Silicon 실행 파일 확인, 로컬 HTTP 및 학교 API 연결 검증. Windows/Intel Mac 실기기 검증은 별도로 필요합니다. 배포 파일은 서명/공증하지 않아 OS가 실행 승인을 요구할 수 있습니다.

---


# Email Inbox Assistant

An AI-powered assistant that helps users quickly see which emails matter and what to do about them — surfacing priority and a short summary for each message instead of making users open and read every email one by one.

This project is being built as part of **CSED402 (Human-Computer Interaction)** at POSTECH, by team **Notification Phobias**.

## Team

- Minseo CHO (CSE)
- Joonyong SUNG (CSE)
- Junho Yun (CSE)
- Juyeon CHOI (IME / CSE)

## Problem

Email users need to easily see which emails are important, because they don't rely on existing organizational features and receive too many emails to track manually.

Every message lands in the same inbox, sorted by time regardless of urgency, and the sheer volume of email makes it hard to manually keep track of what still needs attention. Users end up opening emails one at a time just to figure out what's urgent and what can wait.

## Goal

Rather than asking "is this feature effective or not," this project aims to find out **under which conditions** AI-driven prioritization and summarization actually help — for example, depending on email type, inbox size, or how much a user already relies on manual sorting.

## Status

🚧 **Early stage — ideation complete, concept consolidation in progress.**

Three candidate directions came out of our ideation phase and are being narrowed down into the feature set this repo will implement:

| Idea | Description |
|---|---|
| **Email-Based To-Do Board** | Turns action items inside emails into trackable tasks (not started / in progress / done), each linked back to its source email. |
| **Conversational Email Assistant** | Lets users ask natural-language questions about their inbox (e.g. "What do I need to do this week?") and get a deadline-ordered summary with links to source emails. |
| **Priority Inbox** | Surfaces each email's required action, deadline, and reason for its priority, with a suggested processing order the user can rearrange. |

The implemented prototype will connect to a **real email account** (Gmail and/or Outlook, via OAuth) rather than mock data, so the final scope and tech stack are still being finalized.

## Roadmap

1. **Prototype** — connect to a real inbox via OAuth and implement the core priority/summary feature(s) chosen from the three candidate ideas above.
2. **User study** — evaluate the prototype with participants, comparing behavior/performance with and without the assistant (completion time, accuracy, cognitive load, etc.).
3. **Analysis & write-up** — determine under which conditions the assistant actually helps, and present findings.

## Course Context

This repository supports a **Human-Computer Interaction (CSED356)** course project.\
**Prof.** Sungahn Ko \
**Semester** 2026 Fall
