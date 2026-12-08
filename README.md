## 챗봇 설치 및 실행 (403 수정 버전)

학교 API가 Chrome 확장 프로그램의 직접 요청을 거부하므로 각자 컴퓨터의 로컬 중계 서버를 사용합니다. Render는 필요 없습니다.

1. Node.js 22 이상을 설치합니다: https://nodejs.org
2. 배포 ZIP 전체를 압축 해제합니다. 기존 확장 프로그램은 새 `extension` 폴더로 교체하거나 개발자라면 다시 빌드한 `.output/chrome-mv3`를 로드합니다.
3. Windows: `start-windows.bat` 더블클릭. macOS: `start-macos.command` 실행. macOS에서 실행 권한 오류가 있으면 터미널에서 `bash ` 뒤에 해당 파일을 끌어 놓고 Enter를 누릅니다.
4. 최초 실행 시 열리는 `server/.env`의 `OPENAI_API_KEY=` 뒤에 본인의 학교 API 키를 입력하고 저장합니다. Mac은 터미널에서 Enter, Windows는 메모장을 닫으면 진행됩니다.
5. Chrome `chrome://extensions` → 개발자 모드 → 압축해제된 확장 프로그램 로드 → `manifest.json`이 있는 확장 폴더 선택.
6. Outlook 새로고침 → AI → 연결 설정 → 서버 연결 안내 → 연결 확인. 서버 창을 켜둔 채 질문합니다.

기존 브라우저에 입력한 키는 사용하지 않습니다. 연결 안내 화면에서 삭제할 수 있습니다. 키 수정 후에는 서버를 종료하고 다시 실행하세요. `.env`는 공유하거나 GitHub에 올리지 마세요.

메일 제목·보낸 사람·미리보기 및 대화가 본인 컴퓨터의 서버를 거쳐 학교 AI로 전송됩니다. 전체 본문/첨부파일은 읽지 않습니다. 로컬 서버는 `127.0.0.1:8787`에서만 수신합니다.

개발자: `extension`에서 `npm ci`와 `npm run build`. 서버는 별도 패키지 설치 없이 `server`에서 `node --env-file=.env index.mjs`로 실행합니다.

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
