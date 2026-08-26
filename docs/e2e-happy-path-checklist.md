# BlindFlow E2E Happy Path Checklist

## 세션 정보


| 항목          | 내용                 |
| ----------- | ------------------ |
| 날짜          |                    |
| 참석자         |                    |
| 환경          | staging / prod     |
| 테스트 Job No. |                    |
| pickupType  | Pick up / Delivery |


**전제:** Settings(Templates, Staff, Clients, Equipment, Categories/Fabrics)는 이미 준비됨  
**목표:** Job 1건이 Office 입력 → Kiosk 처리 → Client/Pickup → Archive까지 이어지는지 확인  
**Issues:** 전용 시나리오 없음. 진행 중 질문 나오면 그때 확인

**결과 값:** Pass / Fail / Skip / N/A

---

## 참고: Job 상태 (Happy path만)


| 구간    | Job status                               | Office 큐                       | Client               |
| ----- | ---------------------------------------- | ------------------------------ | -------------------- |
| 생산    | pending → in_progress → ready_for_review | Pending / In Progress / Review | —                    |
| 마감·청구 | ready_for_invoice → **invoiced**         | Invoice → **Pickup**           | invoiced부터 pickup 제안 |
| 픽업 실행 | pickup_scheduled → in_transit → shipped  | **Handoff**                    | pickup_scheduled 이후  |
| 종료    | shipped                                  | **Archive** (shipped)          | shipped              |


*이번 세션에서 안 탐: hold, cancelled, remake, ad-hoc pickup*

**D/E 경계:** D는 `invoiced` + Pickup queue까지 / E는 Client pickup 제안부터

---

## 체크리스트


| #   | 구간       | 확인 포인트                                                      | 결과  | 이슈  | 개선  | 비고            |
| --- | -------- | ----------------------------------------------------------- | --- | --- | --- | ------------- |
| A-1 | Settings | Job 생성에 쓸 Client / Template / Category / Fabric이 선택 목록에 보인다 |     |     |     |               |
| A-2 | Settings | Kiosk에 쓸 Worker / Workstation / 디바이스가 살아 있다                 |     |     |     |               |
| B-1 | Jobs     | New Job로 잡 1건 생성된다                                          |     |     |     |               |
| B-2 | Jobs     | Job detail에 공장에 공유될 핵심 정보(스펙/아이템, 파일·cutting 등)가 있다         |     |     |     |               |
| B-3 | Jobs     | Active list에 보이고, Kiosk에서 작업 가능한 상태다                        |     |     |     |               |
| C-1 | Kiosk    | Setup/세션 후 Tasks에서 해당 잡을 찾을 수 있다                            |     |     |     |               |
| C-2 | Kiosk    | 작업에 필요한 정보가 보인다                                             |     |     |     | 불필요 UI는 아래 메모 |
| C-3 | Kiosk    | Step start → complete가 된다                                   |     |     |     |               |
| C-4 | Kiosk    | (나오면) Issue 보고 → Office 반영 — 없으면 Skip                       |     |     |     |               |
| D-1 | Jobs     | Job detail / Active list에서 Kiosk 작업이 반영됐다 (status, step 완료) |     |     |     |               |
| D-2 | Jobs     | Review 구간 확인 — `ready_for_review` 상태·Review queue에 보임       |     |     |     |               |
| D-3 | Jobs     | Invoice 구간까지 진행 — `ready_for_invoice` → `invoiced`          |     |     |     |               |
| D-4 | Jobs     | Pickup queue에 잡이 보인다 (`invoiced`, Client pickup 대기)         |     |     |     |               |
| E-1 | Pickup   | **Client:** invoiced 상태에서 pickup 일정 제안                      |     |     |     |               |
| E-2 | Pickup   | **Office:** pickup request 확인·확정 → job `pickup_scheduled`   |     |     |     |               |
| E-3 | Pickup   | **Handoff queue:** docket 내용 확인 + handoff(서명) 완료            |     |     |     |               |
| E-4 | Pickup   | **(Delivery만)** step 2 handoff까지 완료                         |     |     |     | Pick up이면 N/A |
| E-5 | Pickup   | Job `shipped` 전환 확인 (`in_transit` 포함 여부 함께 확인)              |     |     |     |               |
| E-6 | Pickup   | **Archive:** Active에서 사라지고, Archive(shipped)에서 조회됨          |     |     |     |               |


---

## Kiosk UX 메모

> C 구간에서 느낀 점(불필요 UI, 찾기 어려움, 워딩 등)을 자유롭게 적기

- 

---

## 세션 요약


| 항목            | 내용  |
| ------------- | --- |
| Pass          |     |
| Fail          |     |
| Skip / N/A    |     |
| Blocker TOP 3 |     |
| 개선 아이디어 TOP 3 |     |
| 다음 액션         |     |


