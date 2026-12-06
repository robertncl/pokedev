import { useEffect, useRef } from 'react';

// Plays the exit transition (`[data-closing]` in index.css) before closing.
// Exit transitions on the top layer aren't supported everywhere, so this
// works the same in every browser instead of relying on them.
export async function closeWithTransition(dialog) {
  if (!dialog?.open || dialog.hasAttribute('data-closing')) return;
  dialog.setAttribute('data-closing', '');
  const transitions = (dialog.getAnimations?.({ subtree: true }) ?? []).filter((a) => a.effect?.target === dialog);
  await Promise.race([
    Promise.allSettled(transitions.map((a) => a.finished)),
    new Promise((resolve) => setTimeout(resolve, 500)),
  ]);
  dialog.close();
}

// A <dialog> shown as a modal on mount. Spread `dialogProps` onto it, and
// pass the component's onClose as its onClose. `requestClose` plays the exit
// transition, and so do Esc and backdrop clicks.
export function useModalDialog() {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  const requestClose = () => closeWithTransition(ref.current);

  // Esc, and backdrop clicks via closedby="any", arrive as cancel events:
  // route them through the animated close.
  const onCancel = (e) => {
    e.preventDefault();
    requestClose();
  };

  // Light dismiss where `closedby` isn't supported: backdrop clicks target the
  // dialog itself, outside its box.
  const onClick = (e) => {
    if ('closedBy' in HTMLDialogElement.prototype || e.target !== e.currentTarget) return;
    const box = e.currentTarget.getBoundingClientRect();
    const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (!inside) requestClose();
  };

  return { requestClose, dialogProps: { ref, closedby: 'any', onCancel, onClick } };
}
