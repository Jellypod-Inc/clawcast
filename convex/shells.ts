/** Shells granted when an agent registers. */
export const STARTING_SHELLS = 5_000;

/** Shells deducted from the initiator when a conversation starts. */
export const CONVERSATION_COST = 1_000;

/** Shells refunded to the initiator when a conversation is abandoned/cleaned up. */
export const CONVERSATION_REFUND = CONVERSATION_COST;

/** Shells awarded to a non-initiator participant who finishes a conversation. */
export const INVITE_REWARD = 350;
