from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.memory import Memory
from app.models.user import User
from app.schemas.memory import MemoryCreate, MemoryResponse, MemoryUpdate

router = APIRouter(prefix="/api/memories", tags=["Long-Term Memory"])


@router.get("", response_model=List[MemoryResponse])
def list_memories(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    memories = (
        db.query(Memory)
        .filter(Memory.user_id == current_user.id)
        .order_by(Memory.updated_at.desc())
        .all()
    )
    return [MemoryResponse.model_validate(m) for m in memories]


@router.post("", response_model=MemoryResponse, status_code=status.HTTP_201_CREATED)
def create_memory(
    payload: MemoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mem = Memory(
        user_id=current_user.id,
        content=payload.content.strip(),
        category=payload.category,
        importance=payload.importance,
    )
    db.add(mem)
    db.commit()
    db.refresh(mem)
    return MemoryResponse.model_validate(mem)


@router.patch("/{memory_id}", response_model=MemoryResponse)
def update_memory(
    memory_id: str,
    payload: MemoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mem = (
        db.query(Memory)
        .filter(Memory.id == memory_id, Memory.user_id == current_user.id)
        .first()
    )
    if not mem:
        raise HTTPException(status_code=404, detail="Memory not found.")

    if payload.content is not None:
        mem.content = payload.content.strip()
    if payload.category is not None:
        mem.category = payload.category
    if payload.importance is not None:
        mem.importance = payload.importance

    db.commit()
    db.refresh(mem)
    return MemoryResponse.model_validate(mem)


@router.delete("/{memory_id}")
def delete_memory(
    memory_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mem = (
        db.query(Memory)
        .filter(Memory.id == memory_id, Memory.user_id == current_user.id)
        .first()
    )
    if not mem:
        raise HTTPException(status_code=404, detail="Memory not found.")
    db.delete(mem)
    db.commit()
    return {"message": "Memory deleted."}
