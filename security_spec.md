# Zero-Trust E2EE Chat Security Specification & TDD Spec

## 1. Data Invariants
1. **Identity Protection**: A user's profile under `/users/{uid}` can only be written during creation, and the username cannot be changed or hijacked. The `uid` in the profile document must match the authenticating `request.auth.uid`.
2. **Private Key Lockdown**: The secure private key file stored at `/users/{uid}/private/secureKey` can only be read or written by the authenticated owner (`request.auth.uid == uid`). No outside user can download or modify another user's encrypted private key.
3. **Room Integrity**: Only authenticated members of a chat room (`request.auth.uid in resource.data.memberIds` or `request.auth.uid in request.resource.data.memberIds`) can read room metadata, fetch encrypted group keys, read messages, or write messages to that room.
4. **Authenticity of Messages**: Any message created under `/rooms/{roomId}/messages/{messageId}` must record `senderId` strictly as the creator (`request.auth.uid == request.resource.data.senderId`). The timestamp must be evaluated synchronously based on server time (`request.time`).
5. **No Key Tampering**: A user can only write their own encrypted symmetric key under `/rooms/{roomId}/keys/{userId}` where `userId == request.auth.uid` during room creation, or the room creator can deposit keys during invitation of verified profiles.

---

## 2. The "Dirty Dozen" Malicious Exploits (Blocked Payloads)

| Exploits | Malicious Action | Payload Target Path | Vulnerability Blocked |
| :--- | :--- | :--- | :--- |
| **01** | Spoof user UID during profile creation | `create /users/attacker` | `incoming().uid == request.auth.uid` |
| **02** | Attempt to rename user profile (Immutability) | `update /users/alice` | `allow update: if false;` (Profiles are read-only after creation) |
| **03** | Read another user's private key | `get /users/victim/private/secureKey` | `isOwner(userId)` guard check |
| **04** | Write private key for another user | `create /users/victim/private/secureKey` | `isOwner(userId)` validation |
| **05** | Inject extremely large junk strings as UID | `create /users/<10KB_string>` | `isValidId()` boundary limits (<128 chars) |
| **06** | Read room contents without being a member | `get /rooms/room_101` | `isRoomMember(roomId)` Master Gate |
| **07** | List room summaries without being a member | `list /rooms` | Secure query validation check on `resource.data.memberIds` |
| **08** | Hijack msg sender identity inside group | `create /rooms/room_x/messages/msg_y` | `incoming().senderId == request.auth.uid` check |
| **09** | Inject 10MB message payloads directly | `create /rooms/room_x/messages/msg_y` | `incoming().encryptedText.size() <= 20000` |
| **10** | Bypass room key sharing (Write key for someone else) | `create /rooms/room_x/keys/victim` | Verification of valid room membership & creator authority |
| **11** | Inject random custom client timestamp | `create /rooms/room_x/messages/msg_y` | `incoming().createdAt == request.time` strict synchronization |
| **12** | Alter a message's text after send (Tamper proof) | `update /rooms/room_x/messages/msg_y` | No update allowed for chat messages |

---

## 3. Firestore Fortress Rule Architecture Design

The ruleset enforces rules at compilation using Attribute-Based Access Control:
- Default catch-all denies all operations.
- `isValidId(id)` verifies string format, alphanumeric restrictions, and enforces size constraints.
- Reusable type validators constrain structural maps inside rulesets.
