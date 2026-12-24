# Shifora

Care that continues after the clinic.

## Layout

- `apps/api`: FastAPI backend, Supabase Postgres, Alembic
- `apps/mobile`: Expo SDK 58 app

See `CLAUDE.md` for the full specification.

## API

```
cd apps/api
.venv\Scripts\activate
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0
```

Checks:

```
ruff check .
ruff format --check .
mypy app tests alembic/env.py
pytest -q
```

## Mobile

Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to the computer's LAN address, for example `http://192.168.1.10:8000`, without `/api/v1`.

```
cd apps/mobile
npx expo start
```

Checks:

```
npx eslint .
npx tsc --noEmit
npx jest
```
