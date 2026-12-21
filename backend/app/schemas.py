from datetime import date, time
from pydantic import BaseModel, Field, field_validator
from typing import List, Optional

class ConfidenceMeta(BaseModel):
    original_source: str
    last_update: str
    geographic_coverage: str
    forecast_validity: str
    data_availability: str
    uncertainty: str
    model_version: Optional[str] = None
    is_demonstration: bool = True

class JourneyBriefRequest(BaseModel):
    source: str = Field(..., min_length=2, max_length=128)
    destination: str = Field(..., min_length=2, max_length=128)
    travel_date: str = Field(..., min_length=8, max_length=32)
    departure_time: str = Field(..., min_length=3, max_length=16)
    vehicle_category: str = Field(default="passenger_car")
    language: str = Field(default="en")

    @field_validator("travel_date")
    @classmethod
    def check_date(cls, v: str) -> str:
        return date.fromisoformat(v).isoformat()

    @field_validator("departure_time")
    @classmethod
    def check_time(cls, v: str) -> str:
        return time.fromisoformat(v).strftime("%H:%M")

class AssessmentRequest(BaseModel):
    visibility_m: float = Field(..., ge=0, le=10000)
    humidity_pct: float = Field(..., ge=0, le=100)
    wind_speed_kmh: float = Field(..., ge=0, le=200)
    warning_level: str = Field(default="NONE")

class AssistantConversationTurn(BaseModel):
    question: str = Field(..., max_length=300)
    answer: str = Field(..., max_length=2000)
    domain: Optional[str] = Field(default=None, max_length=40)

class AssistantExplainRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=300)
    language: str = Field(default="en")
    conversation: List[AssistantConversationTurn] = Field(default_factory=list, max_length=8)

class AdminImportRequest(BaseModel):
    dataset_name: str
    records_count: int = Field(..., ge=0)
    verification_status: str = Field(default="PRELIMINARY_UNAUDITED")
