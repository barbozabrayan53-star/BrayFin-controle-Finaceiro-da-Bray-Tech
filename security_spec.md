# BrayFin Security Specification (Phase 0)

## 1. Data Invariants
1. Every document inside `/users/{userId}` and its subcollections (`accounts`, `transactions`, `budgets`, `goals`, `bills`) MUST belong strictly to `request.auth.uid == userId` and carry an immutable `ownerId == userId`.
2. Zero PII (no email, phone, address, CPF) is stored in Firestore documents; only financial preferences and records.
3. No unverified accounts can write data (`request.auth.token.email_verified == true` required on all writes).
4. Document IDs MUST match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
5. Transactions MUST reference an existing account (`accountId`) belonging to the same user (`existsAfter`). Transfers MUST reference a different `toAccountId` that also exists.
6. All string fields enforce explicit `.size()` bounds matching `firebase-blueprint.json`.
7. All numeric monetary fields enforce sane finite bounds (`>= 0` for transaction/budget/goal amounts, bounded by `<= 1000000000`).
8. All `create` operations strictly enforce `hasAll` + `hasOnly` (blocking shadow/ghost fields), and all `update` operations validate `isValid[Entity](incoming())` plus `affectedKeys().hasOnly(...)`.
9. Timestamps (`createdAt`, `updatedAt`) MUST match server `request.time` on create/update, and `createdAt` / `ownerId` are immutable after creation.
10. All `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid`, forcing scoped queries.

## 2. The "Dirty Dozen" Malicious Payloads (All Rejected with PERMISSION_DENIED)
1. **Cross-user read**: User A calls `get('/users/userB/transactions/tx1')`.
2. **Cross-user list**: User A lists `/users/userB/accounts` without matching UID.
3. **Owner spoofing on create**: User A creates `/users/userA/accounts/acc1` with `ownerId: 'userB'`.
4. **Shadow field injection**: User A creates a transaction with extra ghost field `isVerified: true`.
5. **Immutable field overwrite**: User A updates `createdAt` or `ownerId` on an existing goal.
6. **ID poisoning**: User A creates `/users/userA/accounts/${'a'.repeat(200)}`.
7. **Orphaned transaction**: User A creates a transaction pointing to `accountId: 'nonexistent-acc'`.
8. **Negative amount injection**: User A creates a transaction with `amount: -5000`.
9. **String overflow (DoW)**: User A creates a transaction with `description` of 5000 characters.
10. **Client timestamp forgery**: User A sets `createdAt` to a past timestamp instead of `request.time`.
11. **Unverified email write**: Token with `email_verified: false` attempts to create a budget.
12. **Invalid enum / value poisoning**: User A updates a transaction `type` to `'hacker_mode'` or `status` to `'approved'`.

## 3. Verification Matrix
- `users/{userId}`: Owner-only get/create/update (no delete/list).
- `users/{userId}/accounts/{accountId}`: Owner-only get/list/create/update/delete.
- `users/{userId}/transactions/{transactionId}`: Owner-only get/list/create/update/delete + `accountId` existence check via `existsAfter`.
- `users/{userId}/budgets/{budgetId}`: Owner-only get/list/create/update/delete.
- `users/{userId}/goals/{goalId}`: Owner-only get/list/create/update/delete.
- `users/{userId}/bills/{billId}`: Owner-only get/list/create/update/delete + `accountId` existence check via `existsAfter`.
