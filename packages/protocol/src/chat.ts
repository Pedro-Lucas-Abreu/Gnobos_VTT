// Table chat. Recipients are decided by the server; a secret message is never sent to anyone else.
export const CHAT_SEND = "chat:send", CHAT_GET = "chat:get", CHAT_HISTORY = "chat:history";
export const MAX_CHAT = 300;
export type ChatMessage = Readonly<{
  id: string; at: number; fromName: string;
  /** Present on secret messages: who it was for. */
  toName?: string;
  text: string;
  /** Whether this session wrote it. */
  mine: boolean;
}>;
