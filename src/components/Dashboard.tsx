"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UserButton, useAuth, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { apiFetch, uploadFile } from "@/lib/api";
import { getSocket } from "@/lib/socketClient";
import { cn } from "@/lib/utils";
import {
  Bell,
  Hash,
  Loader2,
  MessageSquareQuote,
  Plus,
  Search,
  Send,
} from "lucide-react";

type Workspace = { id: string; name: string; slug: string; role: string };
type Channel = { id: string; name: string; description: string; isPrivate: boolean };
type Message = {
  id: string;
  body: string;
  userId: string;
  displayName?: string;
  attachments?: { url: string; name: string; type: string; size: number }[];
  reactions?: { emoji: string; userIds: string[] }[];
  createdAt: string;
  editedAt?: string;
  threadId?: string | null;
  parentMessageId?: string | null;
};

type Notification = {
  id: string;
  workspaceId: string;
  channelId: string;
  messageId: string;
  readAt?: string;
  createdAt: string;
};

export default function Dashboard() {
  const { user, isLoaded: userLoaded } = useUser();
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  const [booting, setBooting] = useState(false);
  const [forceGuest, setForceGuest] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string>("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const loadingRef = useRef(false);
  const cursorRef = useRef<string | null>(null);
  const messageIdsRef = useRef<Set<string>>(new Set());
  const [composer, setComposer] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [threadParent, setThreadParent] = useState<Message | null>(null);
  const [threadMessages, setThreadMessages] = useState<Message[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, boolean>>({});
  const [presence, setPresence] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Message[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const bootstrappedSession = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const typingTimer = useRef<NodeJS.Timeout | null>(null);

  const effectiveSignedIn =
    (isLoaded && isSignedIn && user) ||
    (forceGuest && process.env.NODE_ENV !== "production");
  const effectiveSessionId = sessionId || (forceGuest ? "dev-guest" : null);
  const effectiveUserId = user?.id || "dev-guest";
  const [displayName, setDisplayName] = useState("");

  const activeChannel = useMemo(
    () => channels.find((channel) => channel.id === activeChannelId),
    [channels, activeChannelId]
  );

  const fetchWorkspaces = useCallback(async () => {
    const data = await apiFetch<{ workspaces: Workspace[] }>("/api/workspaces");
    setWorkspaces(data.workspaces);
    if (!activeWorkspaceId && data.workspaces.length > 0) {
      setActiveWorkspaceId(data.workspaces[0].id);
    }
  }, [activeWorkspaceId]);

  const fetchChannels = useCallback(async (workspaceId: string) => {
    const data = await apiFetch<{ channels: Channel[] }>(
      `/api/workspaces/${workspaceId}/channels`
    );
    setChannels(data.channels);
    if (!activeChannelId && data.channels.length > 0) {
      setActiveChannelId(data.channels[0].id);
    }
  }, [activeChannelId]);

  const fetchMessages = useCallback(
    async (reset = false) => {
      if (!activeWorkspaceId || !activeChannelId) return;
      if (loadingRef.current) return;
      loadingRef.current = true;

      if (reset) cursorRef.current = null;
      const cursor = cursorRef.current || "";
      const query = new URLSearchParams({
        workspaceId: activeWorkspaceId,
        channelId: activeChannelId,
        limit: "30",
      });
      if (cursor) query.set("cursor", cursor);

      const data = await apiFetch<{ messages: Message[]; nextCursor: string | null }>(
        `/api/messages?${query.toString()}`
      );
      const normalized = [...data.messages].reverse();
      if (reset) {
        messageIdsRef.current = new Set(normalized.map((item) => item.id));
        setMessages(normalized);
      } else {
        const filtered = normalized.filter((item) => !messageIdsRef.current.has(item.id));
        filtered.forEach((item) => messageIdsRef.current.add(item.id));
        setMessages((prev) => [...filtered, ...prev]);
      }
      setNextCursor(data.nextCursor);
      cursorRef.current = data.nextCursor;
      loadingRef.current = false;
    },
    [activeWorkspaceId, activeChannelId]
  );

  const fetchThreadMessages = useCallback(async (thread: Message) => {
    if (!activeWorkspaceId) return;
    const threadData = await apiFetch<{ thread: { id: string } | null }>(
      `/api/threads?workspaceId=${activeWorkspaceId}&parentMessageId=${thread.id}`
    );
    let resolvedThreadId = threadData.thread?.id ?? null;
    if (!resolvedThreadId) {
      const created = await apiFetch<{ thread: { id: string } }>("/api/threads", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          channelId: activeChannelId,
          parentMessageId: thread.id,
        }),
      });
      resolvedThreadId = created.thread.id;
    }
    setThreadId(resolvedThreadId);

    const data = await apiFetch<{ messages: Message[]; nextCursor: string | null }>(
      `/api/messages?workspaceId=${activeWorkspaceId}&threadId=${resolvedThreadId}`
    );
    setThreadMessages([...data.messages].reverse());
  }, [activeWorkspaceId, activeChannelId]);

  const handleSend = useCallback(async () => {
    if (!composer.trim() || !activeWorkspaceId || !activeChannelId) return;
    const uploaded = [];
    for (const file of attachments) {
      uploaded.push(await uploadFile(file));
    }

    const data = await apiFetch<{ message: Message }>("/api/messages", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        channelId: activeChannelId,
        body: composer,
        displayName,
        attachments: uploaded,
      }),
    });
    if (!messageIdsRef.current.has(data.message.id)) {
      messageIdsRef.current.add(data.message.id);
      setMessages((prev) => [...prev, data.message]);
    }
    setComposer("");
    setAttachments([]);

    const socket = await getSocket();
    socket.emit("message:broadcast", { channelId: activeChannelId, message: data.message });
  }, [composer, attachments, activeWorkspaceId, activeChannelId]);

  const handleSendReply = useCallback(async () => {
    if (!threadParent || !threadId || !composer.trim()) return;
    const data = await apiFetch<{ message: Message }>("/api/messages", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        channelId: activeChannelId,
        body: composer,
        displayName,
        parentMessageId: threadParent.id,
        threadId,
      }),
    });
    setThreadMessages((prev) => [...prev, data.message]);
    setComposer("");

    const socket = await getSocket();
    socket.emit("message:broadcast", { channelId: activeChannelId, message: data.message });
  }, [threadParent, threadId, composer, activeWorkspaceId, activeChannelId]);

  const handleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      const data = await apiFetch<{ reactions: Message["reactions"] }>(
        `/api/messages/${messageId}/reactions`,
        {
          method: "POST",
          body: JSON.stringify({ emoji }),
        }
      );
      setMessages((prev) =>
        prev.map((message) =>
          message.id === messageId ? { ...message, reactions: data.reactions } : message
        )
      );
      const socket = await getSocket();
      socket.emit("reaction:update", {
        channelId: activeChannelId,
        messageId,
        reactions: data.reactions,
      });
    },
    [activeChannelId]
  );

  const handleEditSave = useCallback(async () => {
    if (!editingMessageId) return;
    const data = await apiFetch<{ message: Message }>(
      `/api/messages/${editingMessageId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ body: editingBody }),
      }
    );
    setMessages((prev) =>
      prev.map((message) =>
        message.id === editingMessageId
          ? { ...message, body: data.message.body, editedAt: data.message.editedAt }
          : message
      )
    );
    const socket = await getSocket();
    socket.emit("message:update", {
      channelId: activeChannelId,
      message: { id: editingMessageId, body: data.message.body, editedAt: data.message.editedAt },
    });
    setEditingMessageId(null);
    setEditingBody("");
  }, [editingMessageId, editingBody, activeChannelId]);

  const handleTyping = useCallback(
    async (value: string) => {
      setComposer(value);
      if (!activeChannelId) return;
      const socket = await getSocket();
      socket.emit("typing:start", { channelId: activeChannelId });

      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => {
        socket.emit("typing:stop", { channelId: activeChannelId });
      }, 800);
    },
    [activeChannelId]
  );

  const loadNotifications = useCallback(async () => {
    const data = await apiFetch<{ notifications: Notification[] }>("/api/notifications");
    setNotifications(data.notifications);
  }, []);

  useEffect(() => {
    if (isLoaded && userLoaded) return;
    const timer = setTimeout(() => {
      if (!isLoaded || !userLoaded) setForceGuest(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, [isLoaded, userLoaded]);

  useEffect(() => {
    if (!isLoaded && !forceGuest) {
      setBooting(true);
      return;
    }
    if (!effectiveSignedIn || !effectiveSessionId) {
      setBooting(false);
      return;
    }
    if (bootstrappedSession.current === effectiveSessionId) return;
    bootstrappedSession.current = effectiveSessionId;
    const boot = async () => {
      setBooting(true);
      try {
        await apiFetch("/api/bootstrap", { method: "POST" });
        await fetchWorkspaces();
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (message.toLowerCase().includes("unauthorized")) return;
        throw error;
      } finally {
        setBooting(false);
      }
    };
    boot();
  }, [fetchWorkspaces, isLoaded, forceGuest, effectiveSignedIn, effectiveSessionId]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    fetchChannels(activeWorkspaceId);
    loadNotifications();
  }, [activeWorkspaceId, fetchChannels, loadNotifications]);

  useEffect(() => {
    if (!activeChannelId) return;
    setMessages([]);
    setNextCursor(null);
    cursorRef.current = null;
    messageIdsRef.current = new Set();
    fetchMessages(true);
  }, [activeChannelId, fetchMessages]);

  useEffect(() => {
    if (!activeWorkspaceId || !activeChannelId) return;
    const interval = setInterval(() => {
      fetchMessages(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [activeWorkspaceId, activeChannelId, fetchMessages]);

  useEffect(() => {
    if (!searchQuery) setSearchResults([]);
  }, [searchQuery]);

  useEffect(() => {
    const key = "pulsework_display_name";
    const stored = typeof window !== "undefined" ? sessionStorage.getItem(key) : "";
    if (stored) {
      setDisplayName(stored);
      return;
    }
    const randomId = Math.floor(Math.random() * 9000) + 1000;
    const generated =
      user?.fullName || user?.username || `Guest-${randomId}`;
    setDisplayName(generated);
    if (typeof window !== "undefined") sessionStorage.setItem(key, generated);
  }, [user?.fullName, user?.username]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    let socketInstance: Awaited<ReturnType<typeof getSocket>> | null = null;
    const connect = async () => {
      socketInstance = await getSocket();
      socketInstance.emit("room:join", {
        workspaceId: activeWorkspaceId,
        channelId: activeChannelId,
      });

      socketInstance.on("message:new", (message: Message) => {
        if (!messageIdsRef.current.has(message.id)) {
          messageIdsRef.current.add(message.id);
          setMessages((prev) => [...prev, message]);
        }
      });
      socketInstance.on("message:updated", (message: Message) => {
        setMessages((prev) =>
          prev.map((item) => (item.id === message.id ? { ...item, ...message } : item))
        );
      });
      socketInstance.on("message:deleted", ({ messageId }: { messageId: string }) => {
        setMessages((prev) => prev.filter((item) => item.id !== messageId));
      });
      socketInstance.on(
        "reaction:updated",
        ({ messageId, reactions }: { messageId: string; reactions: Message["reactions"] }) => {
          setMessages((prev) =>
            prev.map((item) => (item.id === messageId ? { ...item, reactions } : item))
          );
        }
      );
      socketInstance.on(
        "typing:update",
        ({ userId, typing }: { userId: string; typing: boolean }) => {
          setTypingUsers((prev) => ({ ...prev, [userId]: typing }));
        }
      );
      socketInstance.on(
        "presence:update",
        ({ users }: { workspaceId: string; users: string[] }) => {
          setPresence(users);
        }
      );
    };
    if (activeWorkspaceId && activeChannelId) connect();
    return () => {
      if (socketInstance) {
        socketInstance.emit("room:leave", {
          workspaceId: activeWorkspaceId,
          channelId: activeChannelId,
        });
        socketInstance.off();
      }
    };
  }, [activeWorkspaceId, activeChannelId]);

  const typedUsers = useMemo(() => {
    return Object.keys(typingUsers).filter((id) => typingUsers[id] && id !== effectiveUserId);
  }, [typingUsers, effectiveUserId]);

  const handleSearch = useCallback(async () => {
    if (!activeWorkspaceId || !searchQuery.trim()) return;
    const data = await apiFetch<{ results: Message[] }>(
      `/api/search?workspaceId=${activeWorkspaceId}&query=${encodeURIComponent(searchQuery)}`
    );
    setSearchResults(data.results);
  }, [activeWorkspaceId, searchQuery]);

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center text-neutral-200">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!userLoaded || !isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center text-neutral-200">
        <Loader2 className="h-6 w-6 animate-spin" />
        <span className="ml-3 text-sm text-neutral-400">Loading workspace...</span>
      </div>
    );
  }

  if (!effectiveSignedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-950 text-neutral-100">
        <div className="max-w-lg rounded-2xl border border-neutral-800 bg-neutral-900 p-10">
          <h1 className="text-3xl font-semibold">Pulsework Chat</h1>
          <p className="mt-3 text-sm text-neutral-400">
            Sign in to join your team workspaces, follow threads, and collaborate in
            real time.
          </p>
          <div className="mt-6">
            <Link
              href="/sign-in"
              className="inline-flex items-center gap-2 rounded-full bg-indigo-500 px-4 py-2 text-sm font-semibold text-white"
            >
              Continue with Clerk
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="flex h-screen">
        <aside className="w-64 border-r border-neutral-900 bg-neutral-950 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
                Workspaces
              </p>
              <h2 className="text-lg font-semibold">Pulsework</h2>
            </div>
            <UserButton />
          </div>
              <div className="mt-6 space-y-2">
                {workspaces.map((workspace) => (
                  <button
                    key={workspace.id}
                    onClick={() => setActiveWorkspaceId(workspace.id)}
                    className={cn(
                      "w-full rounded-lg px-3 py-2 text-left text-sm",
                      workspace.id === activeWorkspaceId
                        ? "bg-neutral-800 text-white"
                        : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
                    )}
                  >
                    {workspace.name}
                  </button>
                ))}
              </div>

              <div className="mt-8 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-neutral-500">
                <span>Channels</span>
                <button className="rounded-full border border-neutral-800 p-1 text-neutral-400">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-1">
                {channels.map((channel) => (
                  <button
                    key={channel.id}
                    onClick={() => setActiveChannelId(channel.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm",
                      channel.id === activeChannelId
                        ? "bg-neutral-800 text-white"
                        : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
                    )}
                  >
                    <Hash className="h-4 w-4" />
                    {channel.name}
                  </button>
                ))}
              </div>

              <div className="mt-8 rounded-xl border border-neutral-900 bg-neutral-900/40 p-4 text-xs text-neutral-400">
                <p className="font-semibold text-neutral-200">Presence</p>
                <p className="mt-2">{presence.length} teammates online</p>
              </div>
        </aside>

        <main className="flex flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-neutral-900 px-6 py-4">
            <div>
              <h1 className="text-lg font-semibold">#{activeChannel?.name || "general"}</h1>
              <p className="text-xs text-neutral-500">
                {activeChannel?.description || "Stay aligned with your team."}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search messages"
                  className="w-64 rounded-full border border-neutral-800 bg-neutral-900 px-4 py-2 text-sm text-neutral-200"
                />
                <button
                  onClick={handleSearch}
                  className="absolute right-2 top-2 text-neutral-400"
                >
                  <Search className="h-4 w-4" />
                </button>
                {searchResults.length > 0 && (
                  <div className="absolute left-0 top-12 w-full rounded-xl border border-neutral-900 bg-neutral-950 p-3 text-xs text-neutral-300 shadow-xl">
                    {searchResults.map((result) => (
                      <div key={result.id} className="border-b border-neutral-900 py-2">
                        <p className="line-clamp-2">{result.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={() => setShowNotifications((prev) => !prev)}
                className="relative rounded-full border border-neutral-800 p-2 text-neutral-200"
              >
                <Bell className="h-4 w-4" />
                {notifications.some((note) => !note.readAt) && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-indigo-500" />
                )}
              </button>
            </div>
          </header>

          <div className="flex flex-1 overflow-hidden">
            <section className="flex flex-1 flex-col">
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {nextCursor && (
                  <button
                    onClick={() => fetchMessages()}
                    className="mb-4 w-full rounded-lg border border-neutral-800 bg-neutral-900 py-2 text-xs uppercase tracking-[0.2em] text-neutral-400"
                  >
                    Load older messages
                  </button>
                )}
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className="group mb-4 rounded-xl border border-transparent px-3 py-2 hover:border-neutral-800"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-semibold text-neutral-100">
                          {message.userId === effectiveUserId
                            ? "You"
                            : message.displayName || message.userId.slice(0, 8)}
                        </p>
                        {editingMessageId === message.id ? (
                          <div className="mt-2 flex gap-2">
                            <input
                              value={editingBody}
                              onChange={(event) => setEditingBody(event.target.value)}
                              className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-neutral-200"
                            />
                            <button
                              onClick={handleEditSave}
                              className="rounded-lg bg-indigo-500 px-3 text-xs font-semibold"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <p className="text-sm text-neutral-300">{message.body}</p>
                        )}
                        {message.attachments && message.attachments.length > 0 && (
                          <div className="mt-2 space-y-1 text-xs text-indigo-300">
                            {message.attachments.map((file) => (
                              <a key={file.url} href={file.url} target="_blank">
                                {file.name}
                              </a>
                            ))}
                          </div>
                        )}
                        {message.editedAt && (
                          <span className="text-xs text-neutral-500">Edited</span>
                        )}
                        {message.reactions && message.reactions.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {message.reactions.map((reaction) => (
                              <button
                                key={reaction.emoji}
                                onClick={() => handleReaction(message.id, reaction.emoji)}
                                className="rounded-full border border-neutral-800 px-2 py-1 text-xs"
                              >
                                {reaction.emoji} {reaction.userIds.length}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2 opacity-0 transition group-hover:opacity-100">
                        <button
                          onClick={() => handleReaction(message.id, "\uD83D\uDD25")}
                          className="rounded-full border border-neutral-800 px-2 py-1 text-xs"
                        >
                          🔥
                        </button>
                        <button
                          onClick={() => {
                            setThreadParent(message);
                            fetchThreadMessages(message);
                          }}
                          className="rounded-full border border-neutral-800 px-2 py-1 text-xs"
                        >
                          <MessageSquareQuote className="h-4 w-4" />
                        </button>
                        {message.userId === effectiveUserId && (
                          <button
                            onClick={() => {
                              setEditingMessageId(message.id);
                              setEditingBody(message.body);
                            }}
                            className="rounded-full border border-neutral-800 px-2 py-1 text-xs"
                          >
                            Edit
                          </button>
                        )}
                        {message.userId === effectiveUserId && (
                          <button
                            onClick={async () => {
                              await apiFetch(`/api/messages/${message.id}`, {
                                method: "DELETE",
                              });
                              setMessages((prev) => prev.filter((item) => item.id !== message.id));
                              const socket = await getSocket();
                              socket.emit("message:delete", {
                                channelId: activeChannelId,
                                messageId: message.id,
                              });
                            }}
                            className="rounded-full border border-neutral-800 px-2 py-1 text-xs text-red-300"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {typedUsers.length > 0 && (
                  <p className="text-xs text-neutral-500">
                    {typedUsers.length} teammate(s) typing...
                  </p>
                )}
                <div ref={bottomRef} />
              </div>

              <div className="border-t border-neutral-900 px-6 py-4">
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    multiple
                    onChange={(event) =>
                      setAttachments(event.target.files ? Array.from(event.target.files) : [])
                    }
                    className="text-xs text-neutral-400"
                  />
                  <input
                    value={composer}
                    onChange={(event) => handleTyping(event.target.value)}
                    placeholder="Type your message"
                    className="flex-1 rounded-full border border-neutral-800 bg-neutral-900 px-4 py-2 text-sm text-neutral-200"
                  />
                  <button
                    onClick={threadParent ? handleSendReply : handleSend}
                    className="rounded-full bg-indigo-500 px-4 py-2 text-sm font-semibold"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>

            {threadParent && (
              <aside className="w-96 border-l border-neutral-900 bg-neutral-950 px-6 py-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Thread</h3>
                  <button onClick={() => setThreadParent(null)} className="text-xs">
                    Close
                  </button>
                </div>
                <div className="mt-3 rounded-xl border border-neutral-900 bg-neutral-900/40 p-3">
                  <p className="text-sm font-semibold">Original</p>
                  <p className="text-sm text-neutral-300">{threadParent.body}</p>
                </div>
                <div className="mt-4 space-y-3">
                  {threadMessages.map((message) => (
                    <div key={message.id} className="rounded-xl border border-neutral-900 p-3">
                      <p className="text-xs text-neutral-500">
                        {message.userId === effectiveUserId
                          ? "You"
                          : message.displayName || message.userId.slice(0, 8)}
                      </p>
                      <p className="text-sm text-neutral-200">{message.body}</p>
                    </div>
                  ))}
                </div>
              </aside>
            )}
          </div>
        </main>

        {showNotifications && (
          <aside className="absolute right-6 top-20 w-80 rounded-xl border border-neutral-900 bg-neutral-950 p-4 shadow-xl">
            <h4 className="text-sm font-semibold">Notifications</h4>
            <div className="mt-3 space-y-2">
              {notifications.map((note) => (
                <div
                  key={note.id}
                  className={cn(
                    "rounded-lg border border-neutral-900 p-3 text-xs text-neutral-400",
                    !note.readAt && "border-indigo-500/40"
                  )}
                >
                  <p>New activity in a channel.</p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.2em]">
                    {new Date(note.createdAt).toLocaleTimeString()}
                  </p>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
