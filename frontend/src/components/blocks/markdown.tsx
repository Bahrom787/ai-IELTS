import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

/** Drops react-markdown's `node` prop so it is not forwarded to DOM elements. */
function rest<P extends { node?: unknown }>(props: P): Omit<P, "node"> {
  const { node, ...others } = props;
  void node;
  return others;
}

const components: Components = {
  h1: (props) => <h3 {...rest(props)} className={cn("mt-5 mb-2 font-serif text-xl font-semibold first:mt-0", props.className)} />,
  h2: (props) => <h3 {...rest(props)} className={cn("mt-5 mb-2 font-serif text-lg font-semibold first:mt-0", props.className)} />,
  h3: (props) => <h4 {...rest(props)} className={cn("mt-4 mb-1.5 font-semibold first:mt-0", props.className)} />,
  h4: (props) => <h5 {...rest(props)} className={cn("mt-3 mb-1 font-semibold first:mt-0", props.className)} />,
  p: (props) => <p {...rest(props)} className={cn("my-2.5 leading-relaxed first:mt-0 last:mb-0", props.className)} />,
  ul: (props) => <ul {...rest(props)} className={cn("my-2.5 list-disc space-y-1 pl-5 marker:text-primary/70", props.className)} />,
  ol: (props) => <ol {...rest(props)} className={cn("my-2.5 list-decimal space-y-1 pl-5 marker:text-muted-foreground", props.className)} />,
  li: (props) => <li {...rest(props)} className={cn("leading-relaxed [&>p]:my-1", props.className)} />,
  a: (props) => (
    <a {...rest(props)} className={cn("font-medium text-primary underline underline-offset-4", props.className)} target="_blank" rel="noopener noreferrer nofollow" />
  ),
  strong: (props) => <strong {...rest(props)} className={cn("font-semibold text-foreground", props.className)} />,
  blockquote: (props) => <blockquote {...rest(props)} className={cn("my-3 border-l-2 border-primary/40 pl-4 italic text-muted-foreground", props.className)} />,
  hr: () => <hr className="my-4 border-border" />,
  code: (props) => {
    const block = /language-/.test(props.className ?? "");
    return block ? (
      <code {...rest(props)} className={cn("font-mono text-[13px]", props.className)} />
    ) : (
      <code {...rest(props)} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground" />
    );
  },
  pre: (props) => <pre {...rest(props)} className={cn("my-3 overflow-x-auto rounded-xl border bg-muted/60 p-3.5 font-mono text-[13px] leading-relaxed", props.className)} />,
  table: (props) => (
    <div className="my-3 overflow-x-auto rounded-xl border">
      <table {...rest(props)} className={cn("w-full text-sm", props.className)} />
    </div>
  ),
  thead: (props) => <thead {...rest(props)} className={cn("bg-muted/60", props.className)} />,
  th: (props) => <th {...rest(props)} className={cn("border-b px-3 py-2 text-left font-semibold", props.className)} />,
  td: (props) => <td {...rest(props)} className={cn("border-b px-3 py-2 align-top [tr:last-child_&]:border-0", props.className)} />,
};

/** Renders untrusted markdown (AI output) safely: no raw HTML, GFM tables and lists. */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("text-[15px] break-words", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  );
}
