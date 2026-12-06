import { useEffect, useRef, useState } from 'react';

import { mountFence } from '@eventuras/lectio-docs/plugins/runtime';
import type { MarkdownCodeBlockProps } from '@eventuras/markdown';
import { CodeBlock } from '@eventuras/ratio-ui/core/CodeBlock';

import { plugins } from '../plugins.generated';

/** Whether any configured plugin renders fenced blocks at all. */
export const hasPluginFences = plugins.fences.length > 0;

/**
 * `codeBlock` for MarkdownContent: a fence a plugin claims goes to that
 * plugin, every other one renders exactly as it would without plugins
 * (ratio-ui's CodeBlock is the markdown package's own default).
 */
export function DocCodeBlock(props: MarkdownCodeBlockProps) {
  return plugins.hasFence(props.language) ? <PluginFence {...props} /> : <CodeBlock {...props} />;
}

/**
 * The React side of the plugin contract. The plugin draws into an element
 * React renders empty and never touches again, so the two can't fight over
 * the DOM. Until the plugin has drawn — on the server, without JavaScript, or
 * when it fails — the block shows as ordinary code.
 *
 * mountFence owns the rest: a block unmounted before its plugin has loaded
 * draws nothing, which is also what keeps StrictMode's mount, unmount, mount
 * from drawing twice.
 */
function PluginFence(props: MarkdownCodeBlockProps) {
  const { language, code } = props;
  const target = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    setRendered(false);
    return mountFence(plugins, element, {
      language,
      source: code,
      onRendered: () => setRendered(true),
    });
  }, [language, code]);

  return (
    <div className="docs-fence" data-language={language}>
      <div ref={target} className="docs-fence-output" />
      {!rendered && <CodeBlock {...props} />}
    </div>
  );
}
