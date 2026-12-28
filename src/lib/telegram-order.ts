export const MAX_MINOR_UNITS = 2_147_483_647;

export type TelegramBuySelection = {productId: string; quantity: number};

export function parseTelegramBuyArguments(args: readonly string[]): TelegramBuySelection | null {
  if (args.length < 1 || args.length > 2) return null;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(args[0])) return null;
  if (args.length === 2 && !/^\d+$/.test(args[1])) return null;
  const quantity = args.length === 2 ? Number(args[1]) : 1;
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) return null;
  return {productId: args[0], quantity};
}

export function calculateTelegramLineTotal(priceAmount: number, quantity: number): number | null {
  if (!Number.isSafeInteger(priceAmount) || priceAmount < 0) return null;
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) return null;
  const total = priceAmount * quantity;
  return Number.isSafeInteger(total) && total <= MAX_MINOR_UNITS ? total : null;
}

export function isValidTelegramUpdateId(value: unknown): value is number {
  return Number.isSafeInteger(value) && typeof value === "number" && value >= 0;
}

export function isPrivateTelegramChat(chatType: unknown): boolean {
  return chatType === "private";
}
