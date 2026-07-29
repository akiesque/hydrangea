import os
import glob
from pathlib import Path
from typing import List

from langchain_core.documents import Document
from langchain_community.document_loaders import (
    TextLoader,
    PyPDFLoader,
    UnstructuredMarkdownLoader
)
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma

# --- CONFIGURATION ---
DATA_DIR = "./data"
PERSIST_DIR = "./chroma_db"
COLLECTION_NAME = "knowledge_base"

# Lightweight, highly capable embedding model (runs completely locally on CPU)
EMBEDDING_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"


def load_documents_from_folder(data_dir: str) -> List[Document]:
    """
    Scans the target directory and loads .txt, .md, and .pdf files.
    """
    documents: List[Document] = []
    data_path = Path(data_dir)

    if not data_path.exists():
        print(f"[!] Directory '{data_dir}' does not exist. Creating it now...")
        data_path.mkdir(parents=True, exist_ok=True)
        return documents

    print(f"[*] Scanning '{data_dir}' for documents...")

    # Define supported loaders
    for file_path in data_path.glob("**/*"):
        if file_path.is_file():
            ext = file_path.suffix.lower()
            try:
                if ext == ".txt":
                    loader = TextLoader(str(file_path), encoding="utf-8")
                    documents.extend(loader.load())
                    print(f"    Loaded text file: {file_path.name}")
                elif ext == ".md":
                    # Falls back to TextLoader if unstructured package isn't installed
                    loader = TextLoader(str(file_path), encoding="utf-8")
                    documents.extend(loader.load())
                    print(f"    Loaded markdown file: {file_path.name}")
                elif ext == ".pdf":
                    loader = PyPDFLoader(str(file_path))
                    documents.extend(loader.load())
                    print(f"    Loaded PDF file: {file_path.name}")
            except Exception as e:
                print(f"[!] Failed to load {file_path.name}: {e}")

    print(f"[*] Successfully loaded {len(documents)} document page(s)/file(s).")
    return documents


def chunk_documents(documents: List[Document]) -> List[Document]:
    """
    Splits documents into smaller chunks while attempting to keep paragraphs,
    sentences, and words intact via recursive separators.
    """
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=800,        # Maximum character length per chunk
        chunk_overlap=150,     # Overlap to preserve context between chunk boundaries
        separators=["\n\n", "\n", " ", ""]
    )
    
    chunks = text_splitter.split_documents(documents)
    print(f"[*] Split documents into {len(chunks)} total text chunks.")
    return chunks


def build_vector_store(chunks: List[Document]) -> Chroma:
    """
    Embeds text chunks and persists them into a local ChromaDB instance.
    """
    print(f"[*] Initializing embedding model: {EMBEDDING_MODEL_NAME}...")
    embeddings = HuggingFaceEmbeddings(
        model_name=EMBEDDING_MODEL_NAME,
        model_kwargs={'device': 'cpu'}  # Change to 'cuda' if GPU is available
    )

    print(f"[*] Generating embeddings and saving to '{PERSIST_DIR}'...")
    
    # Instantiate Chroma vector database and index the chunks
    vector_db = Chroma.from_documents(
        documents=chunks,
        embedding=embeddings,
        persist_directory=PERSIST_DIR,
        collection_name=COLLECTION_NAME
    )
    
    print("[✓] Ingestion complete! Vector database successfully created.")
    return vector_db

def load_single_file(file_path: str) -> List[Document]:
    """Loads a single .txt, .md, or .pdf file."""
    path = Path(file_path)
    ext = path.suffix.lower()
    
    if ext == ".txt":
        return TextLoader(str(path), encoding="utf-8").load()
    elif ext == ".md":
        return TextLoader(str(path), encoding="utf-8").load()
    elif ext == ".pdf":
        return PyPDFLoader(str(path)).load()
    else:
        raise ValueError(f"Unsupported file format: {ext}")

def process_and_ingest_file(file_path: str) -> int:
    """
    Called by FastAPI when a document is uploaded. 
    Loads, chunks, and appends the file to the existing ChromaDB collection.
    """
    # 1. Load single document
    docs = load_single_file(file_path)
    if not docs:
        return 0

    # 2. Chunk document
    chunks = chunk_documents(docs)

    # 3. Embed and update existing Chroma DB
    embeddings = HuggingFaceEmbeddings(
        model_name=EMBEDDING_MODEL_NAME,
        model_kwargs={'device': 'cpu'}
    )

    vector_db = Chroma(
        persist_directory=PERSIST_DIR,
        embedding_function=embeddings,
        collection_name=COLLECTION_NAME
    )
    
    # Add new chunks to existing collection
    vector_db.add_documents(chunks)
    return len(chunks)


def main():
    # Step 1: Load raw files from local directory
    raw_docs = load_documents_from_folder(DATA_DIR)
    
    if not raw_docs:
        print(f"[!] No documents found in '{DATA_DIR}'. Place some .md, .txt, or .pdf files there and rerun.")
        return

    # Step 2: Chunk documents into semantic pieces
    chunks = chunk_documents(raw_docs)

    # Step 3: Embed chunks and build Chroma DB
    build_vector_store(chunks)


if __name__ == "__main__":
    main()