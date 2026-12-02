// Caption behavior adapted from my-brain's BaseLayout.astro.
// See THIRD_PARTY_NOTICES.md. Focus events add the same feedback for keyboard users.
export function bindLocalGraphs() {
  document.querySelectorAll<HTMLElement>('.local-graph-card').forEach((card) => {
    const caption = card.querySelector<HTMLElement>('[data-lg-caption]');
    if (!caption) return;
    const defaultText = caption.textContent ?? '';
    card.querySelectorAll<SVGAElement>('[data-lg-title]').forEach((node) => {
      const show = () => {
        const kind = node.getAttribute('data-lg-kind') ?? '';
        const title = node.getAttribute('data-lg-title') ?? '';
        caption.textContent = `${kind}：${title}`;
      };
      const reset = () => { caption.textContent = defaultText; };
      node.addEventListener('mouseenter', show);
      node.addEventListener('mouseleave', reset);
      node.addEventListener('focus', show);
      node.addEventListener('blur', reset);
    });
  });
}
