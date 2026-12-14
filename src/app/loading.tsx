import AncientGlyph from "@/components/brand/AncientGlyph";

/** Shown while a page is on its way. The glyph writes itself in stroke order. */
export default function Loading() {
  return (
    <main className="flex flex-1 items-center justify-center" role="status">
      <AncientGlyph state="writing" size={72} label="Loading" />
    </main>
  );
}
