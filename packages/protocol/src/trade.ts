// A player offers something to a seller; the master names a price on the spot; the player decides.
export const SELL_ASK = "sell:ask", SELL_PRICE = "sell:price", SELL_ACCEPT = "sell:accept", SELL_DROP = "sell:drop", SELL_OFFERS = "sell:offers";
export const MAX_OFFERS_EACH = 5;
export type Offer = Readonly<{
  id: string; poiId: string; seller: string; vendor: string; item: string;
  /** In copper; null while the master has not said. */
  price: number | null;
  mine: boolean;
}>;
