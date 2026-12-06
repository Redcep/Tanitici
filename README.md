# Mekan Tanıtım (Discord Altyapılı)

Veriler ve medya dosyaları ayrı bir veritabanı olmadan, belirlenmiş bir Discord kanalında tutulur.
Her mekan bir Discord mesajıdır; mesajın ID'si mekanın kimliğidir (`/m/<messageId>`).

## Discord bot kurulumu
1. https://discord.com/developers/applications adresinde yeni uygulama oluşturun.
2. Bot sekmesinde token'ı alın -> `DISCORD_BOT_TOKEN`.
3. OAuth2 > URL Generator: scope `bot`; izinler: View Channel, Send Messages, Attach Files, Read Message History.
4. Oluşturulan davet linkiyle botu sunucunuza ekleyin. Kanalı özel (yalnızca botun ve sizin görebileceğiniz) tutun.
5. Geliştirici Modu'nu açıp kanalın ID'sini kopyalayın -> `DISCORD_CHANNEL_ID`.

## Çalıştırma
```bash
npm install
cp .env.example .env.local   # değerleri doldurun
npm run dev
```
Yönetim paneli: http://localhost:3000/admin
