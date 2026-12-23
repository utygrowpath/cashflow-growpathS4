export function showModalWithContainerFocus(dialog: HTMLDialogElement) {
  dialog.tabIndex = -1;
  dialog.showModal();
  dialog.focus({ preventScroll: true });
}
