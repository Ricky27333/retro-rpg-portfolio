# Konduri Sumiyonu — Retro 2D RPG Portfolio (Python Full-Stack)

An interactive 16-bit Retro 2D Pixel RPG portfolio built with **Python (FastAPI + SQLite)** on the backend and an **HTML5 Canvas + Vanilla JS** pixel-art RPG engine on the frontend.

## Tech Stack
- **Backend:** Python 3.10+, FastAPI, Uvicorn, Pydantic v2, SQLite (`portfolio.db`)
- **Frontend:** HTML5 Canvas, CSS3 Pixel UI (with CRT scanline toggle), Procedural 16x16 Pixel Sprites, Web Audio API 8-bit SFX
- **Tests:** Pytest + FastAPI `TestClient`

## World Landmarks
Walk around with `WASD` / Arrow Keys (or click anywhere / use Fast Travel) to explore:
- **QIS Town Square** — Bio & Quick Resume dossier
- **byteXL Leaderboard Statue** — Score 6440 | Rank 7 in QIS + Skills Inventory
- **AgriNeX Vertical Farm** — AIoT Vertical Farming project (`https://agrinex.vercel.app/`)
- **Indoor Air Quality Lab** — IoT & Sensor Monitoring project
- **Arduino Radar Station** — Embedded C & Automation radar project
- **Freelance Cafe** — Freelance Cafe Website & Web Dev work
- **Hall of Champions** — 4 competition prizes (UDGHOSH, VESHANA, RISE FUSION 2026, QIS Expo)
- **Pioneer & ECE Guild** — Pioneer Online internship, B.Tech @ QIS, Diploma @ Amrita Sai, AICTE & byteXL certifications
- **Courier Post** — Interactive contact form & guildbook persisted in SQLite

## Run Locally
```powershell
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Open `http://127.0.0.1:8000` in your browser.

## Run Tests
```powershell
pytest -v
```
