from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional

from dependencies import get_db, get_current_user
from models.user import User

router = APIRouter()


class Message(BaseModel):
    role:    str
    content: str


class ChatRequest(BaseModel):
    messages:      List[Message]
    symbol:        Optional[str]   = None
    current_price: Optional[float] = None
    use_rag:       bool = True


class ValidateRequest(BaseModel):
    code: str


@router.post("/chat")
async def chat(
    body:         ChatRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Main chatbot endpoint.
    Sends conversation to GROQ with RAG context.

    The chatbot is specialized ONLY for:
      - Writing Python indicator code for NEXUS
      - Explaining how indicators work
      - Debugging indicator errors
      - Suggesting trading strategy code

    Uses RAG to retrieve relevant indicator examples
    from the knowledge base before responding.
    """
    from ai.rag.groq_chat import chat as groq_chat

    if not body.messages:
        raise HTTPException(
            status_code=400,
            detail="Messages list cannot be empty"
        )

    # Validate message roles
    for msg in body.messages:
        if msg.role not in ["user", "assistant"]:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid message role: {msg.role}"
            )

    # Convert to dict format
    messages = [
        {"role": m.role, "content": m.content}
        for m in body.messages
    ]

    try:
        result = groq_chat(
            messages      = messages,
            symbol        = body.symbol,
            current_price = body.current_price,
            use_rag       = body.use_rag,
        )
        return result

    except ValueError as e:
        raise HTTPException(
            status_code=503,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Chat service error: {str(e)[:100]}"
        )


@router.post("/validate-code")
async def validate_code(
    body:         ValidateRequest,
    current_user: User = Depends(get_current_user),
):
    """
    Validate and fix indicator Python code.
    Returns fixed code with explanation of changes.
    """
    from ai.rag.groq_chat import validate_indicator_code

    if not body.code or len(body.code.strip()) < 5:
        raise HTTPException(
            status_code=400,
            detail="Code cannot be empty"
        )

    if len(body.code) > 5000:
        raise HTTPException(
            status_code=400,
            detail="Code too long (max 5000 characters)"
        )

    result = validate_indicator_code(body.code)

    if result["status"] == "error":
        raise HTTPException(
            status_code=500,
            detail=result.get("message", "Validation failed")
        )

    return result


@router.get("/quick-prompts")
def get_quick_prompts(
    current_user: User = Depends(get_current_user),
):
    """
    Get list of quick prompt suggestions for the chatbot UI.
    These are shown as clickable buttons in the sidebar.
    """
    from ai.rag.groq_chat import get_quick_prompts
    return {"prompts": get_quick_prompts()}


@router.get("/rag-status")
def get_rag_status(
    current_user: User = Depends(get_current_user),
):
    """Get RAG system status and knowledge base info."""
    from ai.rag.rag_engine import get_rag_status
    return get_rag_status()


@router.post("/rebuild-index")
def rebuild_rag_index(
    current_user: User = Depends(get_current_user),
):
    """
    Force rebuild the RAG vector index.
    Use after updating knowledge base files.
    Admin action.
    """
    from ai.rag.rag_engine import rebuild_index
    return rebuild_index()
