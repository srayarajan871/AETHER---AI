import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[#E9E6F2] bg-[#F5F3FC] text-[#27243A]">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#F0EEFA] text-xs text-[#65627A] border-b border-[#E9E6F2]">
        <span className="font-mono uppercase tracking-wider text-[11px]">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 hover:text-[#27243A] transition"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#269B76]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono leading-relaxed text-[#27243A]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="prose prose-sm max-w-none break-words leading-relaxed text-[#27243A] prose-headings:text-[#27243A] prose-strong:text-[#27243A] prose-p:text-[#27243A] prose-li:text-[#27243A]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || "");
            const codeText = String(children).replace(/\n$/, "");
            if (match || codeText.includes("\n")) {
              return <CodeBlock language={match?.[1] || ""} code={codeText} />;
            }
            return (
              <code
                className="px-1.5 py-0.5 rounded-md bg-[#F0EEFA] font-mono text-xs text-[#5B44B8]"
                {...props}
              >
                {children}
              </code>
            );
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#5B44B8] hover:underline"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
