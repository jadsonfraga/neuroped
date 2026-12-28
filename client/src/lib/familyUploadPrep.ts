/**
 * Prepara o arquivo que a família envia pela Área da família. O servidor
 * aceita até FAMILY_ACCESS_LIMITS.maxUploadBytes (o arquivo vai cifrado numa
 * única linha do banco). Foto de celular costuma passar disso: JPG/PNG acima
 * do limite é reduzida no próprio aparelho para JPEG antes de subir. PDF não
 * é alterado; acima do limite, a família recebe a orientação de entregar na
 * recepção.
 */

export type PreparedUpload =
  | { ok: true; fileName: string; mimeType: string; contentBase64: string; sizeBytes: number }
  | { ok: false; message: string };

const MAX_EDGE_STEPS = [2400, 1800, 1400, 1100];
const QUALITY_STEPS = [0.85, 0.72, 0.6];

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function jpegNameFor(fileName: string): string {
  const base = fileName.replace(/\.[A-Za-z0-9]{1,5}$/, "");
  return `${base || "foto"}.jpg`;
}

async function shrinkImage(file: Blob, maxBytes: number): Promise<Blob | null> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    for (const edge of MAX_EDGE_STEPS) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "white"; // fundo do PNG transparente vira branco no JPEG
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of QUALITY_STEPS) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality),
        );
        if (blob && blob.size <= maxBytes) return blob;
      }
    }
    return null;
  } finally {
    bitmap.close?.();
  }
}

export async function prepareFamilyUpload(file: File, maxBytes: number): Promise<PreparedUpload> {
  const isImage = file.type === "image/jpeg" || file.type === "image/png";
  if (!isImage && file.type !== "application/pdf") {
    return { ok: false, message: "Formato não aceito: envie PDF, JPG ou PNG." };
  }
  let blob: Blob = file;
  let fileName = file.name;
  let mimeType = file.type;
  if (file.size > maxBytes) {
    if (!isImage) {
      return {
        ok: false,
        message: "Este PDF passa de 1 MB, o limite do envio pelo app. Entregue o exame na recepção ou envie uma foto de cada página.",
      };
    }
    const reduced = await shrinkImage(file, maxBytes);
    if (!reduced) {
      return {
        ok: false,
        message: "Não foi possível reduzir esta foto para 1 MB. Tire a foto de novo mais de perto ou entregue na recepção.",
      };
    }
    blob = reduced;
    fileName = jpegNameFor(file.name);
    mimeType = "image/jpeg";
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { ok: true, fileName, mimeType, contentBase64: bytesToBase64(bytes), sizeBytes: bytes.length };
}
