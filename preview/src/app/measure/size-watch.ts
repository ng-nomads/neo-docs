import { ShellBridge } from '../bridge/shell-bridge';
import { pageHeight } from './parts/part-rects';

/**
 * Posts the page height on every resize, with no animation frame: the browser pauses animation
 * frames in an iframe that is out of view, and examples and the variant grid are often below the fold.
 */
export function watchSize(bridge: ShellBridge): void {
  let last = 0;
  const post = () => {
    const height = pageHeight();
    if (height === last) return;
    last = height;
    bridge.post({ type: 'size', height, isCut: false });
  };
  new ResizeObserver(post).observe(document.body);
  document.fonts?.ready.then(post);
  post();
}
