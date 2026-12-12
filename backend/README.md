# backend/ — FastAPI (Python 3.12+)

`python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`, sonra `.venv/bin/uvicorn main:app --reload`. Uçlar: `/health`, `/assist`, `/complaints`, `/calls`, `/desk/*` (`X-Desk-Pin`), `/iett/{ping,nearby,arrivals,alerts}`, `/routes` (`data/routes.json`).
Durak-hat dizini `data/durak_hat.json`: hatlar değiştiyse `.venv/bin/python iett_index.py`.
`.env.example` → `.env` olarak kopyalanır; anahtarlar yalnızca `.env`'de veya Render ortam değişkenlerinde durur. Anahtar yoksa mock modda çalışır.
