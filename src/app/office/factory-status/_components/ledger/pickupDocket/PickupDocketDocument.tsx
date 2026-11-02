/**
 * Pickup docket PDF(F6) — 이사님 "Delivery/PICK UP Docket" 양식(2026-11-02 샘플)과 같게.
 * Client 1곳 = 한 장(Page). 표가 길면 다음 장으로 이어지고, 행·서명란은 중간에 잘리지 않는다.
 * 이 파일은 @react-pdf/renderer를 정적으로 불러오므로 renderPickupDocketPdf에서만 동적 import한다(장부 화면 번들 제외).
 *
 * 지금 비워 두는 것: Delivery to 주소·전화(Client 연락처는 이사님 자료를 보고 결정 — BE 연결 X, 펜으로 적음).
 * 로고: 세로형 public/company-logo.png(샘플은 가로형 — 원본 받으면 이미지만 교체).
 * 글꼴: 고정 문구 = 내장 Helvetica(한글 없음), 데이터 칸(Customer·표 행) = Noto Sans KR(public/fonts, OFL) —
 *       DETAILS 등에 한글이 섞이면 Helvetica로는 깨지기 때문(2026-11-02). 그리기 전에 registerDocketFonts 필수.
 */
import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

import { formatDocketDate } from "@/lib/factoryStatusLedger/pickupDocket";
import type { PickupDocketGroup } from "@/lib/factoryStatusLedger/pickupDocket";

// 기본 영어 하이픈 규칙은 JOB#·# 같은 코드를 음절로 잘라 하이픈을 끼워 넣는다(IBAS-OZ-BUILD-6-SOL-MON-LEFT).
// 줄바꿈(2026-11-02 렌더링으로 확인, @react-pdf/textkit breakLines·getNodes 기준):
// react-pdf는 콜백이 돌려준 조각 경계에서 줄을 바꾸면 무조건 '-'를 덧붙이고, 공백 조각(trim() === '') 경계만 그냥 바꾼다.
// 조각은 원문을 그대로 이어 붙인 것이어야 한다(글자를 빼면 그 글자가 사라짐).
// - 기본 영어 음절 하이픈(SOL-MON)은 쓰지 않는다.
// - 원래 있는 '-' 뒤에 길이 0인 빈 조각을 끼워 그 자리를 하이픈 덧붙임 없는 줄바꿈 자리로 만든다(IBAS-OZ-BUILD-…).
// - 그래도 칸보다 긴 덩어리(MAX_UNBROKEN자 초과)만 글자 단위로 끊는다 — 그 자리에는 '-'가 붙는다(드문 경우).
// (폭 없는 공백 U+200B는 Helvetica에서 실제 공백으로 찍혀 쓰지 않음.) 전역 설정 — 이 앱에서 react-pdf는 이 문서만 쓴다.
const MAX_UNBROKEN = 20;
Font.registerHyphenationCallback((word) =>
  word.split(/(?<=-)(?=.)/).flatMap((segment, i) => {
    const pieces = segment.length <= MAX_UNBROKEN ? [segment] : (segment.match(/.{1,12}/gu) ?? [segment]);
    return i === 0 ? pieces : ["", ...pieces];
  })
);

/** 데이터 칸 글꼴(한글 포함). 고정 문구는 샘플 모양 그대로 Helvetica */
const DATA_FONT = "NotoSansKR";
let fontsRegisteredFrom: string | null = null;

/**
 * Noto Sans KR 보통·Bold 등록. baseUrl = 글꼴 폴더(브라우저는 `${origin}/fonts`, 테스트는 파일 경로).
 * 파일은 react-pdf가 처음 그릴 때 받는다(각 약 6MB, 이후 브라우저 캐시). 같은 baseUrl이면 다시 등록하지 않는다.
 */
export function registerDocketFonts(baseUrl: string): void {
  if (fontsRegisteredFrom === baseUrl) return;
  Font.register({
    family: DATA_FONT,
    fonts: [
      { src: `${baseUrl}/NotoSansKR-Regular.ttf`, fontWeight: 400 },
      { src: `${baseUrl}/NotoSansKR-Bold.ttf`, fontWeight: 700 },
    ],
  });
  fontsRegisteredFrom = baseUrl;
}

const SUPPLIED_BY = "WORLD BLINDS AUSTRALIA PTY LTD";
const CONTACT_EMAIL = "tony@worldblinds.com.au";
/** 손으로 추가할 빈 줄(샘플 표 아래 빈 칸) — 행이 적으면 이 개수까지 채움 */
const MIN_TABLE_ROWS = 12;
const TRAILING_BLANK_ROWS = 2;

