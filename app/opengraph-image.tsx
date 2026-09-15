import { ImageResponse } from "next/og";

// Sitenin varsayilan paylasim gorseli.
//
// Bu dosya var olmadan once lib/seo/public-seo.ts her sayfaya
// `og:image = /opengraph-image` yaziyordu ve o adres 404 donuyordu: her
// WhatsApp, Instagram ve X paylasimi gorselsiz, dolayisiyla tiklanma orani
// dusuk bir kart olarak cikiyordu. Bir adresin var oldugunu soyleyip
// vermemek, hic soylememekten kotudur.
//
// Adres elle yazilmiyor. Next uretilen gorsele onbellek icin bir saglama eki
// koyuyor (`/opengraph-image-<hash>`), yani dogru adresi yalnizca Next
// biliyor. Dosya tabanli kural sayfa meta verisine kendiliginde islendigi
// icin burada dosyanin var olmasi yetiyor.
export const alt = "Astrova — Doğum haritanı ücretsiz çıkar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "linear-gradient(145deg, #231545, #090913)",
          color: "white",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, color: "#ffdfa0", letterSpacing: 2 }}>
          ASTROVA
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 68, fontWeight: 700, lineHeight: 1.15 }}>
          Doğum haritanı ücretsiz çıkar
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 32, color: "#c9c4e0", lineHeight: 1.4 }}>
          Gezegenlerin, yükselenin ve evlerin — tek ekranda.
        </div>
      </div>
    ),
    { ...size },
  );
}
