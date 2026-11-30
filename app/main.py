from fastapi import FastAPI

app = FastAPI(
    title="Ask Your Database",
    description="An Agentic Text-to-SQL System",
    version="0.1.0",
)


@app.get("/health")
def health_check():
    return {
        "status": "ok"
    }