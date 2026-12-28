# Life Dua – Alexa Skill

**Life Dua** is a simple Alexa skill that lets you play **Morning** and **Evening Duas** by Omar Hisham and Mufti Menk. It uses high-quality audio and can be integrated into your daily Alexa routines.

> **Changing the skill? Read [MAINTENANCE.md](MAINTENANCE.md) first.** Never edit the Code tab in the Alexa console; it is not connected.

---

## 🗣️ Commands

You can say:
- **"Alexa, open Life Dua"** – to launch the skill
- **"Alexa, ask Life dua to play morning dua"** – to listen to the morning adhkar by Omar Hisham
- **"Alexa, ask Life dua to play evening dua"** – to listen to the evening adhkar by Omar Hisham
- **"Alexa, ask Life Dua to play Mufti Menk morning dua"** – to listen to the morning adhkar by Mufti Menk
- **"Alexa, ask Life Dua to play Mufti Menk evening dua"** – to listen to the evening adhkar by Mufti Menk
- **"Alexa, ask Life Dua to play suratul duha"** – to listen to Suratul Ad-Duha
- **"Alexa, ask Life Dua to play nasfat prayer"** – to listen to the Nasfat prayer book
- **"Pause"** or **"Stop"** – to pause the audio
- **"Resume"** – to continue where you stopped
- **"Repeat"** – to start the current recording again

---

## 🛠️ Developing

Requires Node.js 18+ and yarn 1.

```bash
yarn install
yarn test        # unit tests, voice-model sync check, bundle check
yarn typecheck
yarn build       # writes build/lambda/ (index.js + package.json) for deployment
```

**Layout**

- `src/catalog/duas.ts` – the list of recordings (the single source of truth)
- `src/domain/` – pure logic: understanding what was asked for, what to resume
- `src/handlers/` – one Alexa request handler per concern
- `src/speech/speech.ts` – everything the skill says
- `skill-package/` – store listing (`skill.json`), icons, and the generated voice model
- `docs/` – the public instructions page (GitHub Pages)
- `design/` – design docs and plans

**Adding a dua**

1. Add an entry to `src/catalog/duas.ts` (a new, permanent `id`, title, file name, phrases).
2. Upload the MP3 to the audio bucket under that file name and check its link opens.
3. Run `yarn model` to regenerate the voice model for every locale.
4. Run `yarn test`.
