from apscheduler.schedulers.background import BackgroundScheduler
from app.database import SessionLocal
from app.services import PipelineService
scheduler=BackgroundScheduler(timezone="UTC")
def scheduled_pipeline():
    db=SessionLocal()
    try:PipelineService().run(db)
    except Exception:db.rollback()
    finally:db.close()
def start_scheduler():
    if not scheduler.running:
        scheduler.add_job(scheduled_pipeline,"interval",minutes=1,id="donation-pipeline",replace_existing=True)
        scheduler.start()