const BORDER = "#1F2937";
const LABEL_BG = "#A3AFBD";

const COLUMNS = [
  { key: "orderDate", label: "Order date", width: "10%", align: "center" },
  { key: "orderNo", label: "JOB N/O", width: "25%", align: "center" },
  { key: "jobNo", label: "#", width: "9.5%", align: "center" },
  { key: "details", label: "Description", width: "35.5%", align: "left" },
  { key: "bayNo", label: "BAY#", width: "8%", align: "center" },
  { key: "pickupDate", label: "PICK UP DATE", width: "12%", align: "center" },
] as const;

type ColumnKey = (typeof COLUMNS)[number]["key"];

const styles = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 36, paddingHorizontal: 30, fontFamily: "Helvetica", fontSize: 9, color: "#111827" },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 10 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 22 },
  logo: { width: 72, height: 72 },

  infoBox: { borderWidth: 1.2, borderColor: BORDER, marginBottom: 12, width: "88%" },
  infoRow: { flexDirection: "row", borderBottomWidth: 0.6, borderBottomColor: BORDER },
  infoRowLast: { flexDirection: "row" },
  infoLabel: {
    width: 78,
    backgroundColor: LABEL_BG,
    borderRightWidth: 0.6,
    borderRightColor: BORDER,
    paddingVertical: 2.5,
    paddingRight: 4,
    textAlign: "right",
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
  },
  infoValue: { flex: 1, paddingVertical: 2.5, paddingHorizontal: 4, fontFamily: "Helvetica-Bold", fontSize: 9.5 },
  infoCustomer: { flex: 1, paddingVertical: 1.5, paddingHorizontal: 4, fontFamily: DATA_FONT, fontWeight: 700, fontSize: 9.5 },
  infoValueSplit: { flex: 1, flexDirection: "row", paddingVertical: 2.5, paddingHorizontal: 4 },
  infoAddress: { flex: 1, fontFamily: "Helvetica-Bold", fontSize: 9.5 },
  infoPhone: { width: "38%", fontFamily: "Helvetica-Bold", fontSize: 9.5 },

  table: { borderWidth: 1.2, borderColor: BORDER },
  headerRow: { flexDirection: "row", backgroundColor: LABEL_BG, borderBottomWidth: 1.2, borderBottomColor: BORDER },
  headerCell: { paddingVertical: 3, paddingHorizontal: 2, fontFamily: "Helvetica-Bold", fontSize: 8, textAlign: "center" },
  row: { flexDirection: "row", borderBottomWidth: 0.6, borderBottomColor: BORDER, minHeight: 18 },
  rowLast: { flexDirection: "row", minHeight: 18 },
  cell: { paddingVertical: 2, paddingHorizontal: 3, fontSize: 8.5, justifyContent: "center" },
  cellText: { fontFamily: DATA_FONT },
  cellDivider: { borderRightWidth: 0.6, borderRightColor: BORDER },
  details: { fontSize: 9.5 },

  signatures: { marginTop: 18 },
  signatureBlock: { flexDirection: "row", marginBottom: 12 },
  signatureParty: { width: 110, fontFamily: "Helvetica-Bold", fontSize: 9.5 },
  signatureLines: { flex: 1, maxWidth: 380 },
  signatureLine: { flexDirection: "row", alignItems: "flex-end", marginBottom: 8 },
  signatureLabel: { width: 70, fontSize: 9 },
  signatureRule: { flex: 1, borderBottomWidth: 0.8, borderBottomColor: BORDER, height: 12 },
  retain: { fontFamily: "Helvetica-Bold", fontSize: 8.5, marginTop: 2 },
  comments: { flexDirection: "row", alignItems: "flex-end", marginTop: 14 },
  commentsLabel: { width: 70, fontFamily: "Helvetica-Bold", fontSize: 9 },
  commentsRule: { flex: 1, borderBottomWidth: 0.8, borderBottomColor: BORDER, height: 12 },
  footer: { marginTop: 22, textAlign: "center" },
  thanks: { fontFamily: "Helvetica-Bold", fontSize: 11, textAlign: "center" },
  enquiries: { fontFamily: "Helvetica-Bold", fontSize: 8, textAlign: "center", marginTop: 2 },
});

