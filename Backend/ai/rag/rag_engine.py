"""
NEXUS RAG Engine
Retrieval Augmented Generation for
Technical Analysis chatbot.

Uses ChromaDB as vector store and
sentence-transformers for embeddings.

The RAG engine:
  1. Loads 5 knowledge documents on startup
  2. Splits them into chunks
  3. Embeds each chunk as a vector
  4. Stores vectors in ChromaDB
  5. On query: embeds query, finds similar chunks
  6. Returns top-K most relevant chunks as context
"""
import os
import logging
import hashlib
from typing import List, Optional
from pathlib import Path

logger = logging.getLogger("nexus.ai.rag")

# ── Paths ──────────────────────────────────────────────────────
RAG_DIR       = Path(__file__).parent
KNOWLEDGE_DIR = RAG_DIR / "knowledge"
CHROMA_DIR    = RAG_DIR / "chroma_db"

# ── Global state ───────────────────────────────────────────────
_collection  = None
_embedder    = None
_initialized = False


def initialize_rag() -> bool:
    """
    Initialize RAG engine.
    Loads knowledge base and builds vector index.
    Called once on server startup.

    Returns True on success.
    """
    global _collection, _embedder, _initialized

    if _initialized:
        return True

    try:
        import chromadb
        from sentence_transformers import SentenceTransformer

        logger.info("Initializing RAG engine...")

        # Load embedding model
        # all-MiniLM-L6-v2 is fast, small, and good quality
        logger.info("Loading sentence-transformers embedding model...")
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
        logger.info("Embedding model loaded")

        # Initialize ChromaDB
        os.makedirs(CHROMA_DIR, exist_ok=True)
        client      = chromadb.PersistentClient(path=str(CHROMA_DIR))
        _collection = client.get_or_create_collection(
            name     = "nexus_indicators",
            metadata = {"hnsw:space": "cosine"},
        )

        # Load and index knowledge documents
        chunks_added = _index_knowledge_base()

        _initialized = True
        logger.info(
            f"RAG engine ready: "
            f"{_collection.count()} chunks indexed, "
            f"{chunks_added} added this session"
        )
        return True

    except Exception as e:
        logger.error(f"RAG initialization failed: {e}")
        return False


def _chunk_document(text: str, chunk_size: int = 500, overlap: int = 50) -> List[str]:
    """
    Split a document into overlapping chunks.

    Chunks at natural break points (code blocks, headings).
    Falls back to character-level splitting.
    """
    chunks = []

    # Split at code blocks first (these should stay together)
    sections = text.split("```")

    current_chunk = ""

    for i, section in enumerate(sections):
        is_code = i % 2 == 1  # Odd sections are code blocks

        if is_code:
            # Keep code blocks together
            code_block = f"```{section}```"
            if len(current_chunk) + len(code_block) < chunk_size * 2:
                current_chunk += "\n" + code_block
            else:
                if current_chunk:
                    chunks.append(current_chunk.strip())
                current_chunk = code_block
        else:
            # Split non-code by paragraphs
            paragraphs = section.split("\n\n")
            for para in paragraphs:
                para = para.strip()
                if not para:
                    continue

                if len(current_chunk) + len(para) > chunk_size:
                    if current_chunk:
                        chunks.append(current_chunk.strip())
                    current_chunk = para
                else:
                    current_chunk += "\n\n" + para if current_chunk else para

    if current_chunk:
        chunks.append(current_chunk.strip())

    # Filter very short chunks
    chunks = [c for c in chunks if len(c) > 50]

    return chunks


def _index_knowledge_base() -> int:
    """
    Load all knowledge files and add to ChromaDB.
    Only adds new chunks (uses content hash for dedup).
    Returns count of new chunks added.
    """
    if not KNOWLEDGE_DIR.exists():
        logger.warning(f"Knowledge directory not found: {KNOWLEDGE_DIR}")
        return 0

    chunks_added = 0
    md_files     = list(KNOWLEDGE_DIR.glob("*.md"))

    logger.info(f"Indexing {len(md_files)} knowledge files...")

    for filepath in md_files:
        try:
            content  = filepath.read_text(encoding="utf-8")
            chunks   = _chunk_document(content)
            filename = filepath.stem

            for i, chunk in enumerate(chunks):
                # Use hash as ID to prevent duplicates
                chunk_id = hashlib.md5(
                    f"{filename}_{chunk[:100]}".encode()
                ).hexdigest()

                # Check if already exists
                existing = _collection.get(ids=[chunk_id])
                if existing["ids"]:
                    continue

                # Embed and add
                embedding = _embedder.encode(chunk).tolist()

                _collection.add(
                    ids        = [chunk_id],
                    embeddings = [embedding],
                    documents  = [chunk],
                    metadatas  = [{
                        "source": filename,
                        "chunk":  i,
                    }],
                )
                chunks_added += 1

            logger.info(f"  {filename}: {len(chunks)} chunks")

        except Exception as e:
            logger.error(f"Failed to index {filepath}: {e}")

    return chunks_added


def retrieve(query: str, n_results: int = 4) -> List[dict]:
    """
    Find the most relevant knowledge chunks for a query.

    Returns list of dicts with:
      content: the chunk text
      source:  which file it came from
      score:   similarity score (lower = more similar in cosine)
    """
    global _collection, _embedder, _initialized

    if not _initialized:
        if not initialize_rag():
            return []

    if _collection.count() == 0:
        return []

    try:
        query_embedding = _embedder.encode(query).tolist()

        results = _collection.query(
            query_embeddings = [query_embedding],
            n_results        = min(n_results, _collection.count()),
            include          = ["documents", "metadatas", "distances"],
        )

        chunks = []
        for doc, meta, dist in zip(
            results["documents"][0],
            results["metadatas"][0],
            results["distances"][0],
        ):
            chunks.append({
                "content":    doc,
                "source":     meta.get("source", "unknown"),
                "similarity": round(1 - float(dist), 4),
            })

        return chunks

    except Exception as e:
        logger.error(f"RAG retrieval failed: {e}")
        return []


def get_rag_status() -> dict:
    """Get RAG system status for admin panel."""
    global _initialized, _collection

    if not _initialized:
        return {
            "status": "not_initialized",
            "chunks": 0,
            "files":  0,
        }

    md_files = list(KNOWLEDGE_DIR.glob("*.md")) if KNOWLEDGE_DIR.exists() else []

    return {
        "status":          "ready",
        "chunks":          _collection.count() if _collection else 0,
        "knowledge_files": len(md_files),
        "files":           [f.name for f in md_files],
        "chroma_dir":      str(CHROMA_DIR),
        "embedder":        "all-MiniLM-L6-v2",
    }


def rebuild_index() -> dict:
    """
    Force rebuild the entire vector index.
    Called when knowledge base is updated.
    """
    global _collection, _initialized

    try:
        import chromadb

        logger.info("Rebuilding RAG index...")
        _initialized = False

        # Delete existing collection
        if _collection:
            client = chromadb.PersistentClient(path=str(CHROMA_DIR))
            try:
                client.delete_collection("nexus_indicators")
            except Exception:
                pass

        _collection = None

        # Re-initialize
        success = initialize_rag()

        return {
            "status": "success" if success else "error",
            "chunks": _collection.count() if _collection else 0,
        }

    except Exception as e:
        logger.error(f"Index rebuild failed: {e}")
        return {"status": "error", "message": str(e)}
