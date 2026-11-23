from datetime import datetime, tzinfo


def now(tz: tzinfo) -> datetime:
    return datetime.now(tz)
