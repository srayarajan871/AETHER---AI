import re
from typing import List, Tuple

from sqlalchemy.orm import Session

from app.models.memory import Memory

# Patterns that indicate durable user preferences, identity facts, or goals
_EXTRACTION_RULES: List[Tuple[re.Pattern, str, float]] = [
    (re.compile(r"(?i)\b(?:my name is|i am|call me)\s+([A-Z][a-zA-Z\s]{1,40})"), "fact", 0.9),
    (re.compile(r"(?i)\b(?:i prefer|i like|i love|my favorite|please always|always respond)\s+(.{4,140})"), "preference", 0.85),
    (re.compile(r"(?i)\b(?:i work on|i am building|my project is|working on)\s+(.{4,140})"), "project", 0.8),
    (re.compile(r"(?i)\b(?:my goal is|i want to learn|i am preparing for)\s+(.{4,140})"), "goal", 0.8),
    (re.compile(r"(?i)\b(?:remember that|keep in mind that|note that)\s+(.{4,180})"), "general", 0.9),
]


def extract_candidate_memories(user_message: str) -> List[Tuple[str, str, float]]:
    """
    Extract durable, non-trivial facts or preferences from a user message.
    Avoids blindly storing every conversational turn.
    """
    text = user_message.strip()
    if len(text) < 8 or text.endswith("?"):
        return []

    candidates: List[Tuple[str, str, float]] = []
    for pattern, category, importance in _EXTRACTION_RULES:
        match = pattern.search(text)
        if match:
            extracted = match.group(0).strip().rstrip(".")
            if 6 <= len(extracted) <= 240:
                candidates.append((extracted, category, importance))
    return candidates


def save_extracted_memories(
    db: Session,
    user_id: str,
    user_message: str,
    conversation_id: str,
    memory_enabled: bool = True,
) -> List[Memory]:
    """Persist extracted memories if enabled and not already stored."""
    if not memory_enabled:
        return []

    candidates = extract_candidate_memories(user_message)
    if not candidates:
        return []

    existing = db.query(Memory).filter(Memory.user_id == user_id).all()
    existing_lower = {m.content.lower() for m in existing}

    created: List[Memory] = []
    for content, category, importance in candidates:
        if content.lower() in existing_lower:
            continue
        mem = Memory(
            user_id=user_id,
            content=content,
            category=category,
            importance=importance,
            source_conversation_id=conversation_id,
        )
        db.add(mem)
        created.append(mem)
        existing_lower.add(content.lower())

    if created:
        db.commit()
        for m in created:
            db.refresh(m)
    return created


def retrieve_relevant_memories(
    db: Session,
    user_id: str,
    query: str,
    memory_enabled: bool = True,
    limit: int = 6,
) -> List[Memory]:
    """Retrieve user-specific memories ranked by keyword overlap and importance."""
    if not memory_enabled:
        return []

    memories = db.query(Memory).filter(Memory.user_id == user_id).all()
    if not memories:
        return []

    query_tokens = set(re.findall(r"[a-z0-9]+", query.lower()))

    def score(mem: Memory) -> float:
        mem_tokens = set(re.findall(r"[a-z0-9]+", mem.content.lower()))
        overlap = len(query_tokens & mem_tokens)
        return overlap * 1.5 + mem.importance

    ranked = sorted(memories, key=score, reverse=True)
    return ranked[:limit]
