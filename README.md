# ASTRAEA: Kozmik Odise

Samanyolu’nun dört büyük sarmal koluna yayılan, Three.js, WebXR ve Gemini destekli **ASTRAEA-IX** gemi bilinci ile güçlendirilmiş 3 boyutlu uzay keşif ve macera oyunu.

## Öne Çıkan Özellikler

- **Geniş Samanyolu Haritası (4 Yıldız Diyarı):** `Helios Eşiği`, `Kristal Nebula`, `Kızıl Demirhane` ve `Kadim Çekirdek` diyarları arasında sıçrama portallarından geçerek özgürce yolculuk yap. Her diyar kendine özgü yıldızı, çoklu gezegen sistemleri, halkalı gaz devleri, ayları ve galaktik radarıyla seni karşılar.
- **5 Bölümlük Kozmik Odise:** Orion Kolu’ndan Galaktik Merkez’e uzanan beş bölümlük hikâye akışını tamamla. Bölüm dönüm noktalarında vereceğin **Kaptan Protokolü** kararlarıyla tarayıcı menziline veya gemi hızına kalıcı yükseltmeler kazan.
- **ASTRAEA-IX (Gemini Yapay Zekâ Kaptanı):** Gezegen yörüngelerine girdiğinde, kozmik anıtları taradığında ve yeni diyarlara sıçradığında canlı hikâye yayınları ve astrofizik notları al. Telsizi açarak bulunduğun gezegen, rota veya Samanyolu hakkında doğrudan sohbet et.
- **İki Oyun Modu:**
  - **Keşif Modu:** Düşmansız, huzurlu derin uzay yolculuğu; Kozmik Tarayıcı ile 12 kadim anıtı ve 10 yıldız kalıntısını keşfet.
  - **Savaş Modu:** Ön görüş konisinde beliren düşman filolarıyla çatış, plazma toplarıyla kalkanını koru ve 10 kalıntıyı tamamla.
- **Çoklu Platform Desteği:** Masaüstü klavye/fare, mobil ve tabletler için sanal çoklu dokunmatik kokpit kontrolleri ve uyumlu cihazlarda WebXR desteği.

## Kontroller

### Masaüstü (Klavye & Fare)
| Tuş / Giriş | İşlev |
| --- | --- |
| `W` `A` `S` `D` / Ok Tuşları | Uçuş ve yönlendirme |
| `E` / `C` | Yüksel / Alçal |
| `Shift` | Hiper-İtki |
| `Space` / Sol Tık | Kozmik Tarama (Keşif) · Plazma Ateşi (Savaş) |
| `Q` / Sağ Tık | 180° Hızlı Dönüş |
| `G` | ASTRAEA-IX Gemini Telsizini Aç / Kapat |
| `1` / `2` | Kaptan Protokolü Seçimi |
| `P` / `Esc` | Duraklat |
| `M` / `R` | Sesi Kapat / Yeniden Başlat |

### Dokunmatik Ekran
- **Sol Alt Joystick:** Yönlendirme ve ileri/geri itki
- **Sağ Alt Kokpit Düğmeleri:** `TARA` / `ATEŞ`, `İTKİ`, `180°` dönüş, `YÜKSEL` ve `ALÇAL`
- **Üst Menü:** `AI` düğmesi ile ASTRAEA-IX telsizini açabilir, gamepad simgesi ile dokunmatik kontrolleri istediğin zaman açıp kapatabilirsin.

## Yerel Kurulum ve Çalıştırma

### Gereksinimler
- Node.js 22+
- Gemini API Anahtarı (ASTRAEA-IX canlı anlatım ve sohbet özellikleri için)

### Adımlar

1. Bağımlılıkları yükle:
   ```bash
   npm install
   ```

2. `.env.example` dosyasını `.env` olarak kopyala ve Gemini API anahtarını ekle:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

3. Geliştirme sunucusunu başlat (`http://localhost:3000`):
   ```bash
   npm run dev
   ```
   > Yerelde yalnızca kendi bilgisayarından erişmek istersen `HOST=127.0.0.1 npm run dev` komutunu kullanabilirsin.

4. Üretim derlemesi ve çalıştırma:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Testler ve Doğrulama

```bash
npm run lint
npm test
```
