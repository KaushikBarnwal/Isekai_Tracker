# Isekai Tracker 🗡️

**Isekai Tracker** is a gamified, automated fitness RPG web application that turns your real-life daily steps into an evolving Isekai light novel adventure. With every step you take, your character levels up, battles daily enemy encounters, unlocks milestone achievements, discovers loot, and generates AI-illustrated story chapters.

---

## 🌟 Features

- **Modern RPG SPA (`v3.0+`)**: Built with **React 19, TypeScript, Vite, React Router, and Tailwind CSS v4**, featuring both **Dark Obsidian** and **Light Illuminated Parchment** themes, an in-memory **SWR cache** for instant tab switching, and floating toast notifications.
- **Active Mission System (`v4.0`)**: Morning cron (`/cron/spawn_missions/`) rolls a 55% chance of spawning a regional enemy (`SCOUT`, `ELITE`, or `BOSS`, scaled to your custom `daily_step_goal`) and dispatches a **Brevo** alert email. Hit your step target before midnight for bonus EXP, or take an HP penalty on `current_hp`!
- **Achievement Badges & Trophy Hall (`v4.0`)**: 15 milestone badges across **Streaks**, **Loot**, **Lifetime Steps**, and **Region Exploration** with live progress bars and one-time bonus EXP rewards.
- **Daily Streaks & Step Analytics (`v3.1`)**: Interactive `7D` / `14D` / `30D` step history chart, goal threshold line, and current/best streak tracking.
- **The Armory & Consumables (`v3.2`)**: Tiered loot (`Common` to `Legendary`), instant equip/unequip, search & sort controls, and usable `CONSUMABLE` items that grant 24-hour EXP/Vitality Surge buffs and heal `current_hp`.
- **Hero Customization (`/profile`)**: Customize your hero avatar, character class, daily step goal (`1,000–50,000`), and AI visual prompt DNA (`visual_description` & `ai_seed`).
- **Paginated & Illustrated Chronicles**: Filter by world realm, search chapters, toggle Compact/Full view, and re-roll missing/existing scene art using **🎨 Regenerate Scene**.
- **Google Fit OAuth & Security**: Encrypted OAuth tokens at rest (Fernet), HTTPS enforcement, rate-limited & honeypot-protected auth, and a Django Ninja OpenAPI layer (`/api/docs`).

---

## 🛠️ Tech Stack

### Backend & API
- **Python & Django 6.0**: Core ORM, auth, migrations, and management commands.
- **Django Ninja (`1.8`)**: Typed JSON API (`/api/`) with automatic OpenAPI docs at `/api/docs`.
- **PostgreSQL & WhiteNoise**: Production database and static asset serving on Railway.
- **Google Fit API & OAuth 2.0**: Automated daily step retrieval.
- **Brevo API**: Transactional email alerts for Epic/Legendary loot drops and morning enemy encounters.
- **cron-job.org**: External scheduled triggers hitting `/cron/<command>/?key=<CRON_SECRET_KEY>`.

### AI & Media Pipelines
- **Groq (`qwen/qwen3.8-27b`)**: Memory-chained Isekai chapter writing and dedicated visual scene prompt generation.
- **HuggingFace Inference API (`FLUX.1-schnell`) + Pollinations Fallback**: Scene-first anime illustrations with retry/backoff.
- **Cloudinary CDN**: Cloud storage and optimized delivery for story artwork.

### Frontend (`frontend/`)
- **React 19 + TypeScript + Vite + React Router v7 + Tailwind CSS v4**
- **SWR In-Memory Cache** (`frontend/src/api/client.ts`) with automatic mutation invalidation.

---

## 🚀 Setup & Installation

### Prerequisites
- Python 3.12+
- Node.js 22+
- Google Cloud Console project with the Fitness API enabled
- API Keys: Groq, HuggingFace, Cloudinary, and Brevo

### Local Environment Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/KaushikBarnwal/Isekai_Tracker.git
   cd Isekai_Tracker
   ```

2. **Set up Python virtual environment & install backend dependencies:**
   ```bash
   python -m venv env
   env\Scripts\activate  # macOS/Linux: source env/bin/activate
   pip install -r requirements.txt
   ```

3. **Install frontend dependencies:**
   ```bash
   cd frontend
   npm install
   cd ..
   ```

4. **Configure `.env`:**
   Create a `.env` file in the root directory:
   ```env
   # Django
   SECRET_KEY=your_django_secret_key
   CRON_SECRET_KEY=your_cron_secret_key
   DEBUG=True

   # AI & Media
   GROQ_API_KEY=your_groq_key
   HUGGINGFACE_API_KEY=your_hf_key
   CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
   CLOUDINARY_API_KEY=your_cloudinary_key
   CLOUDINARY_API_SECRET=your_cloudinary_secret_key

   # Email (Brevo)
   BREVO_API_KEY=your_brevo_key
   BREVO_SENDER_EMAIL=your_verified_sender_email

   # Google Fit OAuth
   GOOGLE_CLIENT_ID=your_client_id
   GOOGLE_CLIENT_SECRET=your_client_secret
   ```

5. **Run migrations & seed items:**
   ```bash
   python manage.py migrate
   python manage.py seed_items
   ```

6. **Start development servers:**
   ```bash
   # Terminal 1: Django backend + API
   python manage.py runserver

   # Terminal 2: Vite React frontend
   cd frontend
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## ⏰ Cron Automation Endpoints (`cron-job.org`)

Configure HTTP GET jobs with your `CRON_SECRET_KEY`:
- **Morning Missions (e.g. 7:00 AM)**: `https://<your-domain>/cron/spawn_missions/?key=<CRON_SECRET_KEY>`
- **Midnight Step Sync & Resolution**: `https://<your-domain>/cron/sync_google_fit/?key=<CRON_SECRET_KEY>`
- **Story Drip-Feed (Every 15 min)**: `https://<your-domain>/cron/process_stories/?key=<CRON_SECRET_KEY>`

---

## 📐 Architecture

```mermaid
graph TD
    A["🌅 Morning Cron: spawn_missions"] -->|"55% Encounter"| B["⚔️ DailyMission + Brevo Alert"]
    C["🚶 Player Walks"] --> D["📱 Google Fit API"]
    D --> E["⏰ Midnight Cron: sync_google_fit"]
    E --> F["⚙️ Game Engine: process_daily_steps()"]
    F --> G["📊 EXP + Level Up + Mission Resolution"]
    F --> H["🎲 Loot Roll + 🏆 Achievements"]
    F --> I["📝 PendingStory Queue"]
    H -->|"Epic/Legendary"| J["📧 Brevo Loot Email"]
    I --> K["⏰ Cron: process_stories"]
    K --> L["🤖 Groq LLM (Qwen 27B) + SCENE Prompt"]
    L --> M["🎨 HF FLUX.1-schnell / Pollinations"]
    M --> N["☁️ Cloudinary CDN"]
    N --> O["📖 React SPA (/chronicles, /dashboard, /achievements)"]
```

---

## 🗺️ Future Roadmap

- **Multiplayer Guild System**: Form parties and tackle co-op boss encounters.

---

## 📜 License

This project is licensed under the Apache License 2.0. See the [`LICENSE`](LICENSE) file for details.
