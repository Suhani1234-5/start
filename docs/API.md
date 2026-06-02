# StartupOps API Documentation

Base URL: `/api`

All responses:

```json
{
  "success": true,
  "data": {}
}
```

Errors:

```json
{
  "success": false,
  "error": {
    "message": "Validation failed",
    "details": {}
  }
}
```

## Auth

- `POST /auth/register` - body: `{ name, email, password }`
- `POST /auth/login` - body: `{ email, password }`
- `POST /auth/refresh` - uses `refreshToken` cookie
- `POST /auth/logout` - bearer token required

## Workspaces

- `GET /workspaces`
- `POST /workspaces` - body: `{ name }`
- `POST /workspaces/join` - body: `{ inviteCode }`
- `GET /workspaces/:id/members`

## Tasks

Requires `x-workspace-id` header and bearer token.

- `GET /tasks?search=&status=&priority=&page=&limit=`
- `POST /tasks`
- `PATCH /tasks/:id`
- `DELETE /tasks/:id`

## Comments

Requires `x-workspace-id`.

- `GET /comments?taskId=...`
- `POST /comments`
- `PATCH /comments/:id`
- `DELETE /comments/:id`

## Activity

Requires `x-workspace-id`.

- `GET /activity`
