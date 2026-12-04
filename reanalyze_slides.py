import os
import sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__))))

from backend.app.db.database import SessionLocal, init_db
from backend.app.db.models import SlideModel, HotspotModel
from backend.app.services.inference_service import inference_engine
from backend.app.services.slide_service import background_analyze_slide

# Ensure DB schema migrations and fresh model weights
init_db()
inference_engine.load_model()

db = SessionLocal()
slides = db.query(SlideModel).all()
for s in slides:
    # Delete old hotspots
    db.query(HotspotModel).filter(HotspotModel.slide_id == s.id).delete()
    db.commit()
    background_analyze_slide(s.id)

print("Re-analysis complete!")
db.close()
