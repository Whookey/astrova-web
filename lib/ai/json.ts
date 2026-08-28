// Modelin cevabından JSON nesnesini çıkarmak.
//
// Model bazen nesneyi kod çitiyle sarıyor, bazen önüne bir cümle yazıyor,
// bazen de — ölçüldü — nesneyi kapattıktan sonra fazladan bir `}` bırakıyor.
// İlk iki durum kolay; üçüncüsü ilk yazılan geri düşüşü sessizce yenmişti:
// `/\{[\s\S]*\}/` en son süslü paranteze kadar açgözlü eşleşiyor, yani fazlalık
// da içeri giriyor ve ayrıştırma yine başarısız oluyordu. Bir üretim çağrısı
// harcanmış, sipariş bir sonraki süpürgeye kalmış oluyordu.
//
// Doğru cevap, ilk `{` ile onun eşleşen `}` işaretini saymak. Dizelerin içi
// atlanıyor: metin içinde geçen bir süslü parantez ("{" yazan bir cümle) sayacı
// bozmasın.

function extractBalanced(text: string): string | null {
  const start = text.indexOf("{");
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const char = text[i];

    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }

    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }

  return null;
}

/** Cevabı JSON nesnesi olarak okur; okunamıyorsa null. */
export function parseJsonObject(text: string): Record<string, unknown> | null {
  const clean = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(clean) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Aşağıdaki dengeli tarama denenecek.
  }

  const balanced = extractBalanced(clean);
  if (!balanced) return null;

  try {
    return JSON.parse(balanced) as Record<string, unknown>;
  } catch {
    return null;
  }
}
