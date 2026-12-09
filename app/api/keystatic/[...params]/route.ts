import { makeRouteHandler } from "@keystatic/next/route-handler";
import { isEditorAvailable } from "@/lib/editor";
import config from "../../../../keystatic.config";

function editorUnavailable() {
  return new Response("Not Found", { status: 404 });
}

// Only build Keystatic's handler when the editor is on: in a production build
// it throws if GitHub mode is missing its secrets, and local mode can't write
// to a deployed filesystem.
export const { GET, POST } = isEditorAvailable
  ? makeRouteHandler({ config })
  : { GET: editorUnavailable, POST: editorUnavailable };
