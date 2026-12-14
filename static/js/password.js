// Password generation in the browser. Nothing leaves the device.
(function () {
  const SETS = {
    digits: "0123456789",
    lowercase: "abcdefghijklmnopqrstuvwxyz",
    uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  };
  const ORDER = ["digits", "lowercase", "uppercase", "special"];
  const SIMILAR_CHARACTERS = "oO01lI";
  const COPY_RESET_MS = 1600;

  function randomIndex(max) {
    const limit = Math.floor(4294967296 / max) * max;
    const buffer = new Uint32Array(1);
    let value;
    do {
      crypto.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return value % max;
  }

  function pick(characters) {
    return characters[randomIndex(characters.length)];
  }

  function shuffle(characters) {
    for (let index = characters.length - 1; index > 0; index -= 1) {
      const swap = randomIndex(index + 1);
      const current = characters[index];
      characters[index] = characters[swap];
      characters[swap] = current;
    }
    return characters;
  }

  function buildPools(form, excludeSimilar) {
    const clean = (text) => Array.from(text)
      .filter((character) => !excludeSimilar || !SIMILAR_CHARACTERS.includes(character))
      .join("");
    const specials = Array.from(
      form.querySelectorAll('input[name="special"]:checked'),
      (input) => input.value,
    ).join("");
    return {
      digits: clean(SETS.digits),
      lowercase: clean(SETS.lowercase),
      uppercase: clean(SETS.uppercase),
      special: clean(specials),
    };
  }

  function generatePassword(length, pools, required) {
    const union = Array.from(new Set(required.map((key) => pools[key]).join(""))).join("");
    const characters = required.map((key) => pick(pools[key]));
    while (characters.length < length) {
      characters.push(pick(union));
    }
    return shuffle(characters).slice(0, length).join("");
  }

  function generatePasswords({ length, count, pools, required }) {
    if (length < required.length) {
      throw new Error("length");
    }
    return Array.from({ length: count }, () => generatePassword(length, pools, required));
  }

  async function writeClipboard(text) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_error) {
        // Fall back to the selection method below.
      }
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.inset = "0 auto auto -9999px";
    document.body.append(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (_error) {
      copied = false;
    }
    area.remove();
    return copied;
  }

  function copyIcon() {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("button-icon");
    const back = document.createElementNS(namespace, "path");
    back.setAttribute("d", "M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5");
    const front = document.createElementNS(namespace, "rect");
    front.setAttribute("x", "9");
    front.setAttribute("y", "9");
    front.setAttribute("width", "12");
    front.setAttribute("height", "12");
    front.setAttribute("rx", "2.5");
    svg.append(back, front);
    return svg;
  }

  function copyLabel(text) {
    const label = document.createElement("span");
    label.className = "copy-label";
    label.textContent = text;
    return label;
  }

  function init() {
    const form = document.querySelector("#password-form");
    if (!form) {
      return;
    }
    const specialBlock = form.querySelector("#specials-block");
    const specialToggle = form.querySelector("#toggle-specials");
    const specialCheckbox = form.querySelector('input[name="set"][value="special"]');
    const specialInputs = Array.from(form.querySelectorAll('input[name="special"]'));
    const excludeSimilar = form.querySelector("#exclude-similar");
    const lengthField = form.querySelector("#password-length");
    const countField = form.querySelector("#password-count");
    const errorBox = form.querySelector("#form-error");
    const list = document.querySelector("#password-list");
    const empty = document.querySelector("#result-empty");
    const copyAll = document.querySelector("#copy-all");
    const copyAllStatus = document.querySelector("#copy-all-status");
    const copyPreviewField = document.querySelector("#copy-preview-field");
    const copyPreview = document.querySelector("#copy-preview");
    const resultTitle = document.querySelector("#result-title");
    const statusBox = document.querySelector("#status");
    const i18n = window.siteI18n;

    let passwords = [];
    let copiedButton = null;
    let copiedTimer = 0;
    let copyFeedbackTimer = 0;

    const message = (key, params) => (i18n ? i18n.translate(key, params) : key);

    function showError(key) {
      errorBox.dataset.key = key;
      errorBox.textContent = message(key);
      errorBox.hidden = false;
      form.querySelector("#submit-button").setAttribute("aria-describedby", "form-error");
      if (i18n) {
        i18n.setStatus("", "info");
      }
    }

    function clearError() {
      errorBox.hidden = true;
      errorBox.textContent = "";
    }

    function setStatus(key, state, params) {
      if (i18n) {
        i18n.setStatus(key, state, params);
        return;
      }
      statusBox.textContent = key;
      statusBox.dataset.state = state;
    }

    function showCopyFeedback(key, state) {
      window.clearTimeout(copyFeedbackTimer);
      copyAllStatus.textContent = message(key);
      copyAllStatus.dataset.state = state;
      copyFeedbackTimer = window.setTimeout(() => {
        copyFeedbackTimer = 0;
        copyAllStatus.textContent = "";
        delete copyAllStatus.dataset.state;
      }, COPY_RESET_MS);
    }

    function resetCopyButton(button) {
      if (!button) {
        return;
      }
      button.dataset.copied = "false";
      const label = button.querySelector(".copy-label");
      if (label) {
        label.textContent = message("result.copy");
      }
      if (copiedButton === button) {
        copiedButton = null;
      }
    }

    function markCopied(button) {
      if (copiedButton && copiedButton !== button) {
        resetCopyButton(copiedButton);
      }
      window.clearTimeout(copiedTimer);
      button.dataset.copied = "true";
      button.querySelector(".copy-label").textContent = message("result.copied");
      copiedButton = button;
      copiedTimer = window.setTimeout(() => resetCopyButton(button), COPY_RESET_MS);
    }

    function renderButtons() {
      list.querySelectorAll(".copy-button").forEach((button) => {
        button.querySelector(".copy-label").textContent = message("result.copy");
        button.dataset.copied = "false";
      });
    }

    function drawCopyPreview(results) {
      copyPreview.value = results.join("\n");
      copyPreviewField.hidden = results.length === 0;
      if (results.length > 0) {
        copyPreview.style.height = "auto";
        copyPreview.style.height = `${copyPreview.scrollHeight}px`;
      }
    }

    function drawList(results) {
      window.clearTimeout(copiedTimer);
      copiedTimer = 0;
      copiedButton = null;
      passwords = results;
      list.textContent = "";
      results.forEach((password, index) => {
        const item = document.createElement("li");
        item.className = "password-item";

        const value = document.createElement("span");
        value.className = "password-value";
        value.id = `password-value-${index}`;
        value.textContent = password;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "copy-button";
        button.append(copyIcon(), copyLabel(message("result.copy")));
        button.dataset.copied = "false";
        button.setAttribute("aria-describedby", value.id);
        button.addEventListener("click", async () => {
          const copied = await writeClipboard(password);
          if (!copied) {
            showCopyFeedback("errors.copyFailed", "error");
            return;
          }
          markCopied(button);
        });

        item.append(value, button);
        list.append(item);
      });
      list.hidden = results.length === 0;
      empty.hidden = results.length > 0;
      copyAll.disabled = results.length === 0;
      drawCopyPreview(results);
    }

    function render(results) {
      drawList(results);
      setStatus(
        results.length === 1 ? "result.generatedOne" : "result.generated",
        "success",
        { count: results.length },
      );
      resultTitle.focus({ preventScroll: true });
    }

    function selectedTypes() {
      return ORDER.filter((key) => {
        if (key === "special") {
          return specialCheckbox.checked;
        }
        const input = form.querySelector(`input[name="set"][value="${key}"]`);
        return Boolean(input?.checked);
      });
    }

    function submit() {
      clearError();
      const required = selectedTypes();
      if (required.length === 0) {
        showError("errors.noSet");
        return;
      }
      const pools = buildPools(form, excludeSimilar.checked);
      if (required.includes("special") && pools.special.length === 0) {
        showError("errors.noSpecial");
        return;
      }
      const missing = required.filter((key) => pools[key].length === 0);
      if (missing.length > 0) {
        showError("errors.noSet");
        return;
      }
      try {
        render(generatePasswords({
          length: Number(lengthField.value),
          count: Number(countField.value),
          pools,
          required,
        }));
      } catch (_error) {
        showError("errors.noSet");
      }
    }

    function syncSpecialBlock() {
      const enabled = specialCheckbox.checked;
      specialBlock.hidden = !enabled;
      specialBlock.disabled = !enabled;
      const allChecked = specialInputs.every((input) => input.checked);
      specialToggle.textContent = message(allChecked ? "specials.uncheckAll" : "specials.checkAll");
      specialToggle.disabled = !enabled;
    }

    specialToggle.addEventListener("click", () => {
      const allChecked = specialInputs.every((input) => input.checked);
      specialInputs.forEach((input) => {
        input.checked = !allChecked;
      });
      syncSpecialBlock();
    });

    specialCheckbox.addEventListener("change", syncSpecialBlock);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submit();
    });

    copyAll.addEventListener("click", async () => {
      if (passwords.length === 0) {
        return;
      }
      const copied = await writeClipboard(copyPreview.value);
      if (!copied) {
        showCopyFeedback("errors.copyFailed", "error");
        return;
      }
      showCopyFeedback("result.copied", "success");
    });

    if (i18n) {
      i18n.addApplyListener(() => {
        window.clearTimeout(copyFeedbackTimer);
        copyFeedbackTimer = 0;
        copyAllStatus.textContent = "";
        delete copyAllStatus.dataset.state;
        if (passwords.length > 0) {
          drawList(passwords);
        } else {
          renderButtons();
        }
        syncSpecialBlock();
        if (!errorBox.hidden) {
          errorBox.textContent = message(errorBox.dataset.key || "errors.noSet");
        }
      });
    }

    syncSpecialBlock();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SETS, SIMILAR_CHARACTERS, generatePassword, generatePasswords, randomIndex };
  }
}());
