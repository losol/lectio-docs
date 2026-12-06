import { useEffect, useRef, useState } from 'react';

import { mountFence } from '@eventuras/lectio-docs/plugins/runtime';
import type { MarkdownCodeBlockProps } from '@eventuras/markdown';
import { CodeBlock } from '@eventuras/ratio-ui/core/CodeBlock';

import { plugins } from '../plugins.generated';
import { holdFence } from './fence-holds';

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
 * when it fails — the block shows as ordinary code, or as the placeholder its
 * plugin gave the fence when its code isn't written for readers.
 *
 * Each mount draws into an element of its own, appended here and removed on
 * dispose. A render that finishes after its block has changed (new source,
 * client-side navigation, StrictMode's mount, unmount, mount) can then only
 * touch a detached element, never the one the current render owns.
 * mountFence owns the rest: a block disposed of before its plugin has loaded
 * draws nothing, and one disposed of mid-render is cleaned up when it ends.
 */
function PluginFence(props: MarkdownCodeBlockProps) {
  const { language, code } = props;
  const placeholder = plugins.placeholderFor(language);
  const target = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const container = target.current;
    if (!container) return;
    setRendered(false);
    const element = container.appendChild(document.createElement('div'));
    const dispose = mountFence(plugins, element, {
      language,
      source: code,
      onRendered: () => setRendered(true),
      hold: holdFence,
    });
    return () => {
      dispose();
      element.remove();
    };
  }, [language, code]);

  return (
    <div className="docs-fence" data-language={language}>
      <div ref={target} className="docs-fence-output" />
      {!rendered &&
        (placeholder === undefined ? (
          <CodeBlock {...props} />
        ) : (
          <p className="docs-fence-placeholder">{placeholder}</p>
        ))}
    </div>
  );
}
