## 챗봇: 개인 학교 API 키로 사용하기 (현재 방식)

별도 서버나 Render 배포가 필요 없습니다. 각 사용자가 POSTECH AI API 키를 발급받아 확장 프로그램의 설정 화면에서 입력합니다.

1. 배포 ZIP을 압축 해제합니다.
2. Chrome `chrome://extensions`에서 개발자 모드 → 압축해제된 확장 프로그램 로드 → `manifest.json`이 있는 폴더를 선택합니다.
3. Outlook을 새로고침하고 AI → 연결 설정 → API 키 설정 열기에서 본인의 키를 저장합니다.
4. Outlook으로 돌아가 질문합니다. 화면에 있는 제목·보낸 사람·미리보기와 대화가 학교 AI로 직접 전송됩니다. 본문 전체 및 첨부파일은 읽지 않습니다.

키는 해당 Chrome 프로필의 확장 프로그램 로컬 저장소에 저장하며 동기화하지 않습니다. 설정에서 삭제/교체할 수 있습니다. 키를 코드, ZIP 또는 GitHub에 넣지 마세요.

개발자가 배포 ZIP을 만들 때: `extension`에서 `npm ci` 후 `npm run zip`. `.output`의 ZIP만 전달하면 팀원은 Node 설치나 빌드를 할 필요가 없습니다.

현재 챗봇은 확장 프로그램에서 학교 AI를 직접 호출하므로 `server/` 실행이 필요 없습니다.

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
