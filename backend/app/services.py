import html
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.agents import ExpiryDetectionAgent, FoodBankDiscoveryAgent, InventoryAgent, LogisticsAgent, MatchingAgent
from app.config import settings
from app.llm_email import LLMEmailService
from app.models import AgentRun, DonationAllocation, DonationRecommendation, DonationRequest, EmailItem, EmailLog, FoodBank, FoodBankResponse, Inventory, Notification, PickupSchedule, User
from app.schemas import SimulatedReply


class PipelineService:
    """Creates recommendations, notifications, and simulated expiry-alert emails."""
    def run(self, db: Session, owner_id: int | None = None, send_alerts: bool = True) -> int:
        query = select(Inventory).options(joinedload(Inventory.owner))
        if owner_id:
            query = query.where(Inventory.owner_id == owner_id)
        candidates = InventoryAgent().candidates(list(db.scalars(query).unique()), settings.expiry_days_threshold)
        banks = list(db.scalars(select(FoodBank)))
        created = 0
        run = AgentRun(owner_id=owner_id, status="running", summary="Inventory monitoring started")
        db.add(run)
        for candidate in ExpiryDetectionAgent().prioritize(candidates):
            item = candidate.inventory
            recommendation = db.scalar(select(DonationRecommendation).where(DonationRecommendation.inventory_id == item.id, DonationRecommendation.status == "pending"))
            if not recommendation:
                match = MatchingAgent().best(FoodBankDiscoveryAgent().nearby(item, banks), candidate.urgency)
                if not match:
                    continue
                bank, distance, score = match
                recommendation = DonationRecommendation(inventory_id=item.id, food_bank_id=bank.id, distance_km=distance, score=score)
                db.add(recommendation)
                db.flush()
                when, summary = LogisticsAgent().schedule(item, bank, distance)
                db.add(PickupSchedule(recommendation_id=recommendation.id, scheduled_for=when, summary=summary))
                created += 1
            if send_alerts and not db.scalar(select(Notification).where(Notification.owner_id == item.owner_id, Notification.inventory_id == item.id, Notification.kind == "expiry_alert", Notification.message.contains(f"expires {item.expiry_date}"))):
                db.add(Notification(owner_id=item.owner_id, inventory_id=item.id, kind="expiry_alert", message=f"{item.item_name}: {item.quantity} available, expires {item.expiry_date}. Review donation recommendations."))
                subject, body = LLMEmailService().expiry_alert(item.owner.store_name or item.owner.name, item.owner.name, [item])
                EmailSimulationService().create_expiry_alert(db, recommendation_id=recommendation.id, owner=item.owner, subject=subject, body=body, item=item)
        run.status = "completed"
        run.summary = f"Created {created} recommendation(s) and generated simulated expiry alerts"
        db.commit()
        return created


