import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import {
  criticMarkdownToEditorState,
  editorStateToCriticMarkdown,
} from "../src/critic-markup";
import { createEditorExtensions } from "../src/editor-extensions";

// A review (local or remote) saves whatever the live editor serializes after
// an ordinary edit. Reactions must survive that path, not just a direct
// parse -> serialize, in both inline and endmatter metadata forms.
function saveAfterEdit(markdown: string): string {
  const { doc, comments, frontmatter, endmatter } =
    criticMarkdownToEditorState(markdown);
  const editor = new Editor({
    extensions: createEditorExtensions(""),
    content: doc,
  });
  try {
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editor.commands.insertContent(" More.");
    // Mirrors PageCard's save, which passes the parsed front/endmatter along.
    return editorStateToCriticMarkdown(editor.getJSON(), comments, {
      frontmatter,
      endmatter,
    });
  } finally {
    editor.destroy();
  }
}

describe("comment reactions survive an editor save", () => {
  it("keeps an inline reaction after an unrelated edit", () => {
    const saved = saveAfterEdit(
      'Hello {==world==}{>>Nice!<<}{id="c1" by="user" at="2026-11-29T10:00:00.000Z" reaction="clarify"}.\n',
    );
    expect(saved).toContain('reaction="clarify"');
    expect(
      criticMarkdownToEditorState(saved).comments.get("c1")?.reaction,
    ).toBe("clarify");
  });

  it("keeps an endmatter reaction after an unrelated edit", () => {
    const saved = saveAfterEdit(
      [
        "Hello {==world==}{>>Nice!<<}{#c1}.",
        "",
        "---",
        "comments:",
        "  c1:",
        "    by: AI",
        '    at: "2026-11-29T10:00:00.000Z"',
        "    reaction: down",
        "",
      ].join("\n"),
    );
    expect(saved).toMatch(/^ {4}reaction: down$/m);
    expect(
      criticMarkdownToEditorState(saved).comments.get("c1")?.reaction,
    ).toBe("down");
  });
});
