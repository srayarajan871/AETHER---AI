from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    theme: Optional[str] = Field(None, pattern="^(dark|light)$")
    preferred_language: Optional[str] = Field(None, pattern="^(auto|en|ta|hi|es|fr)$")
    memory_enabled: Optional[bool] = None


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    theme: str
    preferred_language: str
    memory_enabled: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
