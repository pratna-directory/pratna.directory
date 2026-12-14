import { Fragment } from "react";
import type { TransmissionNode } from "@/types/pratnakosha";
import FormText from "./FormText";

/** A stage's parts on one line, such as "প্র- + -গ- + -ত্ন", with a lost part struck through. */
export default function PartsFormula({ parts, size }: { parts: TransmissionNode[][]; size: "sm" | "lg" }) {
  return (
    <>
      {parts.map((path, index) => {
        const part = path[path.length - 1];
        if (!part) return null;
        return (
          <Fragment key={index}>
            {index > 0 && (
              <span aria-hidden="true" className="text-muted">
                +
              </span>
            )}
            <FormText node={part} size={size} className={part.lost ? "text-muted line-through decoration-1" : ""} />
          </Fragment>
        );
      })}
    </>
  );
}
