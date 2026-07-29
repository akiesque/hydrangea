# query.py
from langchain_core.prompts import ChatPromptTemplate
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma
from langchain_ollama import OllamaLLM

# --- CONFIGURATION (Matches ingest.py) ---
PERSIST_DIR = "./chroma_db"
COLLECTION_NAME = "knowledge_base"
EMBEDDING_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
OLLAMA_MODEL = "llama3.2"  

# 1. Initialize HuggingFace embeddings (same as ingest.py)
embeddings = HuggingFaceEmbeddings(
    model_name=EMBEDDING_MODEL_NAME,
    model_kwargs={'device': 'cpu'}
)

# 2. Connect to local Chroma DB
vectorstore = Chroma(
    persist_directory=PERSIST_DIR,
    embedding_function=embeddings,
    collection_name=COLLECTION_NAME
)

# 3. RAG Prompt Template
RAG_PROMPT_TEMPLATE = """
Answer the question based ONLY on the following retrieved context:

---
{context}
---

Question: {question}

Provide a concise, direct answer. If the context does not contain enough information, state that clearly.
"""

def query_rag(question: str, top_k: int = 4):
    """
    Queries ChromaDB for context and generates an answer via Ollama.
    """
    # Similarity search
    results = vectorstore.similarity_search_with_score(question, k=top_k)

    if not results:
        return {
            "answer": "No relevant documents found in the database.",
            "sources": []
        }

    # Format context and extract source metadata for React UI
    context_text = "\n\n---\n\n".join([doc.page_content for doc, _score in results])
    sources = [
        {
            "source": doc.metadata.get("source", "Unknown"),
            "page_content": doc.page_content
        }
        for doc, _score in results
    ]

    # Format prompt & query Ollama
    prompt_template = ChatPromptTemplate.from_template(RAG_PROMPT_TEMPLATE)
    prompt = prompt_template.format(context=context_text, question=question)

    llm = OllamaLLM(model=OLLAMA_MODEL)
    response_text = llm.invoke(prompt)

    return {
        "answer": response_text,
        "sources": sources
    }