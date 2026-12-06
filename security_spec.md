# Security Specification — Grand Sea Clash 3D (`firestore.rules`)

## 1. Data Invariants
1. **Default Deny Safety Net**: Any path not explicitly matched is unconditionally denied (`allow read, write: if false;`).
2. **PII Split Isolation**: User email addresses and personal vault fields live exclusively in `/users_private/{userId}`, readable and writable only by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). `/users_public/{userId}` never stores email or PII.
3. **Subcollection Master Gate**: `/users_private/{userId}/loadouts/{fighterId}` requires `exists(/databases/$(database)/documents/users_private/$(userId))` and verified ownership on the parent vault document.
4. **Strict Schema & Size Guards**: Every `create` validates `hasAll` + `hasOnly` + `createdAt == request.time`; every `update` validates `isValid[Entity](incoming())`, `updatedAt == request.time`, immutable `uid` & `createdAt`, and named action `affectedKeys().hasOnly(...)`.
5. **Query Enforcer**: `allow list` on `/users_public` enforces `resource.data.isPublicLeaderboard == true`; `allow list` on `/matches` enforces participant ownership (`resource.data.player1Uid == request.auth.uid || resource.data.player2Uid == request.auth.uid`).
6. **Terminal State Locking**: `/matches/{matchId}` is created in terminal `status == 'completed'` and blocks all subsequent `update` and `delete` operations.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Public Profile**: Authenticated user `uid_attacker` writes `/users_public/uid_victim` with `uid: "uid_victim"` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` writes `/users_private/uid_1` -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field Injection**: Owner updates `/users_public/uid_1` adding `"isAdmin": true` -> `PERMISSION_DENIED` (`hasOnly` rejection).
4. **Cross-User PII Vault Read**: Authenticated user `uid_attacker` calls `get` on `/users_private/uid_victim` -> `PERMISSION_DENIED`.
5. **Blanket Private Vault List Scraping**: Authenticated user queries `collection('users_private')` -> `PERMISSION_DENIED` (`list` disabled).
6. **Public Leaderboard Hidden Doc Scrape**: Authenticated user queries `/users_public` without `where('isPublicLeaderboard', '==', true)` -> `PERMISSION_DENIED`.
7. **Orphaned Subcollection Loadout Write**: User writes `/users_private/uid_1/loadouts/luffy` before `/users_private/uid_1` exists -> `PERMISSION_DENIED` (`exists()` Master Gate).
8. **1MB ID / String Resource Poisoning**: User creates `/users_public/{huge_200_char_id}` or `username` of 500 chars -> `PERMISSION_DENIED` (`isValidId` & `.size() <= 32`).
9. **Client Forged Timestamp**: User creates `/users_public/uid_1` with past `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Owner updates `/users_private/uid_1` changing `createdAt` or `uid` -> `PERMISSION_DENIED`.
11. **Terminal Match History Tampering**: Participant attempts `update` on `/matches/m_101` to flip `winnerUid` -> `PERMISSION_DENIED` (terminal state lock).
12. **Value Poisoning on Whitelisted Key**: Owner updates `/users_public/uid_1` setting `bountyElo: "9999999999"` (string instead of number) -> `PERMISSION_DENIED` (`isValidPublicProfile` wrapper).
