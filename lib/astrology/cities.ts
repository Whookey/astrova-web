// Birth-place options for the chart calculators.
//
// All 81 Turkish provinces, listed in Turkish alphabetical order (ı before i,
// ç after c, ş after s) so a visitor can find their city by scrolling or by
// typing the first letters into the native select.
//
// Coordinates are the provincial centre — the seat district, not the geographic
// centroid, because that is where the hospitals are. Latitude is what matters:
// it drives the ascendant directly. Across Turkey it spans 36.2° (Hatay) to
// 41.7° (Kırklareli), which is enough to move the rising sign by a full sign at
// the same instant. Longitude only shifts local sidereal time, roughly four
// minutes of ascendant motion per degree.
//
// Turkey only, deliberately. The whole pipeline resolves UTC offsets through
// getTurkeyUtcOffsetHours, which models Turkish clock history (EET with EU
// summer time until 8 September 2016, permanent +03:00 after). A city in
// Germany or the Netherlands would silently get Turkish DST rules applied to
// it, and a one-hour error moves the ascendant by about 15° — half a sign. Any
// city added here must come with its own historical offset rules first.

export type CityOption = {
  name: string;
  latitude: number;
  longitude: number;
};

export const cityOptions: CityOption[] = [
  { name: "Adana", latitude: 37.0, longitude: 35.3213 },
  { name: "Adıyaman", latitude: 37.7648, longitude: 38.2786 },
  { name: "Afyonkarahisar", latitude: 38.7507, longitude: 30.5567 },
  { name: "Ağrı", latitude: 39.7191, longitude: 43.0503 },
  { name: "Aksaray", latitude: 38.3687, longitude: 34.037 },
  { name: "Amasya", latitude: 40.6499, longitude: 35.8353 },
  { name: "Ankara", latitude: 39.9334, longitude: 32.8597 },
  { name: "Antalya", latitude: 36.8969, longitude: 30.7133 },
  { name: "Ardahan", latitude: 41.1105, longitude: 42.7022 },
  { name: "Artvin", latitude: 41.1828, longitude: 41.8183 },
  { name: "Aydın", latitude: 37.856, longitude: 27.8416 },
  { name: "Balıkesir", latitude: 39.6484, longitude: 27.8826 },
  { name: "Bartın", latitude: 41.6344, longitude: 32.3375 },
  { name: "Batman", latitude: 37.8812, longitude: 41.1351 },
  { name: "Bayburt", latitude: 40.2552, longitude: 40.2249 },
  { name: "Bilecik", latitude: 40.1451, longitude: 29.9799 },
  { name: "Bingöl", latitude: 38.8845, longitude: 40.4967 },
  { name: "Bitlis", latitude: 38.4006, longitude: 42.1095 },
  { name: "Bolu", latitude: 40.735, longitude: 31.6061 },
  { name: "Burdur", latitude: 37.7203, longitude: 30.2908 },
  { name: "Bursa", latitude: 40.1826, longitude: 29.0665 },
  { name: "Çanakkale", latitude: 40.1553, longitude: 26.4142 },
  { name: "Çankırı", latitude: 40.6013, longitude: 33.6134 },
  { name: "Çorum", latitude: 40.5506, longitude: 34.9556 },
  { name: "Denizli", latitude: 37.7765, longitude: 29.0864 },
  { name: "Diyarbakır", latitude: 37.9144, longitude: 40.2306 },
  { name: "Düzce", latitude: 40.8438, longitude: 31.1565 },
  { name: "Edirne", latitude: 41.6818, longitude: 26.5623 },
  { name: "Elazığ", latitude: 38.681, longitude: 39.2264 },
  { name: "Erzincan", latitude: 39.75, longitude: 39.5 },
  { name: "Erzurum", latitude: 39.9, longitude: 41.27 },
  { name: "Eskişehir", latitude: 39.7767, longitude: 30.5206 },
  { name: "Gaziantep", latitude: 37.0662, longitude: 37.3833 },
  { name: "Giresun", latitude: 40.9128, longitude: 38.3895 },
  { name: "Gümüşhane", latitude: 40.4386, longitude: 39.5086 },
  { name: "Hakkâri", latitude: 37.5744, longitude: 43.7408 },
  { name: "Hatay", latitude: 36.2028, longitude: 36.16 },
  { name: "Iğdır", latitude: 39.888, longitude: 44.0048 },
  { name: "Isparta", latitude: 37.7648, longitude: 30.5566 },
  { name: "İstanbul", latitude: 41.0082, longitude: 28.9784 },
  { name: "İzmir", latitude: 38.4237, longitude: 27.1428 },
  { name: "Kahramanmaraş", latitude: 37.5858, longitude: 36.9371 },
  { name: "Karabük", latitude: 41.2061, longitude: 32.6204 },
  { name: "Karaman", latitude: 37.1759, longitude: 33.2287 },
  { name: "Kars", latitude: 40.6013, longitude: 43.0975 },
  { name: "Kastamonu", latitude: 41.3887, longitude: 33.7827 },
  { name: "Kayseri", latitude: 38.7312, longitude: 35.4787 },
  { name: "Kırıkkale", latitude: 39.8468, longitude: 33.5153 },
  { name: "Kırklareli", latitude: 41.7333, longitude: 27.2167 },
  { name: "Kırşehir", latitude: 39.1425, longitude: 34.1709 },
  { name: "Kilis", latitude: 36.7184, longitude: 37.1212 },
  { name: "Kocaeli", latitude: 40.8533, longitude: 29.8815 },
  { name: "Konya", latitude: 37.8746, longitude: 32.4932 },
  { name: "Kütahya", latitude: 39.4167, longitude: 29.9833 },
  { name: "Malatya", latitude: 38.3552, longitude: 38.3095 },
  { name: "Manisa", latitude: 38.6191, longitude: 27.4289 },
  { name: "Mardin", latitude: 37.3212, longitude: 40.7245 },
  { name: "Mersin", latitude: 36.8121, longitude: 34.6415 },
  { name: "Muğla", latitude: 37.2153, longitude: 28.3636 },
  { name: "Muş", latitude: 38.7432, longitude: 41.5064 },
  { name: "Nevşehir", latitude: 38.6939, longitude: 34.6857 },
  { name: "Niğde", latitude: 37.9667, longitude: 34.6833 },
  { name: "Ordu", latitude: 40.9839, longitude: 37.8764 },
  { name: "Osmaniye", latitude: 37.0742, longitude: 36.2464 },
  { name: "Rize", latitude: 41.0201, longitude: 40.5234 },
  { name: "Sakarya", latitude: 40.7569, longitude: 30.3781 },
  { name: "Samsun", latitude: 41.2867, longitude: 36.33 },
  { name: "Siirt", latitude: 37.9333, longitude: 41.95 },
  { name: "Sinop", latitude: 42.0231, longitude: 35.1531 },
  { name: "Sivas", latitude: 39.7477, longitude: 37.0179 },
  { name: "Şanlıurfa", latitude: 37.1591, longitude: 38.7969 },
  { name: "Şırnak", latitude: 37.5164, longitude: 42.4611 },
  { name: "Tekirdağ", latitude: 40.9833, longitude: 27.5167 },
  { name: "Tokat", latitude: 40.3167, longitude: 36.55 },
  { name: "Trabzon", latitude: 41.0027, longitude: 39.7168 },
  { name: "Tunceli", latitude: 39.1079, longitude: 39.5401 },
  { name: "Uşak", latitude: 38.6823, longitude: 29.4082 },
  { name: "Van", latitude: 38.4891, longitude: 43.4089 },
  { name: "Yalova", latitude: 40.65, longitude: 29.2667 },
  { name: "Yozgat", latitude: 39.8181, longitude: 34.8147 },
  { name: "Zonguldak", latitude: 41.4564, longitude: 31.7987 },
];

// The list is alphabetical, so index 0 is Adana. Roughly a fifth of the country
// is born in İstanbul, so that is the default the form opens on.
export const DEFAULT_CITY_NAME = "İstanbul";

export function findCity(name: string): CityOption {
  return (
    cityOptions.find((city) => city.name === name) ??
    cityOptions.find((city) => city.name === DEFAULT_CITY_NAME) ??
    cityOptions[0]
  );
}
