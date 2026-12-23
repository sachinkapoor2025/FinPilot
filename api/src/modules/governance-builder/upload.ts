/** Upload checks: size, extension allow-list and content signature. Files are never parsed. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const startsWith = (data: Uint8Array, bytes: number[]) => bytes.every((b, i) => data[i] === b);
const isText = (data: Uint8Array) => {
  if (data.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
    return true;
  } catch {
    return false;
  }
};
const zip = (d: Uint8Array) => startsWith(d, [0x50, 0x4b, 0x03, 0x04]);

const TYPES: Record<string, { mime: string; matches: (d: Uint8Array) => boolean }> = {
  pdf: { mime: "application/pdf", matches: (d) => startsWith(d, [0x25, 0x50, 0x44, 0x46, 0x2d]) },
  png: { mime: "image/png", matches: (d) => startsWith(d, [0x89, 0x50, 0x4e, 0x47]) },
  jpg: { mime: "image/jpeg", matches: (d) => startsWith(d, [0xff, 0xd8, 0xff]) },
  jpeg: { mime: "image/jpeg", matches: (d) => startsWith(d, [0xff, 0xd8, 0xff]) },
  txt: { mime: "text/plain", matches: isText },
  md: { mime: "text/markdown", matches: isText },
  csv: { mime: "text/csv", matches: isText },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", matches: zip },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", matches: zip },
};

export function checkUpload(name: string, data: Uint8Array) {
  const fileName = (name.split(/[\\/]/).pop() ?? "").replace(/[^A-Za-z0-9._ -]/g, "_").slice(-200);
  const type = TYPES[fileName.split(".").pop()?.toLowerCase() ?? ""];
  if (!data.length) return { error: "File is empty" } as const;
  if (data.length > MAX_UPLOAD_BYTES) return { error: "File is larger than 5 MB" } as const;
  if (!type) return { error: "Allowed types: pdf, png, jpg, txt, md, csv, docx, xlsx" } as const;
  if (!type.matches(data)) return { error: "File content does not match its extension" } as const;
  return { fileName, contentType: type.mime } as const;
}
