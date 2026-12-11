import React, { useLayoutEffect, useRef } from 'react';

export default function DialogFrame({ label, width, onClose, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={label} onCancel={event => { event.preventDefault(); onClose(); }}
      className={`fh-dialog fh-panel ${width}`}>
      {children}
    </dialog>
  );
}
