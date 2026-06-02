# StartupOps ER Diagram

```mermaid
erDiagram
  User ||--o{ WorkspaceMember : has
  Workspace ||--o{ WorkspaceMember : has
  Workspace ||--o{ Task : contains
  Task ||--o{ Comment : has
  User ||--o{ Comment : writes
  Workspace ||--o{ ActivityLog : has
  User ||--o{ ActivityLog : triggers
  User ||--o{ Task : assigned

  User {
    uuid id PK
    string name
    string email UK
    string passwordHash
  }
  Workspace {
    uuid id PK
    string name
    string inviteCode UK
    uuid createdById
  }
  WorkspaceMember {
    uuid id PK
    uuid userId FK
    uuid workspaceId FK
    enum role
  }
  Task {
    uuid id PK
    string title
    string description
    enum status
    enum priority
    uuid assigneeId FK
    uuid workspaceId FK
  }
  Comment {
    uuid id PK
    string content
    uuid taskId FK
    uuid authorId FK
    uuid workspaceId FK
  }
  ActivityLog {
    uuid id PK
    uuid workspaceId FK
    uuid userId FK
    enum type
    string message
  }
```
