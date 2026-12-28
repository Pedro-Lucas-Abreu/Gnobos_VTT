// Pictures of things. Items carry only an id; the picture is asked for when it is shown.
export const ITEM_PHOTO_GET = "item:photo", ITEM_PHOTO_DATA = "item:photo-data";
export const MAX_ITEM_PHOTO_CHARS = 60_000, MAX_ITEM_PHOTOS = 120;
export const ITEM_PHOTO_ID = /^foto:[0-9a-f]{32}$/;
const DATA = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
/** What a master may send: nothing, a stored id, or a new small JPEG. */
export const isPhotoRef = (value: unknown): value is string | undefined => value === undefined ||
  (typeof value === "string" && (ITEM_PHOTO_ID.test(value) || (value.length <= MAX_ITEM_PHOTO_CHARS && DATA.test(value))));
