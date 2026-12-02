# Security Specification — ImobGestão Firebase Integration (Etapa 2)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched under `/databases/{database}/documents` is denied.
2. **Account Isolation (PII)**: `/users/{userId}` contains PII (`nome`, `email`, `documento`, `registroProfissional`). Only the authenticated owner (`request.auth.uid == userId`) can read, create, or update their own document. Blanket `list` on `/users` is forbidden.
3. **Exclusive PF Inspector Activation**: Self-registration strictly enforces `isVistoriador == false`. Transitioning `isVistoriador` from `false` to `true` is permitted ONLY when `isVerifiedUser()`, `existing().tipoPessoa == 'PF'`, `incoming().tipoPessoa == 'PF'`, and `registroProfissional` is a non-empty string (`size >= 1 && size <= 64`). `"PJ"` accounts are strictly blocked from becoming vistoriadores.
4. **Operational Vistoria Gate**: Creating or updating workspace records of `kind == 'room'` (inspection reports/laudos) or homologating/updating `kind == 'inspection'` requires `get(/databases/$(database)/documents/users/$(userId)).data.isVistoriador == true`. Verified owners may schedule an initial non-homologated inspection (`kind == 'inspection'`, `payload.status != 'Homologada'`) for their properties.
5. **Email Verification Gate**: All user subcollections (`/users/{userId}/files/{fileId}`, `/users/{userId}/favorites/{propertyId}`, `/users/{userId}/proposals/{proposalId}`, `/users/{userId}/records/{recordId}`), `/imoveis/{imovelId}`, `/manutencoes/{manutencaoId}`, and `/properties/{propertyId}` writes require `request.auth.token.email_verified == true`.
6. **Imoveis Ownership & Status Invariants**: Every document created in `/imoveis/{imovelId}` must set `ownerId == request.auth.uid`, `status == 'disponivel'`, optional `fotos` (`<= 20` URLs), and server timestamps (`createdAt == request.time`, `updatedAt == request.time`). Updates and deletes are restricted strictly to `existing().ownerId == request.auth.uid`, with `ownerId` and `createdAt` immutable.
7. **User Files & Storage Isolation**: `/users/{userId}/files/{fileId}` strictly enforces `ownerId == userId == request.auth.uid`, `storagePath` inside `user_uploads/{userId}/...`, and `uploadedAt == request.time`. Listing, reading, and deleting files are restricted exclusively to `ownerId == request.auth.uid`.
8. **Path ID & Payload Bounds**: Every document ID variable matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`, every string has explicit `.size()` limits, and `hasAll`/`hasOnly` prevent shadow fields.
9. **Direct Messages Privacy (`mensagens`)**: Only the two participants (`donoId` or `interessadoId`) may `get` or `list` messages. Creating a message enforces `remetenteId == request.auth.uid`, `donoId != interessadoId`, `lida == false`, and `createdAt == request.time`. Only the recipient (`request.auth.uid != existing().remetenteId`) may update `lida` from `false` to `true`, with all other fields strictly immutable.
10. **Manutencoes Ownership & Evidence (`manutencoes`)**: Every maintenance ticket in `/manutencoes/{manutencaoId}` enforces `ownerId == request.auth.uid` for `get`, `list`, `create`, `update`, and `delete`, validates `fotos` (`<= 20` URLs), and prevents updates once `status == 'Concluído'`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read of `/users/uid-1`**: Fails `isSignedIn()`.
2. **Cross-user read/delete of `/users/uid-2/files/f1` as `uid-1`**: Fails `isVerifiedOwner(userId)` and `ownerId == request.auth.uid`.
3. **Self-assigned vistoriador on signup (`/users/uid-1` create with `isVistoriador: true`)**: Fails `incoming().isVistoriador == false`.
4. **PJ account attempting to set `isVistoriador: true` on `/users/uid-1` update**: Fails `existing().tipoPessoa == 'PF'`.
5. **PF account attempting to set `isVistoriador: true` without `registroProfissional`**: Fails `registroProfissional.size() >= 1`.
6. **PF account without `isVistoriador == true` creating `/users/uid-1/records/room-1` (`kind: 'room'`)**: Fails `get(.../users/$(userId)).data.isVistoriador == true`.
7. **Shadow field on `/users/uid-1` (`isAdmin: true`)**: Fails `keys().hasOnly(...)`.
8. **Cross-user file metadata creation at `/users/uid-1/files/f1` with `ownerId: 'uid-2'`**: Fails `data.ownerId == userId`.
9. **Path traversal / wrong storage prefix in `/users/uid-1/files/f1` (`storagePath: 'user_uploads/uid-2/x.pdf'`)**: Fails `storagePath.split('/')[1] == userId`.
10. **Client-spoofed `uploadedAt` timestamp on `/users/uid-1/files/f1`**: Fails `incoming().uploadedAt == request.time`.
11. **Imovel creation spoofing another `ownerId` or invalid `status` in `/imoveis/imv-1`**: Fails `incoming().ownerId == request.auth.uid && incoming().status == 'disponivel'`.
12. **Blanket listing of `/users` or third-party read/spoofed `remetenteId` on `/mensagens/m1`**: `allow list: if false` on `/users`, and `/mensagens` denies non-participants and `remetenteId != request.auth.uid`.
