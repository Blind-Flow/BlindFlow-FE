import type {
  JobHistoryTimelineItemDto,
  JobHistoryTimelineQueryDto,
  SliceDto,
} from "@/types/jobHistory";

// 간단 인메모리 mock 저장소
const events: JobHistoryTimelineItemDto[] = [
  {
    id: 90001,
    eventType: "STATUS_CHANGED",
    jobNo: "JOB-0001",
    changedAt: "2026-03-18T03:10:00.000Z",
    userId: 201,
    changedByName: "조앤",
    fieldName: null,
    oldValue: null,
    newValue: null,
    fromStatus: "PENDING",
    toStatus: "CONFIRMED",
    reasonType: "Delay",
    reasonDetail: "Client confirmed later than expected",
  },
  {
    id: 90002,
    eventType: "CONTENT_CHANGED",
    jobNo: "JOB-0001",
    changedAt: "2026-03-18T04:00:00.000Z",
    userId: 202,
    changedByName: "민수",
    fieldName: "remarks",
    oldValue: "Living room blinds with two windows",
    newValue: "Living room blinds with two windows (updated remarks)",
    fromStatus: null,
    toStatus: null,
    reasonType: null,
    reasonDetail: null,
  },
  {
    id: 90003,
    eventType: "STATUS_CHANGED",
    jobNo: "JOB-0001",
    changedAt: "2026-03-19T05:00:00.000Z",
    userId: 202,
    changedByName: "민수",
    fieldName: null,
    oldValue: null,
    newValue: null,
    fromStatus: "CONFIRMED",
    toStatus: "IN_PROGRESS",
    reasonType: "Update",
    reasonDetail: "Work started",
  },

  {
    id: 90101,
    eventType: "STATUS_CHANGED",
    jobNo: "JOB-0002",
    changedAt: "2026-03-17T01:00:00.000Z",
    userId: 11,
    changedByName: "조앤",
    fieldName: null,
    oldValue: null,
    newValue: null,
    fromStatus: "PENDING",
    toStatus: "CONFIRMED",
    reasonType: null,
    reasonDetail: null,
  },
  {
    id: 90102,
    eventType: "CONTENT_CHANGED",
    jobNo: "JOB-0002",
    changedAt: "2026-03-17T02:30:00.000Z",
    userId: 12,
    changedByName: "하나",
    fieldName: "orderNo",
    oldValue: "ORD-2024-002",
    newValue: "ORD-2024-002-REV1",
    fromStatus: null,
    toStatus: null,
    reasonType: null,
    reasonDetail: null,
  },
  {
    id: 90103,
    eventType: "STATUS_CHANGED",
    jobNo: "JOB-0002",
    changedAt: "2026-03-18T09:15:00.000Z",
    userId: 12,
    changedByName: "하나",
    fieldName: null,
    oldValue: null,
    newValue: null,
    fromStatus: "CONFIRMED",
    toStatus: "COMPLETED",
    reasonType: "Update",
    reasonDetail: "All items completed",
  },
];

function parseSort(sort?: string): { field: string; dir: "asc" | "desc" } {
  const raw = (sort ?? "changedAt,desc").trim();
  const [field = "changedAt", dirRaw = "desc"] = raw.split(",");
  const dir = dirRaw.toLowerCase() === "asc" ? "asc" : "desc";
  return { field, dir };
}

export function getJobHistoryMock(
  params?: JobHistoryTimelineQueryDto
): Promise<SliceDto<JobHistoryTimelineItemDto>> {
  const page = params?.page ?? 0;
  const size = params?.size ?? 20;
  const { field, dir } = parseSort(params?.sort);

  const matchJobNo = (eventJobNo: string, queryJobNo: string): boolean => {
    const eq = eventJobNo.trim() === queryJobNo.trim();
    if (eq) return true;

    // 숫자만 들어오면(예: "1"), JOB-0001 같은 실제 jobNo의 숫자 부분과 매칭
    const qDigits = queryJobNo.match(/\d+/)?.[0];
    const eDigits = eventJobNo.match(/\d+/)?.[0];
    if (!qDigits || !eDigits) return false;

    return String(Number(eDigits)) === String(Number(qDigits));
  };

  const jobFiltered =
    params?.jobNo != null && params.jobNo.trim() !== ""
      ? events.filter((e) => matchJobNo(e.jobNo, params.jobNo!.trim()))
      : events;
  const byFiltered =
    params?.changedBy != null && params.changedBy.trim() !== ""
      ? jobFiltered.filter((e) => e.changedByName.toLowerCase().includes(params.changedBy!.trim().toLowerCase()))
      : jobFiltered;

  const sorted = [...byFiltered].sort((a, b) => {
    let av: string = "";
    let bv: string = "";
    switch (field) {
      case "changedAt":
      default:
        av = a.changedAt;
        bv = b.changedAt;
    }
    const cmp = av.localeCompare(bv, undefined, { numeric: true, sensitivity: "base" });
    return dir === "asc" ? cmp : -cmp;
  });

  const start = page * size;
  const end = start + size;
  const content = sorted.slice(start, end);

  const hasPrevious = start > 0;
  const hasNext = end < sorted.length;
  const response: SliceDto<JobHistoryTimelineItemDto> = {
    content,
    number: page,
    size,
    numberOfElements: content.length,
    first: !hasPrevious,
    last: !hasNext,
    hasNext,
    hasPrevious,
  };

  return Promise.resolve(response);
}

