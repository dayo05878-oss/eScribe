from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone

from fonts_data import CURATED_FONTS, LICENSE_INFO


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="FreeType Document Editor API")
api_router = APIRouter(prefix="/api")


# ---------- Models ----------
class DocumentBase(BaseModel):
    title: str = "Untitled document"
    content_html: str = ""
    content_text: str = ""
    font_family: str = "Fraunces"
    font_size: int = 16


class DocumentCreate(DocumentBase):
    pass


class DocumentUpdate(BaseModel):
    title: Optional[str] = None
    content_html: Optional[str] = None
    content_text: Optional[str] = None
    font_family: Optional[str] = None
    font_size: Optional[int] = None


class Document(DocumentBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class DocumentListItem(BaseModel):
    id: str
    title: str
    updated_at: datetime
    created_at: datetime
    font_family: str
    content_preview: str = ""
    word_count: int = 0


class Font(BaseModel):
    family: str
    license: str
    license_name: str
    category: str
    description: str
    ttf: str


class LicenseDetail(BaseModel):
    code: str
    name: str
    description: str
    url: str


# ---------- Documents CRUD ----------
def _to_document(doc: dict) -> Document:
    doc.pop("_id", None)
    return Document(**doc)


def _to_list_item(doc: dict) -> DocumentListItem:
    text = (doc.get("content_text") or "").strip()
    preview = text[:140]
    word_count = len(text.split()) if text else 0
    return DocumentListItem(
        id=doc["id"],
        title=doc.get("title") or "Untitled document",
        updated_at=doc.get("updated_at") or datetime.now(timezone.utc),
        created_at=doc.get("created_at") or datetime.now(timezone.utc),
        font_family=doc.get("font_family") or "Fraunces",
        content_preview=preview,
        word_count=word_count,
    )


@api_router.get("/")
async def root():
    return {"message": "FreeType Document Editor API", "status": "ok"}


@api_router.get("/documents", response_model=List[DocumentListItem])
async def list_documents():
    cursor = db.documents.find({"deleted_at": {"$in": [None, False]}}, {"_id": 0}).sort("updated_at", -1)
    docs = await cursor.to_list(1000)
    return [_to_list_item(d) for d in docs]


@api_router.post("/documents", response_model=Document)
async def create_document(payload: DocumentCreate):
    document = Document(**payload.model_dump())
    doc_dict = document.model_dump()
    doc_dict["deleted_at"] = None
    await db.documents.insert_one(doc_dict.copy())
    return document


@api_router.get("/documents/{document_id}", response_model=Document)
async def get_document(document_id: str):
    doc = await db.documents.find_one(
        {"id": document_id, "deleted_at": {"$in": [None, False]}},
        {"_id": 0},
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return _to_document(doc)


@api_router.put("/documents/{document_id}", response_model=Document)
async def update_document(document_id: str, payload: DocumentUpdate):
    existing = await db.documents.find_one(
        {"id": document_id, "deleted_at": {"$in": [None, False]}},
        {"_id": 0},
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Document not found")

    updates = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    updates["updated_at"] = datetime.now(timezone.utc)

    await db.documents.update_one({"id": document_id}, {"$set": updates})
    existing.update(updates)
    return _to_document(existing)


@api_router.delete("/documents/{document_id}")
async def delete_document(document_id: str):
    # Soft-delete
    result = await db.documents.update_one(
        {"id": document_id, "deleted_at": {"$in": [None, False]}},
        {"$set": {"deleted_at": datetime.now(timezone.utc)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"success": True}


# ---------- Fonts ----------
@api_router.get("/fonts", response_model=List[Font])
async def list_fonts(license: Optional[str] = None, category: Optional[str] = None):
    fonts = CURATED_FONTS
    if license and license.upper() != "ALL":
        fonts = [f for f in fonts if f["license"] == license.upper()]
    if category and category.lower() != "all":
        fonts = [f for f in fonts if f["category"] == category.lower()]
    return [
        Font(
            family=f["family"],
            license=f["license"],
            license_name=LICENSE_INFO[f["license"]]["name"],
            category=f["category"],
            description=f["description"],
            ttf=f["ttf"],
        )
        for f in fonts
    ]


@api_router.get("/fonts/licenses", response_model=List[LicenseDetail])
async def list_licenses():
    return [LicenseDetail(**info) for info in LICENSE_INFO.values()]


@api_router.get("/fonts/search", response_model=List[Font])
async def search_fonts(q: str = ""):
    query = q.strip().lower()
    if not query:
        return await list_fonts()
    matches = [
        f for f in CURATED_FONTS
        if query in f["family"].lower()
        or query in f["category"].lower()
        or query in f["description"].lower()
    ]
    return [
        Font(
            family=f["family"],
            license=f["license"],
            license_name=LICENSE_INFO[f["license"]]["name"],
            category=f["category"],
            description=f["description"],
            ttf=f["ttf"],
        )
        for f in matches
    ]


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
