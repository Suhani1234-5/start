import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DndContext, closestCorners, useDraggable, useDroppable } from "@dnd-kit/core";
import { io } from "socket.io-client";
import api from "../api";
import { authStore } from "../store/authStore";

const socket = io(import.meta.env.VITE_SOCKET_URL || "http://localhost:4000", { autoConnect: false });
const statuses = ["TODO", "IN_PROGRESS", "REVIEW", "DONE"];

function DraggableTask({ task, children }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: `${task.id}:${task.status}` });
  const style = transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined;
  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      {children}
    </div>
  );
}

function DropColumn({ status, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div ref={setNodeRef} className={`rounded-xl bg-slate-900 border p-3 ${isOver ? "border-blue-500" : "border-slate-800"}`}>
      {children}
    </div>
  );
}

export function DashboardPage() {
  const queryClient = useQueryClient();
  const { user, workspaceId, setWorkspace, clearAuth, token } = authStore();
  const [newTask, setNewTask] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("Tasks");
  const [commentText, setCommentText] = useState({});

  const workspaces = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => (await api.get("/workspaces")).data.data
  });

  const selectedWorkspace = useMemo(
    () => workspaces.data?.find((w) => w.id === workspaceId) || workspaces.data?.[0],
    [workspaces.data, workspaceId]
  );

  if (!workspaceId && selectedWorkspace?.id) setWorkspace(selectedWorkspace.id);

  const tasks = useQuery({
    queryKey: ["tasks", workspaceId, search],
    enabled: !!workspaceId,
    queryFn: async () => (await api.get("/tasks", { params: { search } })).data.data
  });

  const activity = useQuery({
    queryKey: ["activity", workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => (await api.get("/activity")).data.data
  });

  const comments = useQuery({
    queryKey: ["comments", workspaceId, tasks.data?.[0]?.id],
    enabled: !!workspaceId && !!tasks.data?.[0]?.id,
    queryFn: async () => (await api.get("/comments", { params: { taskId: tasks.data[0].id } })).data.data
  });

  if (!socket.connected && token) {
    socket.auth = { token };
    socket.connect();
    socket.emit("workspace:join", { workspaceId });
    socket.off("task:changed").on("task:changed", () => queryClient.invalidateQueries({ queryKey: ["tasks", workspaceId] }));
    socket.off("activity:new").on("activity:new", () => queryClient.invalidateQueries({ queryKey: ["activity", workspaceId] }));
  }

  const createTask = useMutation({
    mutationFn: async () => api.post("/tasks", { title: newTask, status: "TODO", priority: "MEDIUM" }),
    onSuccess: () => {
      setNewTask("");
      queryClient.invalidateQueries({ queryKey: ["tasks", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["activity", workspaceId] });
    }
  });

  const createWorkspace = useMutation({
    mutationFn: async () => api.post("/workspaces", { name: workspaceName }),
    onSuccess: () => {
      setWorkspaceName("");
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    }
  });

  const joinWorkspace = useMutation({
    mutationFn: async () => api.post("/workspaces/join", { inviteCode }),
    onSuccess: () => {
      setInviteCode("");
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    }
  });

  const moveTask = useMutation({
    mutationFn: async ({ id, status }) => api.patch(`/tasks/${id}`, { status }),
    onMutate: async ({ id, status }) => {
      const key = ["tasks", workspaceId, search];
      const prev = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (old = []) => old.map((t) => (t.id === id ? { ...t, status } : t)));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["tasks", workspaceId, search], ctx.prev);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["tasks", workspaceId] })
  });

  const addComment = useMutation({
    mutationFn: async ({ taskId, content }) => api.post("/comments", { taskId, content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", workspaceId, tasks.data?.[0]?.id] });
      queryClient.invalidateQueries({ queryKey: ["activity", workspaceId] });
    }
  });

  const onDragEnd = ({ active, over }) => {
    if (!over) return;
    const [taskId] = active.id.split(":");
    const nextStatus = over.id;
    moveTask.mutate({ id: taskId, status: nextStatus });
  };

  const grouped = statuses.reduce((acc, status) => ({ ...acc, [status]: (tasks.data || []).filter((t) => t.status === status) }), {});

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      <aside className="w-56 border-r border-slate-800 p-4 hidden md:block">
        <p className="font-semibold mb-4">StartupOps</p>
        {["Dashboard", "Tasks", "Docs", "Activity Feed", "Settings"].map((item) => (
          <button key={item} className={`block w-full text-left rounded px-3 py-2 mb-1 ${activeTab === item ? "bg-slate-800" : "hover:bg-slate-900"}`} onClick={() => setActiveTab(item)}>
            {item}
          </button>
        ))}
      </aside>
      <main className="flex-1 p-4 md:p-6">
        <header className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between mb-6">
          <div className="flex items-center gap-2">
            <select className="bg-slate-900 border border-slate-700 rounded p-2" value={workspaceId || ""} onChange={(e) => setWorkspace(e.target.value)}>
              {(workspaces.data || []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
            <input className="bg-slate-900 border border-slate-700 rounded p-2" placeholder="Search tasks..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="flex gap-3 items-center">
            <span className="text-sm text-slate-300">{user?.name}</span>
            <button className="text-sm rounded border border-slate-700 px-3 py-1" onClick={() => clearAuth()}>Logout</button>
          </div>
        </header>

        <section className="mb-6">
          <div className="flex gap-2 mb-3">
            <input className="flex-1 bg-slate-900 border border-slate-700 rounded p-2" value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="Create a task..." />
            <button className="rounded bg-blue-600 px-4" onClick={() => createTask.mutate()} disabled={!newTask.trim()}>Add</button>
          </div>
          <div className="grid md:grid-cols-2 gap-2">
            <div className="flex gap-2">
              <input className="flex-1 bg-slate-900 border border-slate-700 rounded p-2" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="New workspace name" />
              <button className="rounded border border-slate-700 px-3" onClick={() => createWorkspace.mutate()} disabled={!workspaceName.trim()}>Create</button>
            </div>
            <div className="flex gap-2">
              <input className="flex-1 bg-slate-900 border border-slate-700 rounded p-2" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="Invite code" />
              <button className="rounded border border-slate-700 px-3" onClick={() => joinWorkspace.mutate()} disabled={!inviteCode.trim()}>Join</button>
            </div>
          </div>
        </section>

        <DndContext collisionDetection={closestCorners} onDragEnd={onDragEnd}>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
            {statuses.map((status) => (
              <DropColumn key={status} status={status}>
                <h3 className="font-medium mb-3">{status.replace("_", " ")}</h3>
                <div className="space-y-2 min-h-20">
                  {(grouped[status] || []).map((task) => (
                    <DraggableTask key={task.id} task={task}>
                      <div key={task.id} id={`${task.id}:${status}`} className="rounded bg-slate-800 p-3">
                        <p className="font-medium">{task.title}</p>
                        <p className="text-xs text-slate-400 mt-1">{task.priority}</p>
                        <div className="mt-2">
                          <input className="w-full bg-slate-900 border border-slate-700 rounded p-1 text-sm" placeholder="Add comment" value={commentText[task.id] || ""} onChange={(e) => setCommentText({ ...commentText, [task.id]: e.target.value })} />
                          <button
                            className="mt-1 text-xs rounded border border-slate-700 px-2 py-1"
                            onClick={() => addComment.mutate({ taskId: task.id, content: commentText[task.id] || "" })}
                            disabled={!(commentText[task.id] || "").trim()}
                          >
                            Comment
                          </button>
                        </div>
                      </div>
                    </DraggableTask>
                  ))}
                  {grouped[status]?.length === 0 && <p className="text-xs text-slate-500">No tasks</p>}
                </div>
              </DropColumn>
            ))}
          </div>
        </DndContext>

        <section className="mt-6 grid md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h3 className="font-medium mb-2">Activity Feed</h3>
            <div className="space-y-2 max-h-60 overflow-auto">
              {(activity.data || []).map((a) => (
                <div key={a.id} className="text-sm border-b border-slate-800 pb-2">
                  <p>{a.message}</p>
                  <p className="text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</p>
                </div>
              ))}
              {activity.data?.length === 0 && <p className="text-sm text-slate-500">No activity yet</p>}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h3 className="font-medium mb-2">Recent Comments</h3>
            <div className="space-y-2 max-h-60 overflow-auto">
              {(comments.data || []).map((c) => (
                <div key={c.id} className="text-sm border-b border-slate-800 pb-2">
                  <p>{c.content}</p>
                </div>
              ))}
              {comments.data?.length === 0 && <p className="text-sm text-slate-500">No comments yet</p>}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
