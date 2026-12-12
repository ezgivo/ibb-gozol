# backend/ — FastAPI (Python 3.12+)

`python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`, sonra `.venv/bin/uvicorn main:app --reload`. Şu an yalnızca `/health` var; `/assist`, `/complaints` + `/desk/*`, `/calls` sonraki adımlarda eklenir.
`.env.example` → `.env` olarak kopyalanır; anahtarlar yalnızca `.env`'de veya Render ortam değişkenlerinde durur. Anahtar yoksa mock modda çalışır.
