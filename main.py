import os
import shutil
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ingest import process_and_ingest_file
from query import query_rag

app = FastAPI(
    title="HydRAnGea: RAG Engine API",
    description="FastAPI service for local document ingestion and RAG querying.",
    version="1.0.0"
)

# Enable CORS for React frontend (Vite)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "./temp_uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


class QueryRequest(BaseModel):
    question: str
    top_k: int = 4


@app.get("/")
def health_check():
    return {"status": "ok", "message": "HydRAnGea API is running!"}


@app.post("/ingest-file")
async def ingest_file(file: UploadFile = File(...)):
    """
    Saves uploaded file temporarily, chunks & embeds it via ingest.py,
    and updates ChromaDB dynamically.
    """
    temp_file_path = os.path.join(UPLOAD_DIR, file.filename)
    try:
        # 1. Save uploaded file to temp directory
        with open(temp_file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # 2. Process file & persist new vectors to ChromaDB
        chunks_added = process_and_ingest_file(temp_file_path)

        # 3. Clean up temporary file
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)

        return {
            "status": "success",
            "message": f"Successfully ingested {file.filename} ({chunks_added} chunks added to ChromaDB)."
        }

    except Exception as e:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(e)}")


@app.post("/query")
async def query_endpoint(request: QueryRequest):
    """
    Queries ChromaDB and generates a response using Ollama via query.py.
    """
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    try:
        result = query_rag(question=request.question, top_k=request.top_k)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Query failed: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)