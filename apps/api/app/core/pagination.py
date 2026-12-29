from typing import Annotated, Any

from fastapi import Query, Response
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

PageParam = Annotated[int, Query(ge=1)]
LimitParam = Annotated[int, Query(ge=1, le=100)]


async def paginate[T](
    session: AsyncSession,
    query: Select[Any],
    page: int,
    limit: int,
    response: Response,
) -> list[T]:
    total = (
        await session.execute(select(func.count()).select_from(query.order_by(None).subquery()))
    ).scalar_one()
    response.headers["X-Total-Count"] = str(int(total))
    rows = (await session.execute(query.offset((page - 1) * limit).limit(limit))).scalars().all()
    return list(rows)
