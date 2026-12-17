import { Fragment } from "react";
import type { Block, Inline } from "@/features/content/markdown";

function Inlines({ inlines }: { inlines: Inline[] }) {
  return (
    <>
      {inlines.map((part, i) =>
        part.bold ? (
          <strong key={i} className="text-wine font-semibold">
            {part.text}
          </strong>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

/** Renders parsed article blocks as semantic elements. Text is always escaped by React. */
export function ArticleBody({ blocks }: { blocks: Block[] }) {
  return (
    <div className="text-foreground/90 max-w-[65ch] text-[1.0625rem] leading-[1.75]">
      {blocks.map((block, i) => {
        if (block.type === "heading") {
          return block.level === 2 ? (
            <h2 key={i} id={block.id} className="text-title mt-12 mb-4 scroll-mt-28 first:mt-0">
              {block.text}
            </h2>
          ) : (
            <h3 key={i} id={block.id} className="font-display mt-8 mb-3 scroll-mt-28 text-2xl">
              {block.text}
            </h3>
          );
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List
              key={i}
              className={
                block.ordered
                  ? "marker:text-primary marker:font-display mt-5 list-decimal space-y-2 pl-6 marker:text-lg"
                  : "marker:text-accent mt-5 list-disc space-y-2 pl-6"
              }
            >
              {block.items.map((item, j) => (
                <li key={j} className="pl-1">
                  <Inlines inlines={item} />
                </li>
              ))}
            </List>
          );
        }
        return (
          <p
            key={i}
            className={
              i === 0
                ? "font-display text-wine text-[1.45rem] leading-snug sm:text-[1.6rem]"
                : "mt-5"
            }
          >
            <Inlines inlines={block.inlines} />
          </p>
        );
      })}
    </div>
  );
}
