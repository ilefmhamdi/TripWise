from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="TripWise AI Service", version="1.0")

class RecommendationRequest(BaseModel):
    budget: float = Field(gt=0)
    month: int = Field(ge=1, le=12)
    days: int = Field(ge=1, le=30)
    travelers: int = Field(ge=1, le=20)
    interests: list[str] = []
    surpriseMe: bool = False

@app.post("/recommend")
def recommend(payload: RecommendationRequest, x_service_key: str | None = Header(default=None)):
    if x_service_key != "local-ai-service-key":
        raise HTTPException(status_code=401, detail="Invalid service key")
    strategies = ["SMART_SAVER", "BALANCED_TRIP", "PREMIUM_ESCAPE"]
    return {
        "plans": [
            {"strategy": strategy, "withinBudget": payload.budget >= 500 * (index + 1), "score": 90 - index * 8}
            for index, strategy in enumerate(strategies)
        ]
    }

@app.post("/optimize")
def optimize(payload: dict, x_service_key: str | None = Header(default=None)):
    if x_service_key != "local-ai-service-key":
        raise HTTPException(status_code=401, detail="Invalid service key")
    return {"optimized": True, "changes": []}

@app.post("/predict-cost")
def predict_cost(payload: dict, x_service_key: str | None = Header(default=None)):
    if x_service_key != "local-ai-service-key":
        raise HTTPException(status_code=401, detail="Invalid service key")
    return {"estimatedCost": payload.get("baseCost", 0), "confidence": 0.75}
