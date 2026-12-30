(() => {
  const contactLink = document.querySelector('[data-contact-academy]');
  const dialog = document.createElement('dialog');
  if (!contactLink || typeof dialog.showModal !== 'function') return;

  dialog.className = 'academy-contact-dialog';
  dialog.setAttribute('aria-labelledby', 'academy-contact-title');
  dialog.innerHTML = `
    <h2 id="academy-contact-title">How would you like to contact us?</h2>
    <a data-contact-email autofocus>Email the academy</a>
    <h3>Call the academy</h3>
    <ul>
      <li>Priti Ma’am: <a href="tel:+919818232274">98182 32274</a></li>
      <li>Priti Ma’am: <a href="tel:+917838784022">78387 84022</a></li>
      <li>Pooja Ma’am: <a href="tel:+919873566921">98735 66921</a></li>
    </ul>
    <form method="dialog">
      <button class="button button-outline">Close</button>
    </form>
  `;
  dialog.querySelector('[data-contact-email]').href = contactLink.href;
  document.body.append(dialog);

  contactLink.setAttribute('aria-haspopup', 'dialog');
  contactLink.addEventListener('click', (event) => {
    event.preventDefault();
    dialog.showModal();
  });
})();
