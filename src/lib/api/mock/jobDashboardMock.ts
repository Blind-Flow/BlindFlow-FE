import type {
  OfficeJobListRequest,
  JobSummaryResponse,
  JobDetailResponse,
  JobUpdateRequest,
  JobContentUpdateResponse,
  JobStatusUpdateRequest,
  JobStatusUpdateResponse,
} from "@/types/job";
import type { PageResponse } from "@/types/api";

// 간단한 인메모리 mock 저장소
let jobs: JobDetailResponse[] = [
  {
    jobId: 1,
    clientId: 101,
    userId: 11,
    categoryId: 1,
    jobNo: "JOB-0001",
    orderNo: "ORD-2024-001",
    remarks: "Living room blinds with two windows",
    priority: "HIGH",
    pickupType: "Delivery",
    status: "PENDING",
    bayNumber: 1,
    orderAt: new Date().toISOString(),
    confirmAt: null,
    estimateDelivery: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sections: [
      {
        sectionId: 11,
        jobId: 1,
        templateId: 1001,
        sectionName: "Window A",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        items: [
          {
            itemId: 111,
            sectionId: 11,
            itemData: {
              width_mm: 1200,
              height_mm: 1500,
              fabric: "Blackout White",
              control: "Chain",
            },
            status: "IN_PROGRESS",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            steps: [
              {
                stepId: 10001,
                itemId: 111,
                userId: 201,
                workstationId: 301,
                status: "COMPLETED",
                startedAt: new Date().toISOString(),
                completedAt: new Date().toISOString(),
                workerSig: "CUTTING",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 10002,
                itemId: 111,
                userId: 202,
                workstationId: 302,
                status: "IN_PROGRESS",
                startedAt: new Date().toISOString(),
                completedAt: null,
                workerSig: "ASSEMBLY",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 10003,
                itemId: 111,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "QUALITY_CHECK",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 10004,
                itemId: 111,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "PACKING",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
          },
        ],
      },
      {
        sectionId: 12,
        jobId: 1,
        templateId: 1001,
        sectionName: "Window B",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        items: [
          {
            itemId: 121,
            sectionId: 12,
            itemData: {
              width_mm: 900,
              height_mm: 1400,
              fabric: "Sheer Gray",
              control: "Motor",
            },
            status: "PENDING",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            steps: [
              {
                stepId: 11001,
                itemId: 121,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "CUTTING",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 11002,
                itemId: 121,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "ASSEMBLY",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 11003,
                itemId: 121,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "QUALITY_CHECK",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 11004,
                itemId: 121,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "PACKING",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
          },
          {
            itemId: 122,
            sectionId: 12,
            itemData: {
              width_mm: 600,
              height_mm: 1200,
              fabric: "Blackout Gray",
              control: "Chain",
            },
            status: "PENDING",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            steps: [
              {
                stepId: 12001,
                itemId: 122,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "CUTTING",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 12002,
                itemId: 122,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "ASSEMBLY",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 12003,
                itemId: 122,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "QUALITY_CHECK",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                stepId: 12004,
                itemId: 122,
                userId: null,
                workstationId: null,
                status: "PENDING",
                startedAt: null,
                completedAt: null,
                workerSig: "PACKING",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    jobId: 2,
    clientId: 102,
    userId: 12,
    categoryId: 2,
    jobNo: "JOB-0002",
    orderNo: "ORD-2024-002",
    remarks: "Simple mock job without sections",
    priority: "NORMAL",
    pickupType: "Pick-up",
    status: "CONFIRMED",
    bayNumber: 3,
    orderAt: new Date().toISOString(),
    confirmAt: new Date().toISOString(),
    estimateDelivery: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sections: [],
  },
];

function toSummary(j: JobDetailResponse): JobSummaryResponse {
  let totalSteps = 0;
  let completedSteps = 0;
  for (const section of j.sections ?? []) {
    for (const item of section.items ?? []) {
      for (const step of item.steps ?? []) {
        totalSteps += 1;
        if (step.status === "COMPLETED") completedSteps += 1;
      }
    }
  }
  return {
    jobId: j.jobId,
    jobNo: j.jobNo,
    orderNo: j.orderNo ?? null,
    clientId: j.clientId,
    clientName: `Client ${j.clientId}`,
    categoryId: j.categoryId,
    categoryCode: `CAT-${j.categoryId}`,
    categoryName: `Category ${j.categoryId}`,
    priority: j.priority,
    status: j.status,
    bayNumber: j.bayNumber,
    estimateDelivery: j.estimateDelivery,
    orderAt: j.orderAt,
    confirmAt: j.confirmAt ?? null,
    createdAt: j.createdAt,
    totalSteps: totalSteps || undefined,
    completedSteps: completedSteps || undefined,
  };
}

export function getJobsMock(
  params?: OfficeJobListRequest
): Promise<PageResponse<JobSummaryResponse>> {
  // 아주 단순한 필터/페이지네이션만 적용
  let filtered = [...jobs];

  if (params?.status?.length) {
    const set = new Set(params.status);
    filtered = filtered.filter((j) => set.has(j.status));
  }
  if (params?.clientId != null) {
    filtered = filtered.filter((j) => j.clientId === params.clientId);
  }
  if (params?.category != null && params.category !== "") {
    const categoryId = Number(params.category);
    if (!Number.isNaN(categoryId)) {
      filtered = filtered.filter((j) => j.categoryId === categoryId);
    }
  }
  if (params?.priority != null && params.priority !== "") {
    const p = params.priority.toUpperCase();
    filtered = filtered.filter((j) => {
      const jp = (j.priority ?? "").toUpperCase();
      if (p === "HIGH") return jp === "HIGH" || jp === "URGENT";
      return jp === p;
    });
  }
  // Keyword + keywordField (생략 시 기존처럼 전 필드 OR 매칭)
  if (params?.keyword?.trim()) {
    const raw = params.keyword.trim();
    const k = raw.toLowerCase();
    const bayFromPhrase = raw.match(/(?:^|\s)bay\s*(?:no\.?|number\.?|#)?\s*(\d+)/i)?.[1];
    const field = params.keywordField;
    if (field === "jobNo") {
      filtered = filtered.filter((j) => j.jobNo?.toLowerCase().includes(k));
    } else if (field === "orderNo") {
      filtered = filtered.filter(
        (j) => j.orderNo != null && String(j.orderNo).toLowerCase().includes(k)
      );
    } else if (field === "bay") {
      filtered = filtered.filter(
        (j) =>
          j.bayNumber != null &&
          (String(j.bayNumber).toLowerCase().includes(k) ||
            (bayFromPhrase != null && String(j.bayNumber) === bayFromPhrase))
      );
    } else if (field === "clientName") {
      filtered = filtered.filter((j) =>
        `Client ${j.clientId}`.toLowerCase().includes(k)
      );
    } else {
      filtered = filtered.filter((j) => {
        const clientLabel = `Client ${j.clientId}`.toLowerCase();
        const jobOrder =
          j.jobNo?.toLowerCase().includes(k) ||
          (j.orderNo != null && String(j.orderNo).toLowerCase().includes(k));
        const client = clientLabel.includes(k);
        const bay =
          j.bayNumber != null &&
          (String(j.bayNumber).toLowerCase().includes(k) ||
            (bayFromPhrase != null && String(j.bayNumber) === bayFromPhrase));
        return jobOrder || client || bay;
      });
    }
  }

  const priorityOrder = (p: string | undefined): number => {
    const u = (p ?? "").toUpperCase();
    if (u === "HIGH" || u === "URGENT") return 3;
    if (u === "NORMAL") return 2;
    if (u === "LOW") return 1;
    return 0;
  };

  const summaries = filtered.map(toSummary);
  const sortBy = params?.sortBy ?? "priority";
  const sortDir = params?.sortDir ?? "desc";
  const mult = sortDir === "asc" ? 1 : -1;
  summaries.sort((a, b) => {
    if (sortBy === "priority") {
      const ao = priorityOrder(a.priority);
      const bo = priorityOrder(b.priority);
      return (ao - bo) * mult;
    }
    let av: string | number | null = null;
    let bv: string | number | null = null;
    switch (sortBy) {
      case "jobNo":
        av = a.jobNo ?? "";
        bv = b.jobNo ?? "";
        break;
      case "estimateDelivery":
        av = a.estimateDelivery ?? "";
        bv = b.estimateDelivery ?? "";
        break;
      case "orderAt":
        av = a.orderAt ?? "";
        bv = b.orderAt ?? "";
        break;
      case "createdAt":
        av = a.createdAt ?? "";
        bv = b.createdAt ?? "";
        break;
      case "confirmAt":
        av = a.confirmAt ?? "";
        bv = b.confirmAt ?? "";
        break;
      default:
        av = a.createdAt ?? "";
        bv = b.createdAt ?? "";
    }
    const aStr = String(av);
    const bStr = String(bv);
    return aStr.localeCompare(bStr, undefined, { numeric: true }) * mult;
  });

  const page = params?.page ?? 0;
  const size = params?.size ?? 20;
  const start = page * size;
  const end = start + size;
  const content = summaries.slice(start, end);

  const response: PageResponse<JobSummaryResponse> = {
    content,
    totalElements: summaries.length,
    totalPages: Math.ceil(summaries.length / size) || 1,
    size,
    number: page,
    first: page === 0,
    last: end >= summaries.length,
    numberOfElements: content.length,
    empty: content.length === 0,
  };

  return Promise.resolve(response);
}

export function getJobMock(jobId: number): Promise<JobDetailResponse> {
  const job = jobs.find((j) => j.jobId === jobId);
  if (!job) {
    return Promise.reject(new Error("Job not found"));
  }
  return Promise.resolve(job);
}

export function updateJobMock(
  jobId: number,
  body: JobUpdateRequest
): Promise<JobContentUpdateResponse> {
  const idx = jobs.findIndex((j) => j.jobId === jobId);
  if (idx === -1) {
    return Promise.reject(new Error("Job not found"));
  }

  let updatedFieldsCount = 0;
  const current = jobs[idx];

  if (Object.prototype.hasOwnProperty.call(body, "remarks")) {
    current.remarks = body.remarks ?? null;
    updatedFieldsCount += 1;
  }
  if (Object.prototype.hasOwnProperty.call(body, "pickupType")) {
    current.pickupType = body.pickupType ?? null;
    updatedFieldsCount += 1;
  }

  if (body.items) {
    updatedFieldsCount += body.items.length;
  }

  current.updatedAt = new Date().toISOString();
  jobs[idx] = current;

  return Promise.resolve({
    jobId,
    updatedFieldsCount,
  });
}

export function updateJobStatusMock(
  jobId: number,
  body: JobStatusUpdateRequest
): Promise<JobStatusUpdateResponse> {
  const idx = jobs.findIndex((j) => j.jobId === jobId);
  if (idx === -1) {
    return Promise.reject(new Error("Job not found"));
  }

  jobs[idx] = {
    ...jobs[idx],
    status: body.status,
    updatedAt: new Date().toISOString(),
  };

  const response: JobStatusUpdateResponse = {
    jobId,
    status: body.status,
  };

  return Promise.resolve(response);
}

