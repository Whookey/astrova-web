"use client";

// Opens the browser's print dialogue, where "Save as PDF" lives on every
// desktop platform. Hidden when printing, so it never appears in the file.
export function PrintButton() {
  return (
    <button className="button report-print-button" type="button" onClick={() => window.print()}>
      PDF olarak kaydet
    </button>
  );
}
