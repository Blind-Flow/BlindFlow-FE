# API: Kiosk Workstation 목록

## Endpoint

```http
GET /kiosk/workstations
```

Setup에서 Device code + Access token 입력 후 호출해 드롭다운을 채운다.

## Auth

기존 kiosk API와 동일.

| Header | 필수 | 설명 |
|--------|------|------|
| `X-Kiosk-Device-Code` | Y | Office에서 등록한 기기 코드 |
| `Authorization` | Y | `Bearer <rawDeviceToken>` |

Query 파라미터 없음. 항상 `isActive=true`만 반환.

## Response

공통 래퍼 `BaseResponse` 유지.

```json
{
  "timestamp": "2026-07-13T03:00:00",
  "code": "COMMON200",
  "message": "Request completed successfully.",
  "result": [
    {
      "workstationId": 1,
      "code": "CUT-01",
      "name": "Cutting Bench 1"
    },
    {
      "workstationId": 2,
      "code": "SEW-01",
      "name": "Sewing Bench 1"
    }
  ]
}
```

### `result[]`

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `workstationId` | number | Y | Setup에 저장·이후 queue path에 사용 |
| `code` | string | Y | 동명 구분 / 보조 표시 |
| `name` | string | Y | 드롭다운 표시용 |

- 정렬: `code` 오름차순
- 페이지네이션 없음 (배열 전체)
- 활성 작업대 없으면 `result: []`

## TypeScript

```ts
type KioskWorkstationOption = {
  workstationId: number;
  code: string;
  name: string;
};

type BaseResponse<T> = {
  timestamp: string;
  code: string;
  message: string;
  result: T;
};

// GET /kiosk/workstations
type KioskWorkstationsResponse = BaseResponse<KioskWorkstationOption[]>;
```

## FE 사용

1. Setup에서 Device code + Access token 입력
2. `GET /kiosk/workstations` → Name(+ code) 드롭다운
3. 선택 항목의 `workstationId`를 로컬 credentials에 저장
4. 이후 `/kiosk/workstations/{workstationId}/queue/...` 등 기존과 동일

## 참고

- Office `GET /office/workstations`의 `isActive` / `createdAt`은 포함하지 않음
- 기존 queue path `GET /kiosk/workstations/{workstationId}/queue/...`와 충돌 없음
