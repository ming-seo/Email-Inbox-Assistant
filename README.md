# Email Inbox Assistant

A Chrome extension for **Outlook on the web** that reads the user's recent inbox, finds what each email asks them to do and by when, and turns that into a to-do board, a priority inbox, and an inbox chatbot — so users no longer have to open every email to find out what matters.

Built for **CSED356 (Human-Computer Interaction)** at POSTECH.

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

## Features

All three features run on the user's **real Outlook inbox** and share one analysis per email (priority, reason, summary, and action items with due dates), so they always agree with each other.

| Feature | Where | What it does |
|---|---|---|
| **To-Do Board** | Extension side panel | Action items from emails as tasks (not started / in progress / done), a due-date calendar, manually added tasks, and a separate tab for optional `(선택)` items. Each task opens its source email. |
| **Priority Inbox** | Outlook folder list and side panel | Emails with pending tasks, most urgent first, each with the reason for its priority. Users can reorder the list. |
| **Inbox Chatbot** | Chat button at the bottom right of Outlook | Natural-language questions such as "What do I need to do this week?", answered from the analyzed recent inbox (up to 300 emails). Cited emails link to the original message, and the conversation persists until the user starts a new one. |

Reminders, re-sent notices and reply/forward copies of the same email are merged into one task. Past-due items and plain announcements are kept out of the to-do list and priority inbox.

## How it works

```
Outlook web page ──► Extension service worker ──► Local server (127.0.0.1:8787) ──► POSTECH GenAI
 (content script)     (analysis pipeline, cache,    (holds the API key, relays
                       duplicate merging)             analysis and chat requests)
```

- The content script scrolls the inbox to collect the 300 most recent emails (subject, sender, preview) and re-analyzes an email with its body (up to 8,000 characters) when the user opens it. Bodies are never stored.
- The service worker sends emails to the school AI in batches of 15 and caches the results for 30 days. If the local server is off or a request fails, it falls back to on-device rule-based analysis.
- The school API rejects requests from a browser extension, so a small **local server** on the user's own computer makes the calls. It also keeps the API key out of the browser and is the extension's only network destination. Users register their key from the extension's options page.

## Repository layout

| Path | Contents |
|---|---|
| `extension/` | Chrome extension (WXT, React, TypeScript). `src/features/` holds the three features, `src/adapter/` all Outlook DOM access, `src/background/` the analysis pipeline. |
| `launcher/` | Local server and its management page. |
| `server/` | School AI request modules used by the launcher (`chat.mjs`, `analyze.mjs`). |
| `scripts/package-launcher.py` | Builds the per-OS distribution ZIPs (extension + local server + Node.js runtime). |

## Course Context

This repository supports a **Human-Computer Interaction (CSED356)** course project.\
**Prof.** Sungahn Ko \
**Semester** 2026 Fall

---

## 사용 설명

Outlook 웹(outlook.cloud.microsoft)에서 받은 편지함 최근 메일을 분석해 **해야 할 일과 우선순위**를 정리해 주는 Chrome 확장 프로그램입니다. 분석에는 POSTECH GenAI API를 쓰며, 내 컴퓨터에서 도는 **로컬 서버**를 거쳐 요청합니다.

