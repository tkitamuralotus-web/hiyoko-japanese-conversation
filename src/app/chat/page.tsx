import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatRoom } from "@/components/chat/chat-room";

export const metadata: Metadata = {
  title: "Level1 Bird House | HIYOKO先生の日本語会話教室",
  description: "HIYOKO先生と日本語でお話ししましょう。",
};

export default function ChatPage() {
  return (
    <Suspense fallback={<div>読み込み中...</div>}>
      <ChatRoom />
    </Suspense>
  );
}