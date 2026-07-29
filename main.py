import os
import shutil
from pathlib import Path
from typing import List, Dict, Any

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from langchain_chroma import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

# --- CONFIGURATION ---
PERSIST_DIR = "./chroma_db"
COLLECTION_NAME = "knowledge_base"
EMBEDDING_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
DATA_DIR = "./data"

app = FastAPI(
    title="HydRAnGea: RAG Engine API",
    description="FastAPI service providing vector similarity search and RAG generation with source citations.",
    version="1.0.0"
)

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production (e.g., http://localhost:5173)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize vector database connection
embeddings = HuggingFaceEmbeddings(
    model_name=EMBEDDING_MODEL_NAME,
    model_kwargs={'device': 'cpu'}
)

vector_db = Chroma(
    persist_directory=PERSIST_DIR,
    collection_name=COLLECTION_NAME,
    embedding_function=embeddings
)

# Initialize LLM (Ensure OPENAI_API_KEY is set in your environment or .env)
llm =ChatOllama(
    model="llama3.2", 
    temperature=0.2
)

# Prompt template instructing the model to rely only on context and cite sources
RAG_PROMPT_TEMPLATE = """
You are a helpful knowledge assistant. Answer the user's question using ONLY the provided context snippets.
If the answer cannot be found in the context, politely state that you do not have enough information to answer.

Context Snippets:
{context}

Question: {question}

Answer with clear structure and cite relevant information when possible:
"""

prompt_template = ChatPromptTemplate.from_template(RAG_PROMPT_TEMPLATE)


# --- REQUEST & RESPONSE SCHEMAS ---
class QueryRequest(BaseModel):
    question: str
    top_k: int = 4

class SourceCitation(BaseModel):
    source: str
    page_content: str
    metadata: Dict[str, Any]

class QueryResponse(BaseModel):
    answer: str
    sources: List[SourceCitation]


# --- HELPER FUNCTIONS ---
def format_docs(docs):
    """Formats retrieved context documents into a clean string for the LLM."""
    return "\n\n---\n\n".join(
        f"[Source: {doc.metadata.get('source', 'Unknown')}]\n{doc.page_content}"
        for doc in docs
    )


# --- API ENDPOINTS ---
@app.get("/")
def health_check():
    return {"status": "ok", "message": "RAG Engine API is running!"}


@app.post("/query", response_model=QueryResponse)
async def query_rag(request: QueryRequest):
    """
    1. Performs similarity search in ChromaDB.
    2. Formats retrieved chunks as context.
    3. Prompts the LLM and returns the complete answer with source citations.
    """
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    # 1. Similarity search
    retrieved_docs = vector_db.similarity_search(
        request.question, 
        k=request.top_k
    )

    if not retrieved_docs:
        return QueryResponse(
            answer="No relevant documents found in the database.",
            sources=[]
        )

    # 2. Format context and prompt
    context_text = format_docs(retrieved_docs)
    chain = prompt_template | llm | StrOutputParser()

    # 3. Generate answer
    response_text = await chain.ainvoke({
        "context": context_text,
        "question": request.question
    })

    # 4. Parse source citations
    citations = [
        SourceCitation(
            source=doc.metadata.get("source", "Unknown"),
            page_content=doc.page_content,
            metadata=doc.metadata
        )
        for doc in retrieved_docs
    ]

    return QueryResponse(answer=response_text, sources=citations)


@app.post("/ingest-file")
async def ingest_file(file: UploadFile = File(...)):
    """
    Accepts raw file uploads, saves them to ./data, and informs the client.
    (Run ingest.py or trigger re-indexing logic to process new uploads).
    """
    os.makedirs(DATA_DIR, exist_ok=True)
    file_path = Path(DATA_DIR) / file.filename

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {
        "status": "success",
        "filename": file.filename,
        "message": f"File saved to '{DATA_DIR}'. Run ingestion pipeline to update vectors."
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)