// Janela presa a um botão. Quem escolhe o lado é o CSS, com as medidas do botão.
export function popup(button, box, onOpen) {
  const place = () => {
    const a = button.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    box.style.setProperty('--above', `${clientHeight - a.top + 8}px`);
    box.style.setProperty('--below', `${a.bottom + 8}px`);
    box.style.setProperty('--right', `${clientWidth - a.right}px`);
  };
  button.setAttribute('popovertarget', box.id);
  box.addEventListener('beforetoggle', (e) => {
    if (e.newState !== 'open') return;
    place();
    onOpen?.();
  });
  addEventListener('resize', () => { if (box.matches(':popover-open')) place(); });
  document.body.append(box);
}