class EmailSimulationService:
    """Database-backed inbox used for the hackathon demo. No external mail is contacted."""
    def create_outgoing(self, db: Session, *, recommendation_id: int, sender: User, food_bank: FoodBank, subject: str, body: str, items: list[tuple[Inventory, int]]) -> EmailLog:
        message = EmailLog(
            recommendation_id=recommendation_id,
            thread_id=str(uuid4()),
            direction="OUTGOING",
            sender_name=sender.store_name or sender.name,
            sender_email=sender.email,
            recipient_name=food_bank.name,
            recipient_email=food_bank.email,
            recipient_type="FOOD_BANK",
            recipient=food_bank.email,
            subject=subject,
            body=body,
            status="AWAITING_REPLY",
        )
        db.add(message)
        db.flush()
        for item, quantity in items:
            db.add(EmailItem(email_id=message.id, inventory_id=item.id, item_name=item.item_name, available_quantity=quantity))
        return message

    def create_expiry_alert(self, db: Session, *, recommendation_id: int, owner: User, subject: str, body: str, item: Inventory) -> EmailLog:
        """Store an AI-generated expiry alert in the owner's simulated inbox."""
        message = EmailLog(
            recommendation_id=recommendation_id,
            thread_id=str(uuid4()),
            direction="OUTGOING",
            sender_name="Waste-Hunter AI",
            sender_email="alerts@waste-hunter.local",
            recipient_name=owner.store_name or owner.name,
            recipient_email=owner.email,
            recipient_type="STORE",
            recipient=owner.email,
            subject=subject,
            body=body,
            status="GENERATED",
        )
        db.add(message)
        db.flush()
        db.add(EmailItem(email_id=message.id, inventory_id=item.id, item_name=item.item_name, available_quantity=item.quantity))
        return message

    def list_for_owner(self, db: Session, owner_id: int) -> list[EmailLog]:
        return list(db.scalars(select(EmailLog).join(DonationRecommendation, EmailLog.recommendation_id == DonationRecommendation.id).join(Inventory).where(Inventory.owner_id == owner_id).order_by(EmailLog.generated_at.desc(), EmailLog.created_at.desc(), EmailLog.id.desc())))

    def get_for_owner(self, db: Session, email_id: int, owner_id: int) -> EmailLog:
        message = db.scalar(select(EmailLog).options(joinedload(EmailLog.items)).join(DonationRecommendation, EmailLog.recommendation_id == DonationRecommendation.id).join(Inventory).where(EmailLog.id == email_id, Inventory.owner_id == owner_id))
        if not message:
            raise HTTPException(404, "Email not found")
        return message

    def thread_for_owner(self, db: Session, message: EmailLog, owner_id: int) -> list[EmailLog]:
        return list(db.scalars(select(EmailLog).join(DonationRecommendation, EmailLog.recommendation_id == DonationRecommendation.id).join(Inventory).where(EmailLog.thread_id == message.thread_id, Inventory.owner_id == owner_id).order_by(EmailLog.generated_at.asc(), EmailLog.created_at.asc(), EmailLog.id.asc())))

    def simulate_reply(self, db: Session, email_id: int, owner: User, data: SimulatedReply) -> EmailLog:
        original = self.get_for_owner(db, email_id, owner.id)
        if original.direction != "OUTGOING" or original.recipient_type != "FOOD_BANK" or original.status != "AWAITING_REPLY":
            raise HTTPException(409, "This email is not awaiting a food bank reply")
        requested_quantities = {item.inventory_id: item.requested_quantity for item in data.items}
        if len(requested_quantities) != len(data.items):
            raise HTTPException(422, "Each donated item can be requested only once")
        offered = {item.inventory_id: item for item in original.items}
        if set(requested_quantities) != set(offered):
            raise HTTPException(422, "Reply items must match the original donation")
        for inventory_id, quantity in requested_quantities.items():
            if quantity < 0 or quantity > offered[inventory_id].available_quantity:
                raise HTTPException(422, f"Requested quantity for {offered[inventory_id].item_name} must be between 0 and {offered[inventory_id].available_quantity}")
        requested = {inventory_id: quantity for inventory_id, quantity in requested_quantities.items() if quantity > 0}
        if not requested:
            raise HTTPException(422, "Select a quantity greater than zero for at least one item")
        lines = "".join(f"<li>{html.escape(offered[inventory_id].item_name)} — {quantity}</li>" for inventory_id, quantity in requested.items())
        body = f"<p>Hello,</p><p>Thank you for informing us about the available food. We would like to receive:</p><ul>{lines}</ul><p>Please confirm availability.</p><p>Regards,<br>{html.escape(original.recipient_name or '')}</p>"
        reply = EmailLog(
            recommendation_id=original.recommendation_id,
            thread_id=original.thread_id,
            direction="INCOMING",
            sender_name=original.recipient_name,
            sender_email=original.recipient_email,
            recipient_name=original.sender_name,
            recipient_email=original.sender_email,
            recipient_type="STORE",
            recipient=original.sender_email,
            subject=f"Re: {original.subject}",
            body=body,
            status="REPLIED",
            parent_email_id=original.id,
        )
        original.status = "REPLIED"
        db.add(reply)
        db.flush()
        results = self._allocate_reply_items(db, owner, original, requested)
        self._create_allocation_confirmation(db, original, reply, results)
        self._notify_other_food_banks_of_exhaustion(db, owner, original, reply, results)
        db.commit()
        db.refresh(reply)
        return reply

    def _allocate_reply_items(self, db: Session, owner: User, original: EmailLog, requested: dict[int, int]) -> list[dict]:
        food_bank = db.scalar(select(FoodBank).where(FoodBank.email == original.recipient_email))
        if not food_bank:
            raise HTTPException(404, "Food bank not found")
        requests = list(db.scalars(select(DonationRequest).where(
            DonationRequest.owner_id == owner.id,
            DonationRequest.food_bank_id == food_bank.id,
            DonationRequest.inventory_id.in_(requested),
            DonationRequest.status == "sent",
        )))
        by_inventory = {request.inventory_id: request for request in requests}
        if set(by_inventory) != set(requested):
            raise HTTPException(409, "One or more donation requests are no longer available")
        results: list[dict] = []
        for inventory_id, quantity in requested.items():
            request = by_inventory[inventory_id]
            item = db.get(Inventory, inventory_id)
            if not item:
                raise HTTPException(404, "Inventory item not found")
            allocated = min(quantity, item.quantity)
            item.quantity -= allocated
            item.active = item.quantity > 0
            request.status = "exhausted" if item.quantity == 0 else "allocated"
            db.add(FoodBankResponse(donation_request_id=request.id, requested_quantity=quantity, status=request.status))
            db.add(DonationAllocation(donation_request_id=request.id, inventory_id=item.id, food_bank_id=food_bank.id, item_name=item.item_name, requested_quantity=quantity, allocated_quantity=allocated, remaining_quantity=item.quantity, status=request.status))
            db.add(Notification(owner_id=owner.id, inventory_id=item.id, kind="allocation", message=f"{food_bank.name} requested {quantity} {item.item_name}; {allocated} allocated. Remaining quantity: {item.quantity}."))
            results.append({"item": item, "requested": quantity, "allocated": allocated, "remaining": item.quantity, "status": request.status, "request": request, "food_bank": food_bank})
        return results

    def _create_allocation_confirmation(self, db: Session, original: EmailLog, reply: EmailLog, results: list[dict]) -> None:
        rows = "".join(
            f"<tr><td>{html.escape(result['item'].item_name)}</td><td>{result['requested']}</td><td>{result['allocated']}</td><td>{'Exhausted after allocation' if result['status'] == 'exhausted' else 'Allocated'}</td></tr>"
            for result in results
        )
        fully_unavailable = all(result["allocated"] == 0 for result in results)
        subject = f"Re: {original.subject}"
        headline = "Inventory Unavailable" if fully_unavailable else "Donation Allocation Confirmed"
        body = f"<p>Hello {html.escape(original.recipient_name or '')},</p><p><strong>{headline}</strong></p><p>Thank you for your request. We have processed the following items:</p><table border=\"1\" cellpadding=\"8\" cellspacing=\"0\"><thead><tr><th>Item Name</th><th>Requested</th><th>Allocated</th><th>Outcome</th></tr></thead><tbody>{rows}</tbody></table><p>Regards,<br>{html.escape(original.sender_name or 'Waste-Hunter')}</p>"
        db.add(EmailLog(
            recommendation_id=original.recommendation_id,
            thread_id=original.thread_id,
            direction="OUTGOING",
            sender_name=original.sender_name,
            sender_email=original.sender_email,
            recipient_name=original.recipient_name,
            recipient_email=original.recipient_email,
            recipient_type="FOOD_BANK",
            recipient=original.recipient_email,
            subject=subject,
            body=body,
            status="CONFIRMED" if not fully_unavailable else "COMPLETED",
            parent_email_id=reply.id,
        ))

    def _notify_other_food_banks_of_exhaustion(self, db: Session, owner: User, original: EmailLog, reply: EmailLog, results: list[dict]) -> None:
        for result in results:
            if result["remaining"] > 0:
                continue
            item = result["item"]
            db.add(Notification(owner_id=owner.id, inventory_id=item.id, kind="inventory_exhausted", message=f"{item.item_name} inventory is exhausted."))
            pending = list(db.scalars(select(DonationRequest).where(
                DonationRequest.inventory_id == item.id,
                DonationRequest.status == "sent",
                DonationRequest.food_bank_id != result["food_bank"].id,
            )))
            for request in pending:
                request.status = "exhausted"
                bank = request.food_bank
                related = db.scalar(select(EmailLog).join(EmailItem).where(
                    EmailItem.inventory_id == item.id,
                    EmailLog.direction == "OUTGOING",
                    EmailLog.recipient_email == bank.email,
                ).order_by(EmailLog.generated_at.desc()))
                recommendation = db.scalar(select(DonationRecommendation).where(
                    DonationRecommendation.inventory_id == item.id,
                    DonationRecommendation.food_bank_id == bank.id,
                ))
                if not related or not recommendation:
                    continue
                body = f"<p>Hello {html.escape(bank.name)},</p><p>The available {html.escape(item.item_name)} inventory has been allocated to an earlier request and is no longer available.</p><p>Thank you for your interest.</p><p>Regards,<br>{html.escape(original.sender_name or 'Waste-Hunter')}</p>"
                db.add(EmailLog(
                    recommendation_id=recommendation.id,
                    thread_id=related.thread_id,
                    direction="OUTGOING",
                    sender_name=original.sender_name,
                    sender_email=original.sender_email,
                    recipient_name=bank.name,
                    recipient_email=bank.email,
                    recipient_type="FOOD_BANK",
                    recipient=bank.email,
                    subject=f"Inventory exhausted: {item.item_name}",
                    body=body,
                    status="COMPLETED",
                    parent_email_id=related.id,
                ))


def urgency_label(days: int) -> str:
    return "critical" if days <= 1 else "high" if days <= 2 else "medium"


def remove_exhausted_inventory(db: Session, item: Inventory) -> None:
    item.quantity = 0
    item.active = False