배포 파일은 GitHub [Releases](https://github.com/ming-seo/Email-Inbox-Assistant/releases)에서 받습니다.

### 주요 기능

| 기능 | 위치 | 하는 일 |
|---|---|---|
| **할 일 보드** | 툴바의 확장 프로그램 아이콘 → 사이드 패널 | 메일 속 할 일을 시작 전 / 진행 중 / 완료로 관리합니다. 캘린더로 기한을 보고, 할 일을 직접 추가할 수 있습니다. `(선택)` 항목은 **선택 사항** 탭에 따로 모입니다. 카드에서 원본 메일로 바로 이동합니다. |
| **우선순위 편지함** | Outlook 왼쪽 폴더 목록, 사이드 패널 탭 | 기한이 남은 할 일이 있는 메일을 급한 순서로 보여 주고, 우선순위를 매긴 이유를 함께 표시합니다. 처리 순서는 직접 바꿀 수 있습니다. |
| **메일 어시스턴트(챗봇)** | Outlook 오른쪽 아래 말풍선 버튼 | "이번 주까지 해야 하는 일이 뭐야?"처럼 물어보면 분석된 최근 메일(최대 300통)을 바탕으로 답합니다. 근거 메일 제목을 누르면 원문으로 이동합니다. 대화는 **새 대화**를 누르기 전까지 유지됩니다. |

같은 공지가 다시 오거나 회신·전달로 여러 번 온 메일은 할 일 하나로 합쳐집니다. 기한이 지났거나 단순 공지인 메일은 할 일·우선순위 편지함에서 빠집니다.

### 설치 방법

준비물: Chrome, 본인의 학교 API 키. Node.js 설치나 `.env` 편집은 필요 없습니다.

1. Releases의 Assets에서 컴퓨터에 맞는 ZIP 하나(`Email-Chatbot-mac-apple-silicon.zip` / `-mac-intel.zip` / `-windows-x64.zip`)를 받아 압축 해제합니다. 폴더 구조는 그대로 둡니다. Source code ZIP은 실행용이 아닙니다.
2. `Start-Chatbot.bat`(Windows) 또는 `Start-Chatbot.command`(Mac)를 실행합니다. 실행 창이 열리면 로컬 서버가 켜진 것입니다.
3. Chrome 주소창에 `chrome://extensions`를 입력하고 오른쪽 위 **개발자 모드**를 켭니다.
4. **압축해제된 확장 프로그램 로드**를 누르고 배포 폴더의 `extension` 폴더를 선택합니다. 이전 버전이 있으면 끕니다.
5. Email Inbox Assistant의 **세부정보 → 확장 프로그램 옵션**을 엽니다. (Outlook 챗봇의 **연결 설정 → 서버 연결 안내**로도 열 수 있습니다.)
6. 학교 API 키를 입력하고 **키 등록**을 누른 뒤 "학교 AI 연결 성공"을 확인합니다. 키는 학교 AI로 실제 확인된 뒤에만 저장됩니다.
7. Outlook을 새로고침합니다.

### 매일 사용

1. 시작 파일을 실행해 로컬 서버를 켭니다. 저장된 키로 바로 시작되므로 키를 다시 넣을 필요가 없습니다. **사용하는 동안 실행 창을 켜 두세요.**
2. Outlook 받은 편지함을 엽니다. 확장 프로그램이 최근 메일을 훑어 분석합니다 (처음에는 시간이 조금 걸립니다).
3. 메일을 열면 본문까지 반영해 그 메일의 할 일을 더 정확하게 다시 분석합니다.

로컬 서버가 꺼져 있으면 챗봇은 쓸 수 없고, 할 일·우선순위는 규칙 기반 분석으로 대신합니다.

### 서버 관리

- 실행 창을 닫으면 서버가 종료됩니다.
- 실행 창에 출력되는 **관리 화면 주소**에서 중지, 저장된 키 삭제, 종료를 할 수 있습니다. 이 주소는 다른 사람과 공유하지 마세요.
- 키는 OS 사용자 설정 폴더의 `HCI Email Assistant/settings.json`에 저장되며 배포 파일·브라우저에는 들어가지 않습니다. 암호화 금고는 아니며 OS 사용자 권한으로 보호됩니다.

### 학교 AI로 보내는 정보

- **메일 분석:** 받은 편지함 메일의 제목·보낸 사람·미리보기, 사용자가 연 메일의 본문(최대 8,000자). 본문은 저장하지 않습니다.
- **챗봇:** 분석된 최근 메일(최대 300통)의 제목·보낸 사람·요약·할 일과 대화 내용. 메일 본문 전체와 첨부파일은 보내지 않습니다.
- 분석 결과와 챗봇 대화 기록은 이 브라우저의 확장 프로그램 저장소에만 남습니다.

