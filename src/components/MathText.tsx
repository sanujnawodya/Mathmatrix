import React, { useMemo } from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
}

export const MathText: React.FC<MathTextProps> = ({ text }) => {
  const parsedSegments = useMemo(() => {
    if (!text) return [];

    // Match display math ($$ ... $$) or inline math ($ ... $)
    const regex = /(\$\$[\s\S]*?\$\$|\$[\s\S]*?\$)/g;
    const parts = text.split(regex);

    return parts.map((part, index) => {
      if (part.startsWith("$$") && part.endsWith("$$")) {
        const math = part.slice(2, -2).trim();
        try {
          const html = katex.renderToString(math, {
            displayMode: true,
            throwOnError: false,
          });
          return { type: "math-display", content: html, raw: part, key: index };
        } catch (e) {
          return { type: "error", content: part, raw: part, key: index };
        }
      } else if (part.startsWith("$") && part.endsWith("$")) {
        const math = part.slice(1, -1).trim();
        try {
          const html = katex.renderToString(math, {
            displayMode: false,
            throwOnError: false,
          });
          return { type: "math-inline", content: html, raw: part, key: index };
        } catch (e) {
          return { type: "error", content: part, raw: part, key: index };
        }
      } else {
        return { type: "text", content: part, raw: part, key: index };
      }
    });
  }, [text]);

  return (
    <span className="inline-block max-w-full">
      {parsedSegments.map((seg) => {
        if (seg.type === "math-display") {
          return (
            <div
              key={seg.key}
              className="my-3 overflow-x-auto text-amber-400 select-all py-1 scrollbar-thin scrollbar-thumb-amber-500/50"
              dangerouslySetInnerHTML={{ __html: seg.content }}
            />
          );
        } else if (seg.type === "math-inline") {
          return (
            <span
              key={seg.key}
              className="mx-1 inline-block text-amber-400 select-all font-medium"
              dangerouslySetInnerHTML={{ __html: seg.content }}
            />
          );
        } else {
          return (
            <span key={seg.key} className="whitespace-pre-wrap leading-relaxed">
              {seg.content}
            </span>
          );
        }
      })}
    </span>
  );
};
