## 061 Multimodal LC1 Backend

FastAPI backend for:
- PDF CRUD metadata in PostgreSQL
- PDF storage in Amazon S3
- Multimodal Q&A over PDFs using LangChain + OpenAI + Unstructured

For AWS deployment on EC2, use the runbook:

- `DEPLOYMENT_AWS_EC2.md`

### Local development (quick start)

1. Create `.env` from `.env.example`
2. Install dependencies with Poetry
3. Run database migrations
4. Start FastAPI

```bash
poetry install
poetry run alembic upgrade head
poetry run uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
