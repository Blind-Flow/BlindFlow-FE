// =============================================================================
// 파일 다운로드 공용 — Content-Disposition 파일 이름 읽기, Blob을 로컬 파일로 저장
// =============================================================================

/**
 * `Content-Disposition`에서 파일 이름. `filename*=UTF-8''…`(RFC 5987)를 우선, 없으면 `filename="…"`/`filename=…`.
 * 헤더가 없거나 이름이 없으면 null.
 */
export function filenameFromContentDisposition(header: string | null | undefined): string | null {
  if (!header) return null;
  const extended = /filename\*\s*=\s*([^']*)'[^']*'([^;]+)/i.exec(header);
  if (extended) {
    try {
      return decodeURIComponent(extended[2].trim().replace(/^"|"$/g, '')) || null;
    } catch {
      // 잘못된 % 인코딩이면 아래 일반 filename으로
    }
  }
  const quoted = /filename\s*=\s*"((?:\\.|[^"\\])*)"/i.exec(header);
  if (quoted) return quoted[1].replace(/\\(.)/g, '$1') || null;
  const plain = /filename\s*=\s*([^;]+)/i.exec(header);
  return plain ? plain[1].trim() || null : null;
}

/** 브라우저 다운로드(저장 위치는 브라우저 설정). URL은 클릭 직후 해제. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
