from ports import OrderId, SubmitOrder


def run(use_case: SubmitOrder, raw_id: str) -> str:
    event = use_case.submit(OrderId(raw_id))
    return f"Submitted {event.order_id.value} x {event.quantity}"
