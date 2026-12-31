(() => {
  const dialog = document.querySelector("#welcome-source");
  const endpoint = dialog?.dataset.endpoint || "";
  if (
    !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(
      endpoint,
    ) ||
    typeof dialog.showModal !== "function" ||
    (location.hash && location.hash !== "#top")
  )
    return;

  const sessionKey = "eduwave-welcome-source-shown";
  try {
    if (sessionStorage.getItem(sessionKey)) return;
    sessionStorage.setItem(sessionKey, "1");
  } catch (_) {
    return;
  }

  const form = dialog.querySelector("form");
  const status = dialog.querySelector('[role="status"]');
  const save = form.querySelector('[type="submit"]');
  const responseId = crypto.randomUUID();
  let pending = false;
  let saved = false;

  function selection() {
    return new FormData(form).get("source");
  }

  async function record(source) {
    if (!source || pending || saved) return;
    pending = true;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ id: responseId, source }),
        credentials: "omit",
        keepalive: true,
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok || !(await response.json()).ok)
        throw Error("Answer was not saved.");
      saved = true;
    } finally {
      pending = false;
    }
  }

  form.addEventListener("change", () => {
    save.disabled = pending || !selection();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const source = selection();
    if (!source || pending) return;
    save.disabled = true;
    status.textContent = "Saving your answer…";
    try {
      await record(source);
      if (dialog.open) dialog.close();
    } catch (_) {
      status.textContent = "Couldn’t save your answer. Try again or skip.";
    } finally {
      save.disabled = false;
    }
  });

  for (const button of dialog.querySelectorAll("[data-welcome-skip]")) {
    button.addEventListener("click", () => dialog.close());
  }
  const trialAction = dialog.querySelector("[data-welcome-trial]");
  const worksheetTrial = document.querySelector("#worksheet-trial");
  if (worksheetTrial) trialAction.href = worksheetTrial.href.split("?")[0];
  trialAction.addEventListener("click", () => {
    void record(selection()).catch(() => {});
    dialog.close();
  });
  dialog
    .querySelector("[data-welcome-contact]")
    .addEventListener("click", (event) => {
      const contact = document.querySelector("[data-contact-academy]");
      if (contact) event.preventDefault();
      void record(selection()).catch(() => {});
      dialog.close();
      contact?.click();
    });
  dialog.showModal();
})();
