from typing import List, Optional
from pydantic import BaseModel, Field


class ComparisonRequest(BaseModel):
    vehicle_a: str = Field(..., min_length=1)
    vehicle_b: str = Field(..., min_length=1)
    variant_a: Optional[str] = None
    variant_b: Optional[str] = None


class ComparisonSpecRow(BaseModel):
    category: str
    vehicleAValue: str
    vehicleBValue: str
    differs: bool


class RecommendationRequest(BaseModel):
    budget: Optional[str] = None
    family_size: Optional[int] = Field(default=None, ge=1, le=12)
    usage: Optional[str] = None
    priorities: List[str] = []
    models: Optional[List[str]] = None
