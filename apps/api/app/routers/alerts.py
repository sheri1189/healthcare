import csv as csv_module
import io
from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.pagination import LimitParam, PageParam, paginate
from app.core.permissions import get_current_user
from app.core.ratelimit import alert_report_limiter
from app.models.network import AlertReport, DrugAlert
from app.models.user import User
from app.schemas.alerts import (
    AlertImportRequest,
    AlertImportResponse,
    AlertImportRow,
    AlertReportCreate,
    AlertReportResponse,
    AlertReportUpdate,
    DrugAlertResponse,
    ReportStatus,
)
from app.services.audit import record_audit

router = APIRouter(tags=["alerts"])

CSV_FIELDS = ("product", "batch", "manufacturer", "reason", "source_url", "alert_date")


def _require_admin(user: User) -> None:
    if user.role != "admin":
        raise ApiError(403, "admin_required", "Only an admin can do this")


def _parse_csv(value: str) -> list[AlertImportRow]:
    reader = csv_module.DictReader(io.StringIO(value))
    if reader.fieldnames is None:
        raise ApiError(422, "invalid_csv", "The CSV file has no header row")
    headers = [name.strip() if name else "" for name in reader.fieldnames]
    required = {"product", "batch", "reason", "source_url", "alert_date"}
    if not required.issubset(set(headers)):
        raise ApiError(
            422,
            "invalid_csv",
            "The CSV file needs product, batch, reason, source_url and alert_date columns",
        )
    rows: list[AlertImportRow] = []
    for raw in reader:
        cleaned = {
            (key.strip() if key else ""): (item.strip() if isinstance(item, str) else item)
            for key, item in raw.items()
            if key is not None
        }
        if not any(cleaned.get(field) for field in CSV_FIELDS):
            continue
        payload = {field: cleaned.get(field) or None for field in CSV_FIELDS}
        try:
            alert_date = date.fromisoformat(str(payload["alert_date"] or ""))
        except ValueError as error:
            raise ApiError(422, "invalid_csv", "Every CSV row needs a valid alert_date") from error
        try:
            rows.append(
                AlertImportRow(
                    product=str(payload["product"] or ""),
                    batch=str(payload["batch"] or ""),
                    manufacturer=payload["manufacturer"],
                    reason=str(payload["reason"] or ""),
                    source_url=str(payload["source_url"] or ""),
                    alert_date=alert_date,
                )
            )
        except ValidationError as error:
            raise ApiError(
                422,
                "invalid_csv",
                "Every CSV row needs product, batch, reason, source_url and alert_date",
            ) from error
    if not rows:
        raise ApiError(422, "invalid_csv", "The CSV file has no alert rows")
    return rows


@router.get("/alerts", response_model=list[DrugAlertResponse])
async def list_alerts(
    request: Request,
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    product: Annotated[str | None, Query(max_length=200)] = None,
    batch: Annotated[str | None, Query(max_length=100)] = None,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[DrugAlertResponse]:
    query = select(DrugAlert)
    if product is not None and product.strip():
        query = query.where(func.lower(DrugAlert.product) == product.strip().lower())
    if batch is not None and batch.strip():
        query = query.where(func.lower(DrugAlert.batch) == batch.strip().lower())
    rows: list[DrugAlert] = await paginate(
        session,
        query.order_by(DrugAlert.alert_date.desc(), DrugAlert.created_at.desc()),
        page,
        limit,
        response,
    )
    record_audit(session, request, user.id, "alert.search", "drug_alert", None)
    await session.commit()
    return [DrugAlertResponse.model_validate(row) for row in rows]


@router.post("/alerts/reports", response_model=AlertReportResponse, status_code=201)
async def create_alert_report(
    body: AlertReportCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AlertReportResponse:
    alert_report_limiter.check(user.id)
    report = AlertReport(
        user_id=user.id,
        product=body.product,
        batch=body.batch,
        city=body.city,
        note=body.note,
        photo_path=body.photo_path,
        status="open",
    )
    session.add(report)
    await session.flush()
    record_audit(session, request, user.id, "alert.report", "alert_report", report.id)
    await session.commit()
    await session.refresh(report)
    return AlertReportResponse.model_validate(report)


@router.post("/admin/alerts/import", response_model=AlertImportResponse)
async def import_alerts(
    body: AlertImportRequest,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AlertImportResponse:
    _require_admin(user)
    rows = list(body.rows)
    if body.csv and body.csv.strip():
        rows.extend(_parse_csv(body.csv))
    if not rows:
        raise ApiError(422, "invalid_import", "Provide at least one alert row")
    for row in rows:
        if not row.source_url.strip() or row.alert_date is None:
            raise ApiError(422, "invalid_import", "Every alert needs a source_url and alert_date")
    deduped: dict[tuple[str, str], AlertImportRow] = {}
    for row in rows:
        deduped[(row.product.lower(), row.batch.lower())] = row
    rows = list(deduped.values())
    for row in rows:
        existing = (
            await session.execute(
                select(DrugAlert).where(
                    func.lower(DrugAlert.product) == row.product.lower(),
                    func.lower(DrugAlert.batch) == row.batch.lower(),
                )
            )
        ).scalar_one_or_none()
        if existing is None:
            session.add(
                DrugAlert(
                    product=row.product,
                    batch=row.batch,
                    manufacturer=row.manufacturer,
                    reason=row.reason,
                    source_url=row.source_url,
                    alert_date=row.alert_date,
                )
            )
        else:
            existing.product = row.product
            existing.batch = row.batch
            existing.manufacturer = row.manufacturer
            existing.reason = row.reason
            existing.source_url = row.source_url
            existing.alert_date = row.alert_date
        await session.flush()
    record_audit(session, request, user.id, "alert.import", "drug_alert", None)
    await session.commit()
    return AlertImportResponse(imported=len(rows))


@router.get("/admin/alert-reports", response_model=list[AlertReportResponse])
async def admin_list_alert_reports(
    request: Request,
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    status: Annotated[ReportStatus | None, Query()] = None,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[AlertReportResponse]:
    _require_admin(user)
    query = select(AlertReport).order_by(AlertReport.created_at.desc())
    if status is not None:
        query = query.where(AlertReport.status == status)
    rows: list[AlertReport] = await paginate(session, query, page, limit, response)
    record_audit(session, request, user.id, "alert.report_list", "alert_report", None)
    await session.commit()
    return [AlertReportResponse.model_validate(row) for row in rows]


@router.patch("/admin/alert-reports/{report_id}", response_model=AlertReportResponse)
async def admin_update_alert_report(
    report_id: UUID,
    body: AlertReportUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AlertReportResponse:
    _require_admin(user)
    report = await session.get(AlertReport, report_id)
    if report is None:
        raise ApiError(404, "alert_report_not_found", "This report does not exist")
    report.status = body.status
    record_audit(session, request, user.id, "alert.report_update", "alert_report", report.id)
    await session.commit()
    await session.refresh(report)
    return AlertReportResponse.model_validate(report)
