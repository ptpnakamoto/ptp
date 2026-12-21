(() => {
  function clean(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }

  function findTextSibling(startEl) {
    let current = startEl;
    while (current && current !== document.body) {
      const parent = current.parentElement;
      if (!parent) break;
      for (const sibling of parent.children) {
        if (sibling !== current && clean(sibling.textContent)) {
          return clean(sibling.textContent);
        }
      }
      current = parent;
    }
    return null;
  }

  function scrapeCard(card) {
    const id = card.id;
    if (!id) return null;

    const descId = id.replace(/^question-/, "question-description-");
    const descEl = document.getElementById(descId);
    const description = descEl ? clean(descEl.textContent).slice(0, 160) : "";

    const results = [];

    card.querySelectorAll("textarea").forEach(ta => {
      const val = (ta.value || "").trim();
      if (val) results.push([id, description, [val]]);
    });

    card.querySelectorAll("input[type='radio'], input[type='checkbox']").forEach(input => {
      if (!input.checked) return;
      const text = findTextSibling(input);
      if (text) results.push([id, description, text]);
    });

    return results.length ? results : null;
  }

  function scrape() {
    const root = document.querySelector("[data-assessment-display='true']");
    if (!root) {
      alert("No [data-assessment-display=true] element found");
      return null;
    }

    const qaList = [];
    root.querySelectorAll("[data-assessment-question-card='true']").forEach(card => {
      const entries = scrapeCard(card);
      if (entries) qaList.push(...entries);
    });

    const noteEl = document.querySelector(".sticky-note-text");
    const note = noteEl ? noteEl.textContent : "";

    return { note, qaList };
  }

  const scraped = scrape();
  if (!scraped || !scraped.qaList.length) {
    alert("No answered questions found");
    return;
  }

  const SCRIPT_URL = new URL("./ptp-runner.js", "https://ptpnakamoto.github.io/ptp/").href;

  const overlay = document.createElement("div");

  
  overlay.style.cssText = `
    position:fixed; top:8px; left:8px; right:8px; bottom:8px;
    background:#1a1a1a; color:#eee; z-index:2147483647;
    padding:20px; overflow:auto; font:14px/1.45 system-ui,sans-serif;
    border:2px solid #444; box-sizing:border-box;
  `;

  overlay.innerHTML = `

    <button id="reptp-close" style="float:right; padding:6px 12px; cursor:pointer; background:#333; color:#eee; border:1px solid #555;">Close</button>

    <div id="reptp-form">
      <h2 style="margin:0 0 16px; font-size:1.3em;">Create RePTP</h2>
      <label style="display:block; margin-bottom:4px;">Title</label>
      <input id="reptp-title" type="text" value="" placeholder="Enter a title" style="width:100%; max-width:28em; padding:6px; margin-bottom:14px; box-sizing:border-box;">

      <label style="display:block; margin-bottom:4px;">Min delay (ms) between operations</label>
      <div style="font-size:0.9em; color:#aaa; margin-bottom:6px;">Optional. The RePTP will function well enough with the default. Lower values make the iPTP get filled out faster. Values under 200 are raised to 200 automatically to avoid problems associated with the questions being answered too quickly. Leave blank to restore default.</div>
      <input id="reptp-min" type="number" value="500" min="0" style="width:8em; padding:6px; margin-bottom:14px;">

      <label style="display:block; margin-bottom:4px;">Max delay (ms) between operations</label>
      <div style="font-size:0.9em; color:#aaa; margin-bottom:6px;">Optional. Actual delay will be a random number between min and max. Max must be at least 1.5× the min. Leave blank to restore default.</div>
      <input id="reptp-max" type="number" value="900" min="0" style="width:8em; padding:6px; margin-bottom:18px;">

      <div style="margin:18px 0 10px; font-weight:600;">Do you acknowledge the following?</div>
      <label style="display:block; margin:6px 0; color:#ccc;"><input type="checkbox" class="reptp-agree" style="margin-right:8px;">I have carefully analyzed a repetitive daily task and this iPTP exactly matches the unique risks involved.</label>
      <label style="display:block; margin:6px 0; color:#ccc;"><input type="checkbox" class="reptp-agree" id="reptp-title-agree" style="margin-right:8px;">I have given this RePTP a unique title that will let me remember exactly the task it applies to, and I will only use it for that task.</label>
      <label style="display:block; margin:6px 0; color:#ccc;"><input type="checkbox" class="reptp-agree" style="margin-right:8px;">I know all of the questions and answers on this iPTP by heart.</label>
      <label style="display:block; margin:6px 0; color:#ccc;"><input type="checkbox" class="reptp-agree" style="margin-right:8px;">I will not share this RePTP with other people.</label>
      <label style="display:block; margin:6px 0; color:#ccc;"><input type="checkbox" class="reptp-agree" style="margin-right:8px;">The creator of this Create RePTP tool is NOT responsible for my safety and has not provided me with any advice. The tool has been provided to me as-is, and neither the availability of this tool nor the outputs it produces shall be construed as a guarantee that it is safe to use this tool to plan work.</label>

      <button id="reptp-ack" disabled style="margin-top:14px; padding:8px 16px; cursor:pointer; background:#0366d6; color:#fff; border:none; border-radius:4px;">I Acknowledge</button>
    </div>

    <div id="reptp-result" style="display:none;">
      <h2 style="margin:0 0 12px; font-size:1.3em;">Your RePTP is ready</h2>
      <div id="reptp-link-wrap"></div>
      <div style="margin-top:16px; color:#ccc;">
        Add it to your bookmarks. Every time you need to create an iPTP for this same task do the following:<br>
        Open a new blank iPTP and before answering any questions, click the RePTP in your bookmarks.<br><br>
        The first time you use a new RePTP, verify that it fills the form exactly the same way as the original completed iPTP.
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const closeBtn = overlay.querySelector("#reptp-close");
  const formSection = overlay.querySelector("#reptp-form");
  const resultSection = overlay.querySelector("#reptp-result");
  const titleInput = overlay.querySelector("#reptp-title");
  const minInput = overlay.querySelector("#reptp-min");
  const maxInput = overlay.querySelector("#reptp-max");
  const ackBtn = overlay.querySelector("#reptp-ack");
  const linkWrap = overlay.querySelector("#reptp-link-wrap");
  const agreeBoxes = overlay.querySelectorAll(".reptp-agree");

  closeBtn.onclick = () => overlay.remove();

  function enforceDelays() {
    let min = parseInt(minInput.value, 10);
    let max = parseInt(maxInput.value, 10);

    if (minInput.value.trim() === "" || isNaN(min)) {
      min = 500;
      minInput.value = 500;
    } else if (min < 200) {
      min = 200;
      minInput.value = 200;
    }

    if (maxInput.value.trim() === "" || isNaN(max)) {
      max = Math.round(min * 1.5);
      maxInput.value = max;
    } else if (max < min * 1.5) {
      max = Math.round(min * 1.5);
      maxInput.value = max;
    }
  }

  minInput.addEventListener("change", enforceDelays);
  minInput.addEventListener("blur", enforceDelays);
  maxInput.addEventListener("change", enforceDelays);
  maxInput.addEventListener("blur", enforceDelays);

  function updateAckButton() {
    const titleOk = titleInput.value.trim() !== "";
    const allAgreed = Array.from(agreeBoxes).every(cb => cb.checked);
    const enabled = titleOk && allAgreed;
    ackBtn.disabled = !enabled;
    if (enabled) {
      ackBtn.style.background = "#0366d6";
      ackBtn.style.color = "#fff";
      ackBtn.style.cursor = "pointer";
    } else {
      ackBtn.style.background = "#555";
      ackBtn.style.color = "#999";
      ackBtn.style.cursor = "not-allowed";
    }
  }

  titleInput.addEventListener("input", updateAckButton);
  agreeBoxes.forEach(cb => cb.addEventListener("change", updateAckButton));


  const titleAgreeBox = overlay.querySelector("#reptp-title-agree");

  titleAgreeBox.addEventListener("change", () => {
    if (titleAgreeBox.checked && titleInput.value.trim() === "") {
      titleAgreeBox.checked = false;
      const label = titleAgreeBox.parentElement;
      label.style.transition = "color 0.15s";
      label.style.color = "#f66";
      titleAgreeBox.style.outline = "2px solid #f66";
      setTimeout(() => {
        label.style.color = "#ccc";
        titleAgreeBox.style.outline = "";
      }, 600);
    }
    updateAckButton();
  });
  
  updateAckButton();

  ackBtn.onclick = () => {
    const title = titleInput.value.trim();
    if (!title) return;

    let minDelay = parseInt(minInput.value, 10);
    let maxDelay = parseInt(maxInput.value, 10);
    if (isNaN(minDelay) || minDelay < 0) minDelay = 500;
    if (isNaN(maxDelay) || maxDelay < 0) maxDelay = Math.round(minDelay * 1.5);
    if (minDelay < 200) minDelay = 200;
    if (maxDelay < minDelay * 1.5) maxDelay = Math.round(minDelay * 1.5);

    const payload = {
      title,
      note: scraped.note,
      qaList: scraped.qaList,
      minDelay,
      maxDelay
    };

    const code = `window.__PTP_PAYLOAD__=${JSON.stringify(payload)};var s=document.createElement("script");s.src=${JSON.stringify(SCRIPT_URL)}+"?t="+Date.now();document.body.appendChild(s);`;
    const href = "javascript:(function(){" + code + "})()";

    linkWrap.innerHTML = "";
    const link = document.createElement("a");
    link.href = href;
    link.textContent = title;
    link.style.cssText = `
      display: inline-block;
      padding: 0.55em 1.1em;
      background: #0366d6;
      color: #fff;
      text-decoration: none;
      border-radius: 6px;
      font-weight: 600;
      font-size: 1em;
      box-shadow: 0 1px 2px rgba(0,0,0,0.15);
      cursor: grab;
      border: 1px solid #0256b9;
    `;
    link.onmouseenter = () => { link.style.background = "#0256b9"; };
    link.onmouseleave = () => { link.style.background = "#0366d6"; };
    link.onmousedown = () => { link.style.cursor = "grabbing"; };
    link.onmouseup = () => { link.style.cursor = "grab"; };
    link.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    link.draggable = true;
    linkWrap.appendChild(link);
    linkWrap.appendChild(document.createTextNode(" ← drag this link to your bookmarks bar"));

    formSection.style.display = "none";
    resultSection.style.display = "block";
  };
})();
