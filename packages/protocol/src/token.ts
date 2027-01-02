// A picture of one's own for each token on the board.
export const TOKEN_LIST = "token:list", TOKEN_IMAGE = "token:image", TOKEN_SET = "token:set";
export const TOKEN_ENTRIES = "token:entries", TOKEN_DATA = "token:data";
export const MAX_TOKEN_CHARS = 60_000, MAX_TOKEN_IMAGES = 80;
/** id is how the board knows the token; fighter is how the combat list does. */
export type TokenEntry = Readonly<{ id: string; fighter: string; hash: string }>;
export const isTokenImage = (value: unknown): value is string => typeof value === "string" && value.length <= MAX_TOKEN_CHARS
  && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value);
