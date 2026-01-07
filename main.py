from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct
from sentence_transformers import SentenceTransformer
import uuid
import os

app = FastAPI()

# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")

# CORS (Optional, but good for local dev if needed)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Qdrant Client (Persist data to disk)
# qdrant_client = QdrantClient(":memory:") # For purely in-memory
# qdrant_client = QdrantClient(path="qdrant_db") 

qdrant_client = QdrantClient(
    host="localhost",
    port=6333
)


COLLECTION_NAME = "notes"

# Initialize Sentence Transformer Model
# Using a small, fast model
model = SentenceTransformer('all-MiniLM-L6-v2')

# Data Models
class Note(BaseModel):
    text: str

class SearchQuery(BaseModel):
    query: str
    limit: int = 5

@app.on_event("startup")
def startup_event():
    # Create collection if it doesn't exist
    collections = qdrant_client.get_collections()
    collection_names = [c.name for c in collections.collections]
    
    if COLLECTION_NAME not in collection_names:
        qdrant_client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=VectorParams(size=384, distance=Distance.COSINE),
        )
        print(f"Collection '{COLLECTION_NAME}' created.")
    else:
        print(f"Collection '{COLLECTION_NAME}' already exists.")

@app.post("/notes/")
async def add_note(note: Note):
    # vectorized text
    embedding = model.encode(note.text).tolist()
    
    # Store in Qdrant
    note_id = str(uuid.uuid4())
    qdrant_client.upsert(
        collection_name=COLLECTION_NAME,
        points=[
            PointStruct(
                id=note_id,
                vector=embedding,
                payload={"text": note.text}
            )
        ]
    )
    return {"status": "success", "id": note_id, "message": "Note added successfully"}

@app.get("/notes/search/")
async def search_notes(q: str, limit: int = 5, min_score: float = 0.6):
    query_vector = model.encode(q).tolist()

    search_result = qdrant_client.query_points(
        collection_name=COLLECTION_NAME,
        query=query_vector,
        limit=limit
    ).points

    results = []
    for hit in search_result:
        if hit.score >= min_score:
            results.append({
                "text": hit.payload["text"],
                "score": hit.score,
                "id": hit.id
            })

    return {
        "query": q,
        "matched": len(results),
        "results": results
    }


@app.get("/")
async def read_index():
    from fastapi.responses import FileResponse
    return FileResponse('static/index.html')


@app.get("/notes/")
async def get_all_notes(limit: int = 50):
    # Scroll through points
    scroll_result, _ = qdrant_client.scroll(
        collection_name=COLLECTION_NAME,
        limit=limit,
        with_payload=True,
        with_vectors=False
    )

    notes = []
    for point in scroll_result:
        notes.append({
            "id": point.id,
            "text": point.payload.get("text")
        })

    return {
        "count": len(notes),
        "notes": notes
    }


from qdrant_client.models import PointIdsList

@app.delete("/notes/{note_id}")
async def delete_note(note_id: str):
    qdrant_client.delete(
        collection_name=COLLECTION_NAME,
        points_selector=PointIdsList(
            points=[note_id]
        )
    )
    return {"message": "Note deleted successfully", "id": note_id}
