import { Suspense } from "react";
import { BoardRoute, BoardSkeleton } from "@/components/board";

export default function ProjectPage() {
  // The project id is only known at request time, and the board itself lives in
  // the browser database, so the server sends the skeleton as the static shell.
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <BoardRoute />
    </Suspense>
  );
}
