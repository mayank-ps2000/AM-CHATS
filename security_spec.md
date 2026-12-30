# AM CHATS Firestore Security Specification

## 1. Data Invariants
1. Private PII (`email`, raw `phoneNumber`, `phoneE164`) lives solely in `/users/{userId}` and is readable/writable only by `request.auth.uid == userId`.
2. `/phoneLookup/{phoneHash}` forbids `allow list` to prevent scraping; signed-in users may only perform exact-match `get` by SHA-256 hash.
3. `/conversations/{conversationId}` and its `/messages/{messageId}` subcollection are readable/writable strictly by the two UIDs in `participantIds`.
4. `/calls/{callId}` and its ICE candidate subcollections are readable/writable strictly by `callerId` and `calleeId` in `participantIds`. Once a call reaches terminal status (`ended`, `declined`, `missed`), updates are rejected.
5. `/aiMessages/{userId}/messages/{messageId}` is strictly owner-only.
6. All writes require verified auth (`request.auth != null && request.auth.token.email_verified == true`), server timestamps (`request.time`), strict `hasAll`/`hasOnly` keys on create, `affectedKeys().hasOnly(...)` on update, and `isValidId()` on single-document operations.

## 2. Dirty Dozen Adversarial Payloads
1. Read another user's `/users/victim_uid` (PII leak) -> PERMISSION_DENIED.
2. List `/phoneLookup` to scrape hashed phone directory -> PERMISSION_DENIED.
3. Create `/users/attacker_uid` with spoofed `uid: "victim_uid"` -> PERMISSION_DENIED.
4. Create `/users/attacker_uid` with forged past `createdAt` -> PERMISSION_DENIED.
5. Shadow-update `/users/attacker_uid` adding `isAdmin: true` -> PERMISSION_DENIED.
6. List `/conversations` without matching `participantIds` -> PERMISSION_DENIED.
7. Send message into `/conversations/c1/messages/m1` where sender is not a participant -> PERMISSION_DENIED.
8. Send message with `senderId` spoofed as the other participant -> PERMISSION_DENIED.
9. Inject 5000-character message ID into `/conversations/c1/messages/{hugeId}` -> PERMISSION_DENIED.
10. Update a call document already marked `status: "ended"` back to `"active"` -> PERMISSION_DENIED.
11. Write ICE candidate to `/calls/call1/callerCandidates/c1` as the callee -> PERMISSION_DENIED.
12. Read another user's `/aiMessages/victim_uid/messages/m1` -> PERMISSION_DENIED.