function cellValue(key: ColumnKey, row: PickupDocketGroup["rows"][number], pickupDate: string): string {
  switch (key) {
    case "orderDate":
      return formatDocketDate(row.orderDate);
    case "orderNo":
      return row.orderNo;
    case "jobNo":
      return row.jobNo ?? "";
    case "details":
      return row.details ?? "";
    case "bayNo":
      return row.bayNo ?? "";
    case "pickupDate":
      return formatDocketDate(pickupDate);
  }
}

function TableRow({ values, last }: { values: Record<ColumnKey, string> | null; last: boolean }) {
  return (
    <View style={last ? styles.rowLast : styles.row} wrap={false}>
      {COLUMNS.map((col, i) => (
        <View
          key={col.key}
          style={[styles.cell, { width: col.width }, i < COLUMNS.length - 1 ? styles.cellDivider : {}]}
        >
          <Text style={[styles.cellText, { textAlign: col.align }, col.key === "details" ? styles.details : {}]}>
            {values ? values[col.key] : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

function SignatureBlock({ party }: { party: string }) {
  return (
    <View style={styles.signatureBlock}>
      <Text style={styles.signatureParty}>{party}</Text>
      <View style={styles.signatureLines}>
        {["Name", "Signature"].map((label) => (
          <View key={label} style={styles.signatureLine}>
            <Text style={styles.signatureLabel}>{label}</Text>
            <View style={styles.signatureRule} />
          </View>
        ))}
      </View>
    </View>
  );
}

function DocketPage({ group, pickupDate, logoSrc }: { group: PickupDocketGroup; pickupDate: string; logoSrc: string }) {
  const filled = group.rows.map((row) =>
    Object.fromEntries(COLUMNS.map((col) => [col.key, cellValue(col.key, row, pickupDate)])) as Record<ColumnKey, string>
  );
  const blankCount = Math.max(TRAILING_BLANK_ROWS, MIN_TABLE_ROWS - filled.length);
  const lines: (Record<ColumnKey, string> | null)[] = [...filled, ...Array<null>(blankCount).fill(null)];

  return (
    <Page size="A4" style={styles.page}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Delivery/PICK UP Docket</Text>
        <Image src={logoSrc} style={styles.logo} />
      </View>

      <View style={styles.infoBox}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Customer:</Text>
          <Text style={styles.infoCustomer}>{group.customer.toUpperCase()}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Delivery to:</Text>
          {/* 주소 · 전화 — Client 연락처가 정해지면 채운다(지금은 빈칸, 펜으로) */}
          <View style={styles.infoValueSplit}>
            <Text style={styles.infoAddress}> </Text>
            <Text style={styles.infoPhone}> </Text>
          </View>
        </View>
        <View style={styles.infoRowLast}>
          <Text style={styles.infoLabel}>Supplied by:</Text>
          <Text style={styles.infoValue}>{SUPPLIED_BY}</Text>
        </View>
      </View>

      <View style={styles.table}>
        <View style={styles.headerRow} wrap={false}>
          {COLUMNS.map((col, i) => (
            <Text key={col.key} style={[styles.headerCell, { width: col.width }, i < COLUMNS.length - 1 ? styles.cellDivider : {}]}>
              {col.label}
            </Text>
          ))}
        </View>
        {lines.map((values, i) => (
          <TableRow key={i} values={values} last={i === lines.length - 1} />
        ))}
      </View>

      <View wrap={false}>
        <View style={styles.signatures}>
          <SignatureBlock party="Supplied by:" />
          <SignatureBlock party="Received by:" />
        </View>
        <Text style={styles.retain}>Please retain this delivery docket as proof of purchase.</Text>
        <View style={styles.comments}>
          <Text style={styles.commentsLabel}>Comments:</Text>
          <View style={styles.commentsRule} />
        </View>
        <View style={styles.footer}>
          <Text style={styles.thanks}>Thank you for your business!</Text>
          <Text style={styles.enquiries}>
            Should you have any enquiries concerning this Delivery Docket, please contact: {CONTACT_EMAIL}
          </Text>
        </View>
      </View>
    </Page>
  );
}

export function PickupDocketDocument({
  groups,
  pickupDate,
  logoSrc,
}: {
  groups: PickupDocketGroup[];
  /** ISO(yyyy-MM-dd) — 모든 행의 PICK UP DATE */
  pickupDate: string;
  /** 절대 URL(브라우저에서 react-pdf가 fetch) */
  logoSrc: string;
}) {
  return (
    <Document title="Delivery/PICK UP Docket" author="World Blinds Australia">
      {groups.map((group) => (
        <DocketPage key={group.key} group={group} pickupDate={pickupDate} logoSrc={logoSrc} />
      ))}
    </Document>
  );
}
