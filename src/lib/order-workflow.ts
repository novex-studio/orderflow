export type OrderWorkflowStatus = "DRAFT" | "PENDING" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

const allowedTransitions: Record<OrderWorkflowStatus, readonly OrderWorkflowStatus[]> = {
  DRAFT: ["PENDING", "CANCELLED"],
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: []
};

export function canTransitionOrderStatus(from: OrderWorkflowStatus, to: OrderWorkflowStatus): boolean {
  return allowedTransitions[from].includes(to);
}

export function canDeleteOrder(status: OrderWorkflowStatus): boolean {
  return status === "DRAFT" || status === "CANCELLED";
}
