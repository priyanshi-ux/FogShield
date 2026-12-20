from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from sqlalchemy.orm import declarative_base

Base = declarative_base()

class Highway(Base):
    __tablename__ = "highways"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(32), unique=True, index=True, nullable=False)
    name = Column(String(128), nullable=False)
    state = Column(String(64), nullable=False)
    corridor = Column(String(128), nullable=False)
    length_km = Column(Float, nullable=False)
    fog_sensitivity = Column(String(32), nullable=False)
    lat = Column(Float, nullable=False, default=26.8467)
    lon = Column(Float, nullable=False, default=80.9462)
    verification_status = Column(String(32), default="VERIFIED_METADATA")
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class SavedJourney(Base):
    __tablename__ = "saved_journeys"
    id = Column(Integer, primary_key=True, index=True)
    source = Column(String(128), nullable=False)
    destination = Column(String(128), nullable=False)
    travel_date = Column(String(32), nullable=False)
    departure_time = Column(String(16), nullable=False)
    vehicle_category = Column(String(32), nullable=False)
    confidence_level = Column(String(32), nullable=False)
    brief_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    endpoint = Column(String(128), nullable=False)
    method = Column(String(16), nullable=False)
    actor = Column(String(64), default="anonymous")
    status_code = Column(Integer, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
