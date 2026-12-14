import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanMarkup, plainText, tokenize } from "./markup.ts";

test("only italics, bold and line breaks survive cleaning", () => {
  assert.equal(cleanMarkup(' <I>a</I><br/>b <span class="x">c</span><script>d</script><EM>e</EM> '), "<i>a</i><br>b cd<i>e</i>");
});

test("tokens carry their styles, and breaks are their own token", () => {
  assert.deepEqual(tokenize("a <b>b <i>c</i></b><br>d"), [
    { kind: "text", text: "a ", italic: false, bold: false, sup: false, lost: false },
    { kind: "text", text: "b ", italic: false, bold: true, sup: false, lost: false },
    { kind: "text", text: "c", italic: true, bold: true, sup: false, lost: false },
    { kind: "break" },
    { kind: "text", text: "d", italic: false, bold: false, sup: false, lost: false },
  ]);
  assert.equal(plainText("a <b>b</b><br>c"), "a b\nc");
  // Superscripts, which the reader adds for the Sāmaveda's numerals in Bengali script; cleaning still drops them.
  assert.deepEqual(tokenize("অ<sup>২</sup>গ্ন"), [
    { kind: "text", text: "অ", italic: false, bold: false, sup: false, lost: false },
    { kind: "text", text: "২", italic: false, bold: false, sup: true, lost: false },
    { kind: "text", text: "গ্ন", italic: false, bold: false, sup: false, lost: false },
  ]);
  assert.equal(cleanMarkup("a<sup>2</sup>"), "a2");
  // Cuneiform signs restored in a break, which the reader fades; they're still text.
  assert.deepEqual(tokenize("<s>𒃻 𒅘</s>𒁀"), [
    { kind: "text", text: "𒃻 𒅘", italic: false, bold: false, sup: false, lost: true },
    { kind: "text", text: "𒁀", italic: false, bold: false, sup: false, lost: false },
  ]);
  assert.equal(plainText("<s>𒃻</s>𒁀"), "𒃻𒁀");
});
