# HisabBook Security Specification (Payload-First TDD)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`transactions`, `categories`, `budgets`) belongs strictly to the authenticated, verified user whose UID equals `userId`.
2. `ownerId` (or `uid` on profile) must equal `request.auth.uid` on create and remain immutable on update.
3. All document IDs (`userId`, `transactionId`, `categoryId`, `budgetId`) must match `^[a-zA-Z0-9_-]+$` and be at most 128 characters.
4. `amountMinor` must be a strictly positive integer (`> 0` and `<= 99999999900`), preventing negative expense tampering, floating-point drift, and overflow poisoning.
5. `date` must strictly match `^\d{4}-\d{2}-\d{2}$` (length 10). `time` (if present) must match `^$|^\d{2}:\d{2}$`.
6. No extra ("shadow") keys are permitted on create (`hasOnly`) or update (`affectedKeys().hasOnly(...)`).
7. Timestamps (`createdAt`, `updatedAt`) are strictly validated against `request.time` on Firestore writes; `createdAt` is immutable on update.
8. PII (`email`, `displayName`) inside `/users/{userId}` is readable only by the owner (`request.auth.uid == userId`).
9. No blanket `allow read: if isSignedIn();` rules exist anywhere. Every `list` rule checks `userId == request.auth.uid` AND `resource.data.ownerId == request.auth.uid`.
10. Category documents referenced by a transaction remain user-owned inside the same `/users/{userId}/` namespace; users cannot read or write any other user's subcollection.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-user read**: Authenticated user `alice` tries to read `/users/bob/transactions/tx_1`. -> DENIED.
2. **Owner ID spoofing**: `alice` creates `/users/alice/transactions/tx_2` with `ownerId: "bob"`. -> DENIED.
3. **Shadow field injection**: `alice` creates a transaction with extra field `isAdmin: true`. -> DENIED.
4. **Negative amount injection**: `alice` creates a transaction with `amountMinor: -50000`. -> DENIED.
5. **Unverified email write**: User with `email_verified: false` tries to create a transaction. -> DENIED.
6. **ID poisoning**: `alice` creates a transaction at document ID of length 200 or containing `$#@`. -> DENIED.
7. **Timestamp spoofing**: `alice` creates a transaction with backdated `createdAt: Timestamp(2020)`. -> DENIED.
8. **Immutable field mutation**: `alice` updates `ownerId` or `createdAt` on an existing transaction. -> DENIED.
9. **Payment method enum bypass**: `alice` writes `paymentMethod: "CryptoHack"`. -> DENIED.
10. **Description resource exhaustion**: `alice` writes a 10,000-character `description` string. -> DENIED.
11. **Malformed date string**: `alice` writes `date: "12/31/2026"` or `"2026-1-1"`. -> DENIED.
12. **Blanket collection list attempt**: `alice` tries to list `/users/bob/budgets`. -> DENIED.
